import mongoose from 'mongoose'

/**
 * Phase 8c: Audit record for completed citizen account erasure / anonymisation requests.
 * Contains strictly non-personal reference & aggregate counts (zero email, name, or phone).
 */
const dataErasureSchema = new mongoose.Schema(
  {
    userRef: {
      type: String,
      required: true,
      index: true,
    },
    requestedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    completedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    counts: {
      reportsUpdated: { type: Number, default: 0 },
      photosDeleted: { type: Number, default: 0 },
      commentsMasked: { type: Number, default: 0 },
      waitlistEntriesCleared: { type: Number, default: 0 },
    },
  },
  {
    timestamps: false,
  }
)

export default mongoose.model('DataErasure', dataErasureSchema)
