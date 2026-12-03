import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import Municipality from '../models/Municipality.js'
import Department from '../models/Department.js'
import AuditLog from '../models/AuditLog.js'
import { sendOTPEmail, sendWelcomeEmail } from '../utils/sendEmail.js'
import { notifyAdmins } from '../utils/notify.js'
import { getCityStatus } from '../utils/cityStatus.js'
import { validateText } from '../utils/sanitizeText.js'
import { envInt } from '../middleware/rateLimits.js'
import { emitLog, redactError, maskEmail } from '../utils/redact.js'
import { acceptedConsentPayload, hasCurrentConsent } from '../constants/legal.js'
import { disconnectUserSockets } from '../config/socket.js'
import { prepareImage } from '../utils/imageSafety.js'
import { uploadPhoto } from '../services/photoStorage.js'

// Generate 6-digit OTP using CSPRNG
// Demo mode (opt-in): for showcase deployments without SMTP, set DEMO_AUTO_VERIFY=true.
// Users are then auto-verified and any OTP is accepted. Only takes effect while
// EMAIL_USER/EMAIL_PASS are unset, so it can't weaken a deployment that sends real OTPs.
const isDemoAutoVerify = () =>
  process.env.DEMO_AUTO_VERIFY === 'true' && !(process.env.EMAIL_USER && process.env.EMAIL_PASS)

const generateOTP = () => {
  return crypto.randomInt(100000, 1000000).toString()
}

// Generate JWT token with tokenVersion
const generateToken = (user) => {
  return jwt.sign(
    {
      userId: user._id,
      role: user.role,
      municipality: user.municipality || null,
      tokenVersion: user.tokenVersion ?? 0,
    },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  )
}

