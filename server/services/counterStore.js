import RateCounter from '../models/RateCounter.js'

/**
 * Phase 8a: MongoDB-backed counter store.
 *
 * Exposes hit(key, windowMs), get(key), reset(key), and decrement(key).
 * Nothing else in the application accesses RateCounter directly — this module
 * is the seam where Redis can replace MongoDB later if the app scales out.
 */

let indexesEnsured = false
async function ensureIndexesOnce() {
  if (indexesEnsured) return
  try {
    await RateCounter.init()
    indexesEnsured = true
  } catch (_) {
    // Will retry on next call if connection wasn't ready yet
  }
}

/**
 * Atomically increment a counter inside its active window, or start a new window
 * if missing or already expired (even before MongoDB's ~60s TTL thread runs).
 * Uses a single atomic findOneAndUpdate aggregation-pipeline operation.
 *
 * @param {string} key
 * @param {number} windowMs
 * @returns {Promise<{ count: number, resetAt: Date }>}
 */
export async function hit(key, windowMs) {
  await ensureIndexesOnce()
  const now = new Date()
  const effectiveWindowMs = Math.max(1000, Number(windowMs) || 60_000)
  const newExpiresAt = new Date(now.getTime() + effectiveWindowMs)

  const pipeline = [
    {
      $set: {
        count: {
          $cond: [
            { $gt: [{ $ifNull: ['$expiresAt', new Date(0)] }, now] },
            { $add: [{ $ifNull: ['$count', 0] }, 1] },
            1,
          ],
        },
        expiresAt: {
          $cond: [
            { $gt: [{ $ifNull: ['$expiresAt', new Date(0)] }, now] },
            '$expiresAt',
            newExpiresAt,
          ],
        },
      },
    },
  ]

  try {
    const res = await RateCounter.collection.findOneAndUpdate(
      { key },
      pipeline,
      { upsert: true, returnDocument: 'after' }
    )
    const doc = res && res.value !== undefined ? res.value : res
    return {
      count: doc.count,
      resetAt: new Date(doc.expiresAt),
    }
  } catch (err) {
    // Handle rare simultaneous upsert duplicate-key race on brand-new key
    if (err && err.code === 11000) {
      const res = await RateCounter.collection.findOneAndUpdate(
        { key },
        pipeline,
        { upsert: true, returnDocument: 'after' }
      )
      const doc = res && res.value !== undefined ? res.value : res
      return {
        count: doc.count,
        resetAt: new Date(doc.expiresAt),
      }
    }
    throw err
  }
}

/**
 * Read active counter state without incrementing. Ignores expired documents.
 *
 * @param {string} key
 * @returns {Promise<{ count: number, resetAt: Date } | null>}
 */
export async function get(key) {
  await ensureIndexesOnce()
  const now = new Date()
  const doc = await RateCounter.findOne({
    key,
    expiresAt: { $gt: now },
  }).lean()

  if (!doc) return null
  return {
    count: doc.count,
    resetAt: new Date(doc.expiresAt),
  }
}

/**
 * Delete a counter key.
 *
 * @param {string} key
 */
export async function reset(key) {
  await ensureIndexesOnce()
  await RateCounter.deleteOne({ key })
}

/**
 * Decrement an active counter by 1 (floors at 0).
 *
 * @param {string} key
 */
export async function decrement(key) {
  await ensureIndexesOnce()
  const now = new Date()
  await RateCounter.updateOne(
    { key, expiresAt: { $gt: now }, count: { $gt: 0 } },
    { $inc: { count: -1 } }
  )
}

/**
 * express-rate-limit v8 Store backed by counterStore (MongoDB RateCounter).
 */
export class MongoRateLimitStore {
  constructor({ prefix = 'rl', getWindowMs = null } = {}) {
    this.prefix = prefix
    this.getWindowMs = getWindowMs
    this.windowMs = 60_000
    this.localKeys = false
  }

  init(options) {
    this.windowMs = options.windowMs
  }

  _fullKey(key) {
    return `${this.prefix}:${key}`
  }

  async get(key) {
    try {
      const entry = await get(this._fullKey(key))
      if (!entry) return undefined
      return { totalHits: entry.count, resetTime: entry.resetAt }
    } catch (err) {
      console.error(`[counterStore] get error [${this.prefix}]:`, err.message)
      return undefined
    }
  }

  async increment(key) {
    try {
      const win = this.getWindowMs ? this.getWindowMs() : this.windowMs
      const { count, resetAt } = await hit(this._fullKey(key), win)
      return { totalHits: count, resetTime: resetAt }
    } catch (err) {
      console.error(`[counterStore] increment error [${this.prefix}]:`, err.message)
      return { totalHits: 1, resetTime: new Date(Date.now() + this.windowMs) }
    }
  }

  async decrement(key) {
    try {
      await decrement(this._fullKey(key))
    } catch (_) { /* best-effort */ }
  }

  async resetKey(key) {
    try {
      await reset(this._fullKey(key))
    } catch (_) { /* best-effort */ }
  }

  async resetAll() {
    // Only reset keys belonging to this limiter prefix
    await ensureIndexesOnce()
    await RateCounter.deleteMany({ key: { $regex: `^${this.prefix}:` } })
  }
}
