import User from '../models/User.js'

/**
 * server/services/conversationAccess.js
 *
 * One central access rule for private role-based messaging.
 * Denials strictly return 404 so existence of conversations in other tenants or
 * other users' threads is never disclosed.
 */

/**
 * Checks if a user has permission to view, read, or participate in a conversation.
 * @param {object} user - The authenticated user document / payload
 * @param {object} conversation - The Conversation Mongoose document or plain object
 * @returns {boolean} true if allowed, false if denied
 */
export const canAccess = (user, conversation) => {
  if (!user || !conversation) return false

  const userId = (user._id || user.userId)?.toString()
  const userRole = user.role
  const userMuni = user.municipality?._id
    ? user.municipality._id.toString()
    : user.municipality?.toString() || null

  const convMuni = conversation.municipality?._id
    ? conversation.municipality._id.toString()
    : conversation.municipality?.toString() || null

  // Inactive / deactivated users can never access any conversations
  if (user.isActive === false) return false

  // Role: citizen
  if (userRole === 'citizen') {
    if (conversation.type !== 'citizen_admin') return false
    const citizenId = conversation.citizen?._id
      ? conversation.citizen._id.toString()
      : conversation.citizen?.toString()
    return citizenId === userId
  }

  // Role: staff
  if (userRole === 'staff') {
    // Staff must be approved and active
    if (user.applicationStatus !== 'approved') return false
    if (conversation.type !== 'admin_staff') return false
    if (!convMuni || convMuni !== userMuni) return false

    const staffId = conversation.staff?._id
      ? conversation.staff._id.toString()
      : conversation.staff?.toString()
    return staffId === userId
  }

  // Role: admin (City Admin)
  if (userRole === 'admin') {
    if (!convMuni || convMuni !== userMuni) return false
    return ['citizen_admin', 'admin_staff', 'superadmin_cityadmin'].includes(conversation.type)
  }

  // Role: superadmin
  if (userRole === 'superadmin') {
    return conversation.type === 'superadmin_cityadmin'
  }

  return false
}

/**
 * Resolves the array of User IDs who should be notified when a message is sent in this conversation.
 * Excludes the sender.
 * @param {object} conversation - The conversation document
 * @param {object} senderUser - The user sending the message
 * @returns {Promise<string[]>} List of recipient user IDs as strings
 */
export const recipientsFor = async (conversation, senderUser) => {
  if (!conversation || !senderUser) return []

  const senderId = (senderUser._id || senderUser.userId)?.toString()
  const convType = conversation.type
  const convMuni = conversation.municipality?._id
    ? conversation.municipality._id.toString()
    : conversation.municipality?.toString()

  const recipients = new Set()

  if (convType === 'citizen_admin') {
    const citizenId = conversation.citizen?._id
      ? conversation.citizen._id.toString()
      : conversation.citizen?.toString()

    if (senderUser.role === 'citizen') {
      // Citizen sent: Notify all active city admins in this municipality
      const activeAdmins = await User.find({
        role: 'admin',
        municipality: convMuni,
        isActive: true,
      })
        .select('_id')
        .lean()

      activeAdmins.forEach((a) => recipients.add(a._id.toString()))
    } else {
      // Admin sent: Notify citizen
      if (citizenId) recipients.add(citizenId)
    }
  } else if (convType === 'admin_staff') {
    const staffId = conversation.staff?._id
      ? conversation.staff._id.toString()
      : conversation.staff?.toString()

    if (senderUser.role === 'staff') {
      // Staff sent: Notify all active city admins in this municipality
      const activeAdmins = await User.find({
        role: 'admin',
        municipality: convMuni,
        isActive: true,
      })
        .select('_id')
        .lean()

      activeAdmins.forEach((a) => recipients.add(a._id.toString()))
    } else {
      // Admin sent: Notify the staff member
      if (staffId) recipients.add(staffId)
    }
  } else if (convType === 'superadmin_cityadmin') {
    if (senderUser.role === 'superadmin') {
      // Super Admin sent: Notify all active city admins in this municipality
      const activeAdmins = await User.find({
        role: 'admin',
        municipality: convMuni,
        isActive: true,
      })
        .select('_id')
        .lean()

      activeAdmins.forEach((a) => recipients.add(a._id.toString()))
    } else {
      // City Admin sent: Notify all active superadmins
      const activeSuperadmins = await User.find({
        role: 'superadmin',
        isActive: true,
      })
        .select('_id')
        .lean()

      activeSuperadmins.forEach((sa) => recipients.add(sa._id.toString()))
    }
  }

  // Always exclude the sender from recipient list
  recipients.delete(senderId)

  return Array.from(recipients)
}