// Register (Citizen or Staff only - Step 3)
export const register = async (req, res) => {
  try {
    const {
      name, email, password, phone, state, city, municipality, homeAddress,
      role, department, employeeId, designation,
      acceptTerms, acceptPrivacyTerms, ageConfirmed,
    } = req.body

    // Validate & sanitize name (max 80)
    const { value: cleanName, error: nameErr } = validateText(name, 'name', { required: true, label: 'Name' })
    if (nameErr) {
      return res.status(400).json({ message: nameErr })
    }

    if (!email || typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({ message: 'Valid email is required' })
    }
    const cleanEmail = email.trim().toLowerCase()

    if (!password || typeof password !== 'string') {
      return res.status(400).json({ message: 'Password is required' })
    }
    if (
      password.length < 8 ||
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/[0-9]/.test(password) ||
      !/[^A-Za-z0-9]/.test(password)
    ) {
      return res.status(400).json({
        message: 'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.',
      })
    }

    // Validate role - only citizen or staff allowed
    if (!role || !['citizen', 'staff'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role. Only citizen or staff registration is allowed.' })
    }

    // Phase 8c: Both Privacy/Terms consent and 18+ age confirmation are required for citizen and staff
    const acceptedTerms =
      acceptTerms === true || acceptTerms === 'true' ||
      acceptPrivacyTerms === true || acceptPrivacyTerms === 'true'
    const confirmedAge = ageConfirmed === true || ageConfirmed === 'true'
    if (!acceptedTerms || !confirmedAge) {
      return res.status(400).json({
        message: 'You must agree to the Privacy Policy and Terms and confirm you are 18 years or older.',
      })
    }

    if (role === 'staff' && !req.file) {
      return res.status(400).json({ message: 'Profile photo is required for staff registration' })
    }

    // Validate municipality is required (mandatory for staff; optional for citizens who set jurisdiction in step 3 or request city)
    let muniDoc = null
    if (municipality) {
      muniDoc = await Municipality.findOne({ _id: municipality })
      if (!muniDoc) {
        return res.status(400).json({ message: 'Invalid or inactive municipality selected' })
      }

      const { isLive } = await getCityStatus(muniDoc._id)
      if (!isLive) {
        return res.status(403).json({ message: 'This city is not live on Nivaran yet' })
      }
    } else if (role === 'staff') {
      return res.status(400).json({ message: 'City/Municipality selection is required for staff registration' })
    }

    // Staff-specific validations (Staff registration requires municipality, department, employeeId)
    let deptDoc = null
    if (role === 'staff') {
      if (!department) {
        return res.status(400).json({ message: 'Department selection is required for staff registration' })
      }

      // Validate department belongs to the chosen municipality
      deptDoc = await Department.findOne({ _id: department, municipality: muniDoc._id })
      if (!deptDoc) {
        return res.status(400).json({ message: 'Invalid department for the selected municipality' })
      }
      if (deptDoc.isExternal) {
        return res.status(400).json({ message: 'Staff cannot be registered for an external agency department' })
      }

      // employeeId is required for staff
      const { value: cleanEmployeeId, error: empErr } = validateText(employeeId, 'name', { required: true, label: 'Employee ID' })
      if (empErr) {
        return res.status(400).json({ message: 'Employee ID is required for staff registration' })
      }

      // designation is required for staff
      const { value: cleanDesignation, error: desigErr } = validateText(designation, 'name', { required: true, label: 'Designation' })
      if (desigErr) {
        return res.status(400).json({ message: desigErr })
      }

      // Check for duplicate employeeId in the same municipality
      const existingEmployeeId = await User.findOne({
        municipality: muniDoc._id,
        employeeId: cleanEmployeeId,
      })
      if (existingEmployeeId) {
        return res.status(409).json({ message: 'Employee ID already exists in this municipality' })
      }
    }

    // Validate phone format (Indian format: +91XXXXXXXXXX) if provided
    if (phone && typeof phone === 'string' && phone.trim() !== '') {
      const phoneRegex = /^\+91[0-9]{10}$/
      if (!phoneRegex.test(phone)) {
        return res.status(400).json({ message: 'Invalid phone format. Use +91XXXXXXXXXX' })
      }
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email: cleanEmail })
    if (existingUser) {
      if (!existingUser.isVerified) {
        // User started registration but hasn't verified OTP yet — refresh OTP and let them proceed
        const otp = generateOTP()
        existingUser.otp = otp
        existingUser.otpExpiry = new Date(Date.now() + 10 * 60 * 1000)
        existingUser.lastOtpSentAt = new Date()
        existingUser.otpAttempts = 0
        existingUser.otpPurpose = 'register'
        existingUser.name = cleanName
        const consentFields = acceptedConsentPayload(new Date())
        existingUser.consent = consentFields.consent
        existingUser.ageConfirmed = true
        existingUser.passwordHash = await bcrypt.hash(password, 10)
        if (phone && typeof phone === 'string' && phone.trim() !== '') existingUser.phone = phone
        await existingUser.save()
        await sendOTPEmail(cleanEmail, otp)
        return res.status(200).json({
          message: 'Verification code resent. Please verify with OTP to complete registration.',
          unverified: true,
        })
      }
      return res.status(409).json({ message: 'Email already registered. Please sign in.' })
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10)

    // Generate OTP
    const otp = generateOTP()
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000) // 10 minutes
    const lastOtpSentAt = new Date()

    const { value: cleanState } = validateText(state, 'name')
    const { value: cleanCity } = validateText(city, 'name')

    const consentFields = acceptedConsentPayload(new Date())

    // Create user - only include phone if provided
    const userData = {
      name: cleanName,
      email: cleanEmail,
      passwordHash,
      role,
      municipality: muniDoc ? muniDoc._id : null,
      jurisdictionStatus: muniDoc ? 'active' : 'pending_expansion',
      state: muniDoc ? (muniDoc.state || cleanState) : (cleanState || ''),
      city: muniDoc ? (muniDoc.name || cleanCity) : (cleanCity || ''),
      otp,
      otpExpiry,
      lastOtpSentAt,
      otpAttempts: 0,
      otpPurpose: 'register',
      consent: consentFields.consent,
      ageConfirmed: consentFields.ageConfirmed,
      isVerified: isDemoAutoVerify(),
    }

    if (homeAddress && typeof homeAddress === 'object') {
      const { value: cleanAddrText, error: addrErr } = validateText(homeAddress.text, 'notes', { label: 'Home address' })
      if (addrErr) return res.status(400).json({ message: addrErr })
      userData.homeAddress = {
        text: cleanAddrText || '',
        lat: typeof homeAddress.lat === 'number' ? homeAddress.lat : null,
        lng: typeof homeAddress.lng === 'number' ? homeAddress.lng : null,
      }
    }

    if (phone && typeof phone === 'string' && phone.trim() !== '') {
      userData.phone = phone
    }

    // Staff-specific fields
    if (role === 'staff') {
      const { value: cleanEmpId } = validateText(employeeId, 'name')
      const { value: cleanDesig } = validateText(designation, 'name')
      userData.department = department
      userData.employeeId = cleanEmpId
      userData.designation = cleanDesig
      userData.applicationStatus = 'pending'
      userData.appliedAt = new Date()
    }

    if (req.file) {
      // prepareImage validates magic bytes and re-encodes (strips EXIF); it throws on bad input
      let prepared
      try {
        prepared = await prepareImage(req.file.buffer, { declaredMime: req.file.mimetype })
      } catch (imgErr) {
        return res.status(400).json({ message: imgErr.message || 'Invalid profile photo' })
      }
      const uploaded = await uploadPhoto(prepared.buffer, {
        folder: 'nivaran/profiles',
        mimetype: prepared.mimetype,
      })
      userData.profilePhoto = { url: uploaded.url, publicId: uploaded.publicId }
    }

    const user = await User.create(userData)

    // Send OTP email (non-blocking if SMTP fails so registration still succeeds)
    try {
      await sendOTPEmail(cleanEmail, otp)
    } catch (emailErr) {
      emitLog('error', 'Failed to send OTP email during register:', redactError(emailErr))
    }

    // Step 3: Emit real-time notification to admins for new staff application
    if (role === 'staff') {
      await notifyAdmins(muniDoc._id, 'staff_application', {
        applicantId: user._id,
        name: user.name,
        email: user.email,
        department: deptDoc?.name || 'Department',
        employeeId: user.employeeId,
        municipality: muniDoc.name,
        message: `New staff application from ${user.name} (${user.employeeId})`,
      })

      // Write audit log for staff application
      await AuditLog.create({
        actor: user._id,
        actorEmail: user.email,
        action: 'staff.apply',
        targetMunicipality: muniDoc._id,
        targetUser: user._id,
        meta: {
          email: user.email,
          employeeId: user.employeeId,
          department: deptDoc?.name,
        },
      })
    }

    res.status(201).json({
      message: 'Registration successful. Please verify your email with the OTP sent to your email address.',
      email: user.email,
      role: user.role,
    })
  } catch (error) {
    emitLog('error', 'Register error:', redactError(error))
    if (error.code === 11000) {
      return res.status(409).json({ message: 'Email or Employee ID already exists' })
    }
    res.status(500).json({ message: 'Server error during registration' })
  }
}

