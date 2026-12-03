import mongoose from 'mongoose'

const messageSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    municipality: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Municipality',
      required: true,
      index: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    senderRole: {
      type: String,
      enum: ['citizen', 'staff', 'admin', 'superadmin'],
      required: true,
    },
    body: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 2000,
    },
    report: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Report',
      default: null,
    },
    isBroadcast: {
      type: Boolean,
      default: false,
    },
    broadcastId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Broadcast',
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false }, // Immutable: no edits or updatedAt
  }
)

// Serves conversation message thread reading in reverse chronological cursor pagination
messageSchema.index({ conversation: 1, _id: -1 })

export default mongoose.model('Message', messageSchema)
