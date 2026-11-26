import mongoose from 'mongoose'

const conversationSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['citizen_admin', 'admin_staff', 'superadmin_cityadmin'],
      required: true,
      index: true,
    },
    municipality: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Municipality',
      required: true,
      index: true,
    },
    citizen: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    staff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 120,
    },
    report: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Report',
      default: null,
    },
    status: {
      type: String,
      enum: ['open', 'closed'],
      default: 'open',
      index: true,
    },
    closedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    closedAt: {
      type: Date,
      default: null,
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    lastMessagePreview: {
      type: String,
      default: '',
      maxlength: 140,
    },
    lastSenderRole: {
      type: String,
      enum: ['citizen', 'staff', 'admin', 'superadmin'],
      default: null,
    },
    messageCount: {
      type: Number,
      default: 0,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
)

// Index 1: Serves municipal queries by tenant, type, status, and sorted by activity
conversationSchema.index({ municipality: 1, type: 1, status: 1, lastMessageAt: -1 })

// Index 2: Serves citizen queries sorted by activity
conversationSchema.index({ citizen: 1, lastMessageAt: -1 })

// Index 3: Serves staff queries sorted by activity
conversationSchema.index({ staff: 1, lastMessageAt: -1 })

// Unique partial index: Exactly one superadmin_cityadmin thread per municipality
conversationSchema.index(
  { type: 1, municipality: 1 },
  {
    unique: true,
    partialFilterExpression: { type: 'superadmin_cityadmin' },
  }
)

// Unique partial index: Exactly one direct admin_staff thread per staff member within their municipality
conversationSchema.index(
  { type: 1, municipality: 1, staff: 1 },
  {
    unique: true,
    partialFilterExpression: { type: 'admin_staff', staff: { $type: 'objectId' } },
  }
)

// Unique partial index: Exactly one report-linked thread per citizen per report
conversationSchema.index(
  { citizen: 1, report: 1 },
  {
    unique: true,
    partialFilterExpression: { citizen: { $type: 'objectId' }, report: { $type: 'objectId' } },
  }
)

export default mongoose.model('Conversation', conversationSchema)