// Verify OTP
export const verifyOTP = async (req, res) => {
  try {
    const { email, otp } = req.body

    if (!email || typeof email !== 'string' || !otp || typeof otp !== 'string') {
      return res.status(400).json({ message: 'Email and OTP are required' })
    }

    const cleanEmail = email.trim().toLowerCase()
    const user = await User.findOne({ email: cleanEmail }).populate('municipality')
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    const now = new Date()
    const maxAttempts = envInt('LOCKOUT_MAX_ATTEMPTS', 5)
    const lockoutMinutes = envInt('LOCKOUT_MINUTES', 15)

    // Check active lockout
    if (user.lockoutUntil && user.lockoutUntil > now) {
      return res.status(423).json({
        message: 'Account temporarily locked due to too many failed attempts. Please try again later.',
        code: 'ACCOUNT_LOCKED',
        lockedUntil: user.lockoutUntil,
      })
    }

    // Clear expired lockout before evaluating new attempt
    if (user.lockoutUntil && user.lockoutUntil <= now) {
      user.lockoutUntil = null
      user.otpAttempts = 0
      user.failedLoginAttempts = 0
    }

    // Ensure OTP purpose belongs to registration flow
    if (user.otpPurpose && user.otpPurpose !== 'register') {
      return res.status(400).json({ message: 'Invalid OTP' })
    }

    const demoMode = isDemoAutoVerify()

    // Check if OTP matches (skipped in demo mode, where no OTP can be delivered)
    if (!demoMode && (!user.otp || user.otp !== otp.trim())) {
      user.otpAttempts = (user.otpAttempts || 0) + 1
      if (user.otpAttempts >= maxAttempts) {
        user.lockoutUntil = new Date(now.getTime() + lockoutMinutes * 60 * 1000)
        await user.save()
        emitLog('warn', '[Auth] Failed OTP attempt', { email: maskEmail(cleanEmail), ip: req.ip, reason: 'account_locked' })
        return res.status(423).json({
          message: `Too many invalid OTP attempts. Account locked for ${lockoutMinutes} minutes.`,
          code: 'ACCOUNT_LOCKED',
          lockedUntil: user.lockoutUntil,
        })
      }
      await user.save()
      emitLog('warn', '[Auth] Failed OTP attempt', { email: maskEmail(cleanEmail), ip: req.ip, reason: 'invalid_otp' })
      return res.status(400).json({ message: 'Invalid OTP' })
    }

    // Check if OTP expired
    if (!demoMode && user.otpExpiry < now) {
      return res.status(400).json({ message: 'OTP has expired' })
    }

    // Verify user & reset lockout counters
    user.isVerified = true
    user.otp = undefined
    user.otpExpiry = undefined
    user.lastOtpSentAt = undefined
    user.otpAttempts = 0
    user.otpPurpose = null
    user.failedLoginAttempts = 0
    user.lockoutUntil = null
    user.lastFailedLoginAt = null
    await user.save()

    // Send welcome email
    await sendWelcomeEmail(cleanEmail, user.name)

    // Step 3: For staff, do NOT issue token if status is pending or rejected
    if (user.role === 'staff') {
      if (user.applicationStatus === 'pending') {
        return res.status(200).json({
          message: 'Email verified successfully. Your application is waiting for approval by the city administration.',
          requiresApproval: true,
          applicationStatus: 'pending',
        })
      }
      if (user.applicationStatus === 'rejected') {
        return res.status(403).json({
          message: `Your application has been rejected. ${user.rejectionReason || 'Contact the city administration for more information.'}`,
          applicationStatus: 'rejected',
          rejectionReason: user.rejectionReason,
        })
      }
    }

    // Generate JWT for citizens and approved staff
    const token = generateToken(user)

    res.status(200).json({
      message: 'Email verified successfully',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        municipality: user.municipality,
        jurisdictionStatus: user.jurisdictionStatus || (user.municipality ? 'active' : 'pending_expansion'),
        requestedCity: user.requestedCity,
        homeAddress: user.homeAddress,
        consent: user.consent || null,
        ageConfirmed: Boolean(user.ageConfirmed),
        consentRequired: !hasCurrentConsent(user),
        moderationStrikes: user.moderationStrikes || 0,
        reportingRestrictedUntil: user.reportingRestrictedUntil || null,
        profilePhoto: user.profilePhoto?.url || null,
      },
    })
  } catch (error) {
    emitLog('error', 'Verify OTP error:', redactError(error))
    res.status(500).json({ message: 'Server error during OTP verification' })
  }
}

