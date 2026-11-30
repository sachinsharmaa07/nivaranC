import crypto from 'crypto'
import CityRequest from '../models/CityRequest.js'
import Municipality from '../models/Municipality.js'
import User from '../models/User.js'
import { getCityStatus } from '../utils/cityStatus.js'
import { sanitizeText } from '../utils/sanitizeText.js'

// All 28 States and 8 Union Territories of India + "Other"
const ALLOWED_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir',
  'Ladakh', 'Lakshadweep', 'Puducherry', 'Other'
]

/**
 * Normalise city name for matching (lowercase, trimmed, collapse internal whitespace)
 */
const normalizeCityName = (str) => {
  return str.trim().toLowerCase().replace(/\s+/g, ' ')
}

/**
 * POST /api/city-requests
 * Public route to request a city to be added to Nivaran.
 * Body: { cityName, state, email? }
 */
export const createCityRequest = async (req, res) => {
  try {
    const rawCityName = req.body.cityName || req.body.name
    const { state, email } = req.body
    const cityName = rawCityName

    // 1. Validation
    if (!cityName || typeof cityName !== 'string') {
      return res.status(400).json({ message: 'City name is required' })
    }

    const trimmedCity = sanitizeText(cityName)
    if (trimmedCity.length < 2 || trimmedCity.length > 80) {
      return res.status(400).json({ message: 'City name must be between 2 and 80 characters' })
    }

    // Letters, spaces, dots, hyphens (supports accented/unicode letters and standard names)
    const validCityRegex = /^[\p{L}\s.\-()]+$/u
    if (!validCityRegex.test(trimmedCity)) {
      return res.status(400).json({ message: 'City name contains invalid characters' })
    }

    if (!state || typeof state !== 'string' || !ALLOWED_STATES.includes(state.trim())) {
      return res.status(400).json({ message: 'State is required and must be a valid state' })
    }

    const cleanState = state.trim()
    let effectiveEmail = email
    let authenticatedUser = null

    // If request comes from authenticated user
    if (req.user) {
      authenticatedUser = await User.findById(req.user._id || req.user.userId)
      if (authenticatedUser) {
        effectiveEmail = authenticatedUser.email
      }
    }

    let emailHash = null
    if (effectiveEmail !== undefined && effectiveEmail !== null && String(effectiveEmail).trim() !== '') {
      const emailStr = String(effectiveEmail).trim().toLowerCase()
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(emailStr)) {
        return res.status(400).json({ message: 'Invalid email address format' })
      }
      emailHash = crypto.createHash('sha256').update(emailStr).digest('hex')
    }

    // 2. Check if the city is a catalog city that is ALREADY LIVE
    const normalized = normalizeCityName(trimmedCity)
    const existingMuni = await Municipality.findOne({
      state: cleanState,
      name: { $regex: new RegExp(`^${normalized}$`, 'i') },
    })

    if (existingMuni) {
      const { isLive } = await getCityStatus(existingMuni._id)
      if (isLive) {
        return res.status(409).json({ message: 'This city is already live' })
      }
    }

    // 3. Upsert / update CityRequest
    let cityRequestDoc = await CityRequest.findOne({
      name: normalized,
      state: cleanState,
    })

    const now = new Date()
    const requesterEntry = emailHash
      ? {
          emailHash,
          user: authenticatedUser ? authenticatedUser._id : null,
          userName: authenticatedUser ? authenticatedUser.name : '',
          // Never store plain email for anonymous submissions — only hash is kept for privacy
          userEmail: authenticatedUser ? authenticatedUser.email : '',
          userPhone: authenticatedUser ? (authenticatedUser.phone || '') : '',
          at: now,
        }
      : null

    if (cityRequestDoc) {
      // Check if this email already counted
      let alreadyCounted = false
      if (emailHash) {
        alreadyCounted = cityRequestDoc.requesters.some(
          (r) => r.emailHash === emailHash || (authenticatedUser && r.user && r.user.toString() === authenticatedUser._id.toString())
        )
      }

      if (!alreadyCounted) {
        cityRequestDoc.requestCount += 1
        cityRequestDoc.lastRequestedAt = now
        if (requesterEntry) {
          cityRequestDoc.requesters.push(requesterEntry)
        }
        await cityRequestDoc.save()
      }
    } else {
      // Create new request
      const requesters = requesterEntry ? [requesterEntry] : []
      cityRequestDoc = await CityRequest.create({
        name: normalized,
        displayName: trimmedCity,
        state: cleanState,
        requestCount: 1,
        status: 'open',
        firstRequestedAt: now,
        lastRequestedAt: now,
        requesters,
      })
    }

    // If user is logged in, link city request to user and set status
    if (authenticatedUser) {
      authenticatedUser.jurisdictionStatus = 'pending_expansion'
      authenticatedUser.requestedCity = cityRequestDoc._id
      authenticatedUser.city = cityRequestDoc.displayName
      authenticatedUser.state = cityRequestDoc.state
      await authenticatedUser.save()
    }

    res.status(200).json({
      message: 'Thank you for your interest! We have recorded your request for this city.',
      data: {
        cityRequestId: cityRequestDoc._id,
        cityName: cityRequestDoc.displayName,
        state: cityRequestDoc.state,
        status: cityRequestDoc.status,
      },
    })
  } catch (err) {
    console.error('createCityRequest error:', err)
    res.status(500).json({ message: 'Server error recording city request' })
  }
}

/**
 * GET /api/city-requests/my-status
 * Authenticated endpoint for citizens to fetch their requested city status.
 */
export const getMyCityRequestStatus = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' })
    }

    const user = await User.findById(req.user._id || req.user.userId).populate('requestedCity')
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    if (!user.requestedCity && user.jurisdictionStatus !== 'pending_expansion') {
      return res.json({ hasRequestedCity: false, jurisdictionStatus: user.jurisdictionStatus || 'active' })
    }

    return res.json({
      hasRequestedCity: true,
      jurisdictionStatus: user.jurisdictionStatus,
      cityRequest: user.requestedCity,
    })
  } catch (err) {
    console.error('getMyCityRequestStatus error:', err)
    res.status(500).json({ message: 'Server error retrieving city request status' })
  }
}
