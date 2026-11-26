import { rateLimit, ipKeyGenerator } from 'express-rate-limit'

/**
 * server/middleware/messageLimits.js
 *
 * Rate limiting and abuse prevention for private messaging.
 * Configurable via environment variables.
 * Automatically relaxed in development/test environments.
 */

const isDev = process.env.NODE_ENV !== 'production'

const getUserIdKey = (req) => {
  if (req.user?._id) return req.user._id.toString()
  if (req.user?.userId) return req.user.userId.toString()
  return ipKeyGenerator(req)
}

// 1. Per-minute message rate limit (default: 10 per minute per user; dev: 500)
const msgRateMin = parseInt(process.env.MSG_RATE_PER_MIN, 10) || (isDev ? 500 : 10)
export const messageMinuteLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: msgRateMin,
  keyGenerator: getUserIdKey,
  validate: { keyGeneratorIpFallback: false },
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isDev && !process.env.TEST_RATE_LIMITS,
  handler: (req, res) => {
    res.status(429).json({
      message: 'Too many messages sent. Please wait a minute before sending again.',
      code: 'RATE_LIMITED',
    })
  },
})

// 2. Per-hour message rate limit (default: 60 per hour per user; dev: 5000)
const msgRateHour = parseInt(process.env.MSG_RATE_PER_HOUR, 10) || (isDev ? 5000 : 60)
export const messageHourLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: msgRateHour,
  keyGenerator: getUserIdKey,
  validate: { keyGeneratorIpFallback: false },
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isDev && !process.env.TEST_RATE_LIMITS,
  handler: (req, res) => {
    res.status(429).json({
      message: 'Hourly message quota reached. Please try again later.',
      code: 'RATE_LIMITED',
    })
  },
})

// 3. Daily broadcast limit (default: 5 per day per sender; dev: 500)
const broadcastPerDay = parseInt(process.env.BROADCAST_PER_DAY, 10) || (isDev ? 500 : 5)
export const broadcastLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  max: broadcastPerDay,
  keyGenerator: getUserIdKey,
  validate: { keyGeneratorIpFallback: false },
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isDev && !process.env.TEST_RATE_LIMITS,
  handler: (req, res) => {
    res.status(429).json({
      message: 'Daily broadcast limit reached. You can send at most 5 broadcasts per day.',
      code: 'RATE_LIMITED',
    })
  },
})