// Resend OTP
export const resendOTP = async (req, res) => {
  try {
    const { email } = req.body

    if (!email || typeof email !== 'string') {
      return res.status(400).json({ message: 'Valid email is required' })
    }

    const cleanEmail = email.trim().toLowerCase()
    const user = await User.findOne({ email: cleanEmail })
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    // Rate limit: check if last OTP was sent less than 60 seconds ago
    if (user.lastOtpSentAt) {
      const timeSinceLastOtp = (new Date() - user.lastOtpSentAt) / 1000 // seconds
      if (timeSinceLastOtp < 60) {
        const remainingTime = Math.ceil(60 - timeSinceLastOtp)
        return res.status(429).json({
          message: `Please wait ${remainingTime} seconds before requesting another OTP`,
          code: 'RATE_LIMITED',
          retryAfterSeconds: remainingTime,
        })
      }
    }

    // Generate new OTP
    const otp = generateOTP()
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000) // 10 minutes
    const lastOtpSentAt = new Date()

    user.otp = otp
    user.otpExpiry = otpExpiry
    user.lastOtpSentAt = lastOtpSentAt
    user.otpAttempts = 0
    await user.save()

    // Send OTP email (non-blocking if SMTP fails so registration still succeeds)
    try {
      await sendOTPEmail(cleanEmail, otp)
    } catch (emailErr) {
      emitLog('error', 'Failed to send OTP email during register:', redactError(emailErr))
    }

    res.status(200).json({ message: 'OTP sent successfully' })
  } catch (error) {
    emitLog('error', 'Resend OTP error:', redactError(error))
    res.status(500).json({ message: 'Server error during OTP resend' })
  }
}

