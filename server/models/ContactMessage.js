import mongoose from 'mongoose'

const contactMessageSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 150,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    category: {
      type: String,
      enum: ['general', 'grievance_help', 'ulb_partnership', 'rti_inquiry', 'technical_issue', 'press_media'],
      default: 'general',
      index: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },
    status: {
      type: String,
      enum: ['unread', 'read', 'replied', 'archived'],
      default: 'unread',
      index: true,
    },
    // Optional reference if citizen/user was signed in while contacting
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    // Municipality association if mentioned or resolved
    municipality: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Municipality',
      default: null,
    },
    adminNotes: {
      type: String,
      trim: true,
      default: '',
    },
    // Reply history sent to the user
    replies: [
      {
        message: {
          type: String,
          required: true,
        },
        repliedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        repliedByName: {
          type: String,
          default: 'Super Admin',
        },
        sentAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    ipAddress: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
)

contactMessageSchema.index({ status: 1, createdAt: -1 })
contactMessageSchema.index({ email: 1 })

export default mongoose.model('ContactMessage', contactMessageSchema)
