import mongoose from 'mongoose'

/**
 * Phase 8a: MongoDB-backed counter model (replaces Redis for single-server EC2).
 * TTL index automatically removes expired documents.
 * Nothing outside server/services/counterStore.js should touch this model directly.
 */
const rateCounterSchema = new mongoose.Schema({
  key: {
    type: String,
    required: true,
    unique: true,
  },
  count: {
    type: Number,
    default: 1,
  },
  expiresAt: {
    type: Date,
    required: true,
  },
}, {
  timestamps: false,
})

// TTL index — MongoDB removes expired counter documents automatically
rateCounterSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export default mongoose.model('RateCounter', rateCounterSchema)