// Login
export const login = async (req, res) => {
  try {
    const { email, password, portalRole } = req.body

    // Guard against operator injection / non-string payloads
    if (!email || typeof email !== 'string' || !password || typeof password !== 'string') {
      return res.status(400).json({ message: 'Email and password must be valid strings' })
    }

    const cleanEmail = email.trim().toLowerCase()
    const user = await User.findOne({ email: cleanEmail }).populate('municipality')
    if (!user || user.deletedAt) {
      // Same response as a wrong password so login can't be used to enumerate accounts
      return res.status(401).json({ message: 'Invalid credentials' })
    }

    const now = new Date()
    const maxAttempts = envInt('LOCKOUT_MAX_ATTEMPTS', 5)
    const lockoutMinutes = envInt('LOCKOUT_MINUTES', 15)

    // Phase 8a: Check per-account lockout BEFORE evaluating password
    if (user.lockoutUntil && user.lockoutUntil > now) {
      return res.status(423).json({
        message: 'Account temporarily locked due to too many failed login attempts. Please try again later.',
        code: 'ACCOUNT_LOCKED',
        lockedUntil: user.lockoutUntil,
      })
    }

    // Clear expired lockout before evaluating new attempt
    let hadExpiredLockout = false
    if (user.lockoutUntil && user.lockoutUntil <= now) {
      user.lockoutUntil = null
      user.failedLoginAttempts = 0
      user.otpAttempts = 0
      hadExpiredLockout = true
    }

    // Enforce Citizen vs Municipal Staff portal toggle when provided
    if (portalRole === 'citizen' && user.role !== 'citizen') {
      return res.status(403).json({
        message: 'This is a municipal account. Please switch to the Municipal Staff tab to sign in.',
      })
    }
    if (portalRole === 'staff' && user.role === 'citizen') {
      return res.status(403).json({
        message: 'This is a citizen account. Please switch to the Citizen tab to sign in.',
      })
    }
    // Check if user is verified (auto-verify in demo mode, see isDemoAutoVerify)
    if (!user.isVerified) {
      if (isDemoAutoVerify()) {
        user.isVerified = true
        await user.save()
      } else {
        return res.status(403).json({
          message: 'Please verify your email before logging in',
          requiresVerification: true,
        })
      }
    }

    // Reject inactive accounts
    if (user.isActive === false) {
      return res.status(403).json({ message: 'Your account has been deactivated. Contact the Super Admin.' })
    }

    // Step 3: Check staff application status
    if (user.role === 'staff') {
      if (user.applicationStatus === 'pending') {
        const cityName = user.municipality?.name || 'your city'
        return res.status(403).json({
          message: `Your application is waiting for approval by the ${cityName} administration.`,
          applicationStatus: 'pending',
        })
      }
      if (user.applicationStatus === 'rejected') {
        return res.status(403).json({
          message: user.rejectionReason || 'Your application has been rejected. Contact the city administration for more information.',
          applicationStatus: 'rejected',
          rejectionReason: user.rejectionReason,
        })
      }
    }

    // Check password
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash)
    if (!isPasswordValid) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1
      user.lastFailedLoginAt = now
      if (user.failedLoginAttempts >= maxAttempts) {
        user.lockoutUntil = new Date(now.getTime() + lockoutMinutes * 60 * 1000)
        await user.save()
        emitLog('warn', '[Auth] Failed login attempt', { email: maskEmail(cleanEmail), ip: req.ip, reason: 'account_locked' })
        return res.status(423).json({
          message: `Too many failed login attempts. Account locked for ${lockoutMinutes} minutes.`,
          code: 'ACCOUNT_LOCKED',
          lockedUntil: user.lockoutUntil,
        })
      }
      await user.save()
      emitLog('warn', '[Auth] Failed login attempt', { email: maskEmail(cleanEmail), ip: req.ip, reason: 'invalid_credentials' })
      return res.status(401).json({ message: 'Invalid credentials' })
    }

    // Reset lockout counters (or persist expired lockout clear) on successful login
    if (hadExpiredLockout || user.failedLoginAttempts > 0 || user.lockoutUntil || user.otpAttempts > 0 || user.lastFailedLoginAt) {
      user.failedLoginAttempts = 0
      user.lockoutUntil = null
      user.lastFailedLoginAt = null
      user.otpAttempts = 0
      await user.save()
    }

    // Generate JWT
    const token = generateToken(user)

    res.status(200).json({
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        municipality: user.municipality,
        jurisdictionStatus: user.jurisdictionStatus || (user.municipality ? 'active' : 'pending_expansion'),
        requestedCity: user.requestedCity,
        homeAddress: user.homeAddress,
        department: user.department,
        consent: user.consent || null,
        ageConfirmed: Boolean(user.ageConfirmed),
        consentRequired: !hasCurrentConsent(user),
        moderationStrikes: user.moderationStrikes || 0,
        reportingRestrictedUntil: user.reportingRestrictedUntil || null,
        profilePhoto: user.profilePhoto?.url || null,
      },
    })
  } catch (error) {
    emitLog('error', 'Login error:', redactError(error))
    res.status(500).json({ message: 'Server error during login' })
  }
}

