import mongoose from 'mongoose'

const cityRequestSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
    },
    state: {
      type: String,
      required: true,
      trim: true,
    },
    requestCount: {
      type: Number,
      default: 1,
      min: 1,
    },
    status: {
      type: String,
      enum: ['open', 'planned', 'added', 'dismissed'],
      default: 'open',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    firstRequestedAt: {
      type: Date,
      default: Date.now,
    },
    lastRequestedAt: {
      type: Date,
      default: Date.now,
    },
    requesters: [
      {
        emailHash: {
          type: String,
          required: true,
        },
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          default: null,
        },
        userName: {
          type: String,
          default: '',
        },
        userEmail: {
          type: String,
          default: '',
        },
        userPhone: {
          type: String,
          default: '',
        },
        at: {
          type: Date,
          default: Date.now,
        },
      },
    ],
  },
  {
    timestamps: true,
  }
)

cityRequestSchema.index({ name: 1, state: 1 }, { unique: true })
cityRequestSchema.index({ requestCount: -1, status: 1 })

export default mongoose.model('CityRequest', cityRequestSchema)
