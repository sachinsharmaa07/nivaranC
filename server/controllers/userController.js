import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import imagekit from '../config/imagekit.js'
import { toFile } from '@imagekit/nodejs'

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

const buildUserResponse = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone || '',
  role: user.role,
  municipality: user.municipality || null,
  city: user.city || '',
  state: user.state || '',
  homeAddress: user.homeAddress || { text: '', lat: null, lng: null },
  department: user.department || null,
  designation: user.designation || '',
  employeeId: user.employeeId || '',
  applicationStatus: user.applicationStatus || null,
  isPrimaryAdmin: user.isPrimaryAdmin || false,
  profilePhoto: user.profilePhoto?.url || null,
  createdAt: user.createdAt,
})

export const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('municipality', 'name state')
      .populate('department', 'name')

    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    res.status(200).json(buildUserResponse(user))
  } catch (error) {
    console.error('getProfile error:', error)
    res.status(500).json({ message: 'Server error fetching profile' })
  }
}

export const updateProfile = async (req, res) => {
  try {
    const { name, phone, homeAddress } = req.body
    const { role } = req.user

    if (!name || name.trim().length < 2) {
      return res.status(400).json({ message: 'Name must be at least 2 characters' })
    }

    if (phone && phone.trim() !== '') {
      const phoneRegex = /^\+91[0-9]{10}$/
      if (!phoneRegex.test(phone)) {
        return res.status(400).json({ message: 'Invalid phone format. Use +91XXXXXXXXXX' })
      }
    }

    const updates = {
      name: name.trim(),
      phone: phone && phone.trim() !== '' ? phone.trim() : undefined,
    }

    if (role === 'citizen' && homeAddress && typeof homeAddress === 'object') {
      updates.homeAddress = {
        text: homeAddress.text || '',
        lat: typeof homeAddress.lat === 'number' ? homeAddress.lat : null,
        lng: typeof homeAddress.lng === 'number' ? homeAddress.lng : null,
      }
    }

    if (phone === '') {
      updates.phone = ''
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true, runValidators: true }
    )
      .populate('municipality', 'name state')
      .populate('department', 'name')

    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    res.status(200).json({
      message: 'Profile updated',
      user: buildUserResponse(user),
    })
  } catch (error) {
    console.error('updateProfile error:', error)
    res.status(500).json({ message: 'Server error updating profile' })
  }
}

export const changePassword = async (req, res) => {  try {
    const { currentPassword, newPassword } = req.body

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required' })
    }

    if (newPassword.length < 8) {
      return res.status(400).json({ message: 'New password must be at least 8 characters' })
    }

    const user = await User.findById(req.user._id).select('+passwordHash')
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash)
    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect' })
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12)
    user.tokenVersion = (user.tokenVersion ?? 0) + 1
    await user.save()

    const token = generateToken(user)

    res.status(200).json({
      message: 'Password changed successfully',
      token,
    })
  } catch (error) {
    console.error('changePassword error:', error)
    res.status(500).json({ message: 'Server error changing password' })
  }
}

// POST /api/users/me/photo — upload / replace profile photo (all roles)
export const uploadProfilePhoto = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No image file provided' })
    }

    const user = await User.findById(req.user._id)
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    // Delete previous photo from ImageKit if it exists
    if (user.profilePhoto?.fileId) {
    try {
      await imagekit.files.delete(user.profilePhoto.fileId)
    } catch (deleteErr) {
      console.warn('Failed to delete old profile photo from ImageKit:', deleteErr.message)
    }
  }

  const fileName = `profile_${user._id}_${Date.now()}`
  const uploadResponse = await imagekit.files.upload({
    file: await toFile(req.file.buffer, fileName, { type: req.file.mimetype }),
    fileName,
    folder: '/nivaran/profiles',
    useUniqueFileName: true,
    tags: [`role:${user.role}`, `user:${user._id}`],
  })

    // Upload new photo to ImageKit
    
    user.profilePhoto = {
      url: uploadResponse.url,
      fileId: uploadResponse.fileId,
    }
    await user.save()

    res.status(200).json({
      message: 'Profile photo updated',
      profilePhoto: uploadResponse.url,
    })
  } catch (error) {
    console.error('uploadProfilePhoto error:', error)
    res.status(500).json({ message: 'Server error uploading profile photo' })
  }
}

// DELETE /api/users/me/photo — remove profile photo (all roles)
export const deleteProfilePhoto = async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    if (!user.profilePhoto?.fileId) {
      return res.status(400).json({ message: 'No profile photo to delete' })
    }

    // Delete from ImageKit
    try {
      await imagekit.files.delete(user.profilePhoto.fileId)
    } catch (deleteErr) {
      console.warn('Failed to delete profile photo from ImageKit:', deleteErr.message)
    }

    user.profilePhoto = { url: null, fileId: null }
    await user.save()

    res.status(200).json({ message: 'Profile photo removed' })
  } catch (error) {
    console.error('deleteProfilePhoto error:', error)
    res.status(500).json({ message: 'Server error deleting profile photo' })
  }
}