// Get current user's fresh status (restriction end date, strikes, jurisdiction)
export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId)
      .populate('municipality')
      .select('-passwordHash -otp -otpExpiry -lastOtpSentAt -passwordSetToken -passwordSetTokenExpiry')
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }
    const now = new Date()
    const restrictedUntil = user.reportingRestrictedUntil && user.reportingRestrictedUntil > now
      ? user.reportingRestrictedUntil
      : null

    res.status(200).json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone || '',
        role: user.role,
        municipality: user.municipality,
        jurisdictionStatus: user.jurisdictionStatus || (user.municipality ? 'active' : 'pending_expansion'),
        requestedCity: user.requestedCity,
        homeAddress: user.homeAddress,
        department: user.department,
        consent: user.consent || null,
        ageConfirmed: Boolean(user.ageConfirmed),
        consentRequired: !hasCurrentConsent(user),
        moderationStrikes: user.moderationStrikes || 0,
        reportingRestrictedUntil: restrictedUntil,
        profilePhoto: user.profilePhoto?.url || null,
      },
    })
  } catch (error) {
    emitLog('error', 'getMe error:', redactError(error))
    res.status(500).json({ message: 'Server error loading profile' })
  }
}

// Set Password (city admin invite flow – token-based, no old password needed)
export const setPassword = async (req, res) => {
  try {
    const { token, password } = req.body

    if (!token || typeof token !== 'string') return res.status(400).json({ message: 'token is required' })
    if (!password || typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ message: 'password must be at least 8 characters' })
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex')
    const user = await User.findOne({
      passwordSetToken: hashedToken,
      passwordSetTokenExpiry: { $gt: new Date() },
    }).populate('municipality')

    if (!user || !user.passwordSetToken) {
      return res.status(400).json({ message: 'Invalid or expired set-password link' })
    }

    const storedBuf = Buffer.from(user.passwordSetToken, 'hex')
    const providedBuf = Buffer.from(hashedToken, 'hex')
    if (storedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(storedBuf, providedBuf)) {
      return res.status(400).json({ message: 'Invalid or expired set-password link' })
    }

    if (!req.file && !user.profilePhoto?.url) {
      return res.status(400).json({ message: 'Profile photo is required to complete account setup' })
    }

    if (req.file) {
      // prepareImage validates magic bytes and re-encodes (strips EXIF); it throws on bad input
      let prepared
      try {
        prepared = await prepareImage(req.file.buffer, { declaredMime: req.file.mimetype })
      } catch (imgErr) {
        return res.status(400).json({ message: imgErr.message || 'Invalid profile photo' })
      }
      const uploaded = await uploadPhoto(prepared.buffer, {
        folder: 'nivaran/profiles',
        mimetype: prepared.mimetype,
      })
      user.profilePhoto = { url: uploaded.url, publicId: uploaded.publicId }
    }

    // Set new password
    user.passwordHash = await bcrypt.hash(password, 12)
    user.passwordSetToken = null
    user.passwordSetTokenExpiry = null
    user.isVerified = true
    user.failedLoginAttempts = 0
    user.lockoutUntil = null
    user.lastFailedLoginAt = null
    user.otpAttempts = 0
    user.tokenVersion = (user.tokenVersion ?? 0) + 1
    await user.save()

    const jwtToken = generateToken(user)

    res.status(200).json({
      message: 'Password set successfully. You are now logged in.',
      token: jwtToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        municipality: user.municipality,
        consent: user.consent || null,
        ageConfirmed: Boolean(user.ageConfirmed),
        consentRequired: !hasCurrentConsent(user),
        profilePhoto: user.profilePhoto?.url || null,
      },
    })
  } catch (error) {
    emitLog('error', 'setPassword error:', redactError(error))
    res.status(500).json({ message: 'Server error during password setup' })
  }
}

