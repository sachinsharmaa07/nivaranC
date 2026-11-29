import mongoose from 'mongoose'

const conversationReadSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    unreadCount: {
      type: Number,
      default: 0,
    },
    lastReadAt: {
      type: Date,
      default: Date.now,
    },
    firstUnreadAt: {
      type: Date,
      default: null,
    },
    lastEmailedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
)

// Unique compound index: One row per (conversation, user)
conversationReadSchema.index({ conversation: 1, user: 1 }, { unique: true })

// Serves O(1) unread badge query and aggregation per user
conversationReadSchema.index({ user: 1, unreadCount: 1 })

export default mongoose.model('ConversationRead', conversationReadSchema)