/**
 * Update Jurisdiction / Address for verified user
 * PATCH /api/auth/jurisdiction
 * Requires auth token
 */
export const updateJurisdiction = async (req, res) => {
  try {
    const userId = req.user._id || req.user.userId
    const { municipality, homeAddress, department, employeeId, designation } = req.body

    if (!municipality) {
      return res.status(400).json({ message: 'Municipality is required' })
    }

    const muniDoc = await Municipality.findOne({ _id: municipality })
    if (!muniDoc) {
      return res.status(400).json({ message: 'Invalid municipality selected' })
    }

    const { isLive } = await getCityStatus(muniDoc._id)
    if (!isLive) {
      return res.status(403).json({ message: 'This municipality is not live yet' })
    }

    const user = await User.findById(userId)
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    user.municipality = muniDoc._id
    user.city = muniDoc.name
    user.state = muniDoc.state
    user.jurisdictionStatus = 'active'
    user.requestedCity = null

    // Citizen: home address
    if (user.role === 'citizen' && homeAddress && typeof homeAddress === 'object') {
      const { value: cleanAddr, error: addrErr } = validateText(homeAddress.text, 'notes', { label: 'Home address' })
      if (addrErr) return res.status(400).json({ message: addrErr })
      user.homeAddress = {
        text: cleanAddr || '',
        lat: typeof homeAddress.lat === 'number' ? homeAddress.lat : null,
        lng: typeof homeAddress.lng === 'number' ? homeAddress.lng : null,
      }
    }

    // Staff: department / employeeId / designation
    if (user.role === 'staff') {
      if (department) {
        const deptDoc = await Department.findOne({ _id: department, municipality: muniDoc._id })
        if (!deptDoc) return res.status(400).json({ message: 'Invalid department for selected municipality' })
        if (deptDoc.isExternal) return res.status(400).json({ message: 'Cannot register for external department' })
        user.department = deptDoc._id
      }
      if (employeeId && typeof employeeId === 'string' && employeeId.trim()) {
        const { value: cleanEmpId, error: empErr } = validateText(employeeId, 'name', { label: 'Employee ID' })
        if (empErr) return res.status(400).json({ message: empErr })
        // Check uniqueness
        const dup = await User.findOne({ municipality: muniDoc._id, employeeId: cleanEmpId, _id: { $ne: user._id } })
        if (dup) return res.status(409).json({ message: 'Employee ID already exists in this municipality' })
        user.employeeId = cleanEmpId
      }
      if (designation && typeof designation === 'string' && designation.trim()) {
        const { value: cleanDesig, error: desigErr } = validateText(designation, 'name', { label: 'Designation' })
        if (desigErr) return res.status(400).json({ message: desigErr })
        user.designation = cleanDesig
      }
    }

    await user.save()

    res.json({
      message: 'Jurisdiction updated successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        municipality: muniDoc,
        jurisdictionStatus: user.jurisdictionStatus,
        homeAddress: user.homeAddress,
        department: user.department,
        employeeId: user.employeeId,
        designation: user.designation,
        consent: user.consent || null,
        ageConfirmed: Boolean(user.ageConfirmed),
        consentRequired: !hasCurrentConsent(user),
      },
    })
  } catch (error) {
    emitLog('error', 'updateJurisdiction error:', redactError(error))
    res.status(500).json({ message: 'Server error updating jurisdiction' })
  }
}

/**
 * Logout user: increments tokenVersion to invalidate existing JWTs and disconnects sockets.
 * POST /api/auth/logout
 */
export const logout = async (req, res) => {
  try {
    const userId = req.user.userId || req.user._id
    const user = await User.findById(userId)
    if (user) {
      user.tokenVersion = (user.tokenVersion ?? 0) + 1
      await user.save()
    }
    disconnectUserSockets(userId)
    return res.status(200).json({ message: 'Logged out successfully' })
  } catch (error) {
    emitLog('error', 'logout error:', redactError(error))
    return res.status(500).json({ message: 'Server error during logout' })
  }
}

