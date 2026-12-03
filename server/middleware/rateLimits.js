import rateLimit, { ipKeyGenerator } from 'express-rate-limit'
import { MongoRateLimitStore, hit, decrement, reset } from '../services/counterStore.js'
import { emitLog, redactError } from '../utils/redact.js'

/**
 * Phase 8a — Rate limiters for Nivaran API.
 *
 * All counters live in MongoDB (RateCounter via counterStore) so they survive
 * restarts and work across processes without Redis.
 *
 * Every 429 response has:
 *   - HTTP 429
 *   - Retry-After header (seconds)
 *   - Body { message, code: "RATE_LIMITED", retryAfterSeconds }
 */

export function envInt(key, fallback) {
  const raw = process.env[key]
  if (raw === undefined || raw === null || String(raw).trim() === '') return fallback
  const n = parseInt(String(raw).trim(), 10)
  return Number.isNaN(n) ? fallback : n
}

function getClientIp(req) {
  const raw = req.ip || req.socket?.remoteAddress || '127.0.0.1'
  try {
    return ipKeyGenerator(raw)
  } catch {
    return raw
  }
}

function sendRateLimited(res, message, resetAt, fallbackWindowMs = 60_000) {
  const retryAfterSeconds = resetAt
    ? Math.max(1, Math.ceil((new Date(resetAt).getTime() - Date.now()) / 1000))
    : Math.max(1, Math.ceil(fallbackWindowMs / 1000))
  res.set('Retry-After', String(retryAfterSeconds))
  return res.status(429).json({
    message,
    code: 'RATE_LIMITED',
    retryAfterSeconds,
  })
}

function createExpressLimiter({ prefix, getMax, getWindowMs, keyGenerator, message, skip }) {
  return rateLimit({
    windowMs: getWindowMs(),
    limit: () => getMax(),
    standardHeaders: true,
    legacyHeaders: false,
    store: new MongoRateLimitStore({ prefix, getWindowMs }),
    validate: { keyGeneratorIpFallback: false },
    keyGenerator: keyGenerator || ((req) => getClientIp(req)),
    skip,
    handler: (req, res) => {
      return sendRateLimited(res, message, req.rateLimit?.resetTime, getWindowMs())
    },
  })
}

// ══════════════════════════════════════════════════════════════════════════
//  IP-BASED LIMITERS (express-rate-limit + MongoRateLimitStore)
// ══════════════════════════════════════════════════════════════════════════

// 1. Auth login / verify-otp / set-password per IP
//    Default: 10 requests / 15 minutes
export const authIpLimiter = createExpressLimiter({
  prefix: 'rl:auth_ip',
  getMax: () => envInt('RL_AUTH_PER_IP', envInt('RATE_LIMIT_AUTH_MAX', 10)),
  getWindowMs: () => envInt('RL_AUTH_PER_IP_WINDOW_MIN', 15) * 60 * 1000,
  message: 'Too many authentication attempts from this IP. Please try again later.',
})

// 2. OTP send per IP (register & resend-otp)
//    Default: 20 requests / hour
export const otpSendIpLimiter = createExpressLimiter({
  prefix: 'rl:otp_ip',
  getMax: () => envInt('RL_OTP_SEND_PER_IP_HOUR', 20),
  getWindowMs: () => 60 * 60 * 1000,
  message: 'Too many OTP requests from this IP. Please try again later.',
})

// 3. SuperAdmin mutating endpoints per IP
//    Default: 60 requests / 15 minutes
export const superadminWriteLimiter = createExpressLimiter({
  prefix: 'rl:sa_ip',
  getMax: () => envInt('RATE_LIMIT_SUPERADMIN_MAX', 60),
  getWindowMs: () => envInt('RATE_LIMIT_SUPERADMIN_WINDOW_MS', 15 * 60 * 1000),
  message: 'Too many administrative requests. Please slow down.',
})

// 4. Global per-IP floor across /api (never limits health checks or static uploads)
//    Dev: disabled by default (NODE_ENV !== production).
//    Production default: 500 requests / 15 minutes.
//    Override: set API_GLOBAL_LIMIT=0 in .env to disable, any positive integer to cap.
export const globalLimiter = createExpressLimiter({
  prefix: 'rl:global',
  getMax: () => {
    const override = envInt('API_GLOBAL_LIMIT', -1)
    if (override >= 0) return override
    return process.env.NODE_ENV === 'production'
      ? envInt('RATE_LIMIT_GENERAL_MAX', 500)
      : 5000
  },
  getWindowMs: () => {
    const mins = envInt('API_GLOBAL_WINDOW_MIN', 0)
    if (mins > 0) return mins * 60 * 1000
    return envInt('RATE_LIMIT_GENERAL_WINDOW_MS', 15 * 60 * 1000)
  },
  skip: (req) => {
    if (req.path === '/health' || req.originalUrl === '/api/health') return true
    // Skip rate limiting entirely in development unless API_GLOBAL_LIMIT is explicitly set
    if (process.env.NODE_ENV !== 'production' && process.env.API_GLOBAL_LIMIT === undefined) return true
    return false
  },
  message: 'Too many requests from this IP. Please try again later.',
})

// Backward-compatible aliases
export const authLimiter = authIpLimiter
export const generalLimiter = globalLimiter

// ══════════════════════════════════════════════════════════════════════════
//  USER-ID & EMAIL LIMITERS (via counterStore, never IP-shared)
// ══════════════════════════════════════════════════════════════════════════

// 5. OTP send per email (middleware + standalone helper)
//    Default: 5 / 15 minutes
export async function checkOtpEmailLimit(email) {
  if (!email || typeof email !== 'string') return { allowed: true }
  const normalized = email.toLowerCase().trim()
  const max = envInt('RL_OTP_SEND_PER_EMAIL', 5)
  const windowMs = envInt('RL_OTP_SEND_PER_EMAIL_WINDOW_MIN', 15) * 60 * 1000
  if (max <= 0) return { allowed: true }
  const { count, resetAt } = await hit(`otp_email:${normalized}`, windowMs)
  if (count > max) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((resetAt.getTime() - Date.now()) / 1000)),
    }
  }
  return { allowed: true, count, resetAt }
}

export const otpSendEmailLimiter = async (req, res, next) => {
  try {
    const email = req.body?.newEmail || req.body?.email || req.user?.email
    if (!email || typeof email !== 'string') return next()
    const result = await checkOtpEmailLimit(email)
    if (!result.allowed) {
      res.set('Retry-After', String(result.retryAfterSeconds))
      return res.status(429).json({
        message: 'Too many OTP emails requested for this address. Please try again later.',
        code: 'RATE_LIMITED',
        retryAfterSeconds: result.retryAfterSeconds,
      })
    }
    next()
  } catch (err) {
    emitLog('error', 'otpSendEmailLimiter error:', redactError(err))
    next()
  }
}

// 6. Report creation per user: minimum gap + daily cap (keyed by userId)
//    Defaults: REPORT_MIN_GAP_SECONDS=30, REPORT_DAILY_LIMIT=10
export const reportCreateLimiter = async (req, res, next) => {
  try {
    const userId = req.user?.userId?.toString()
    if (!userId) return next()

    const minGapSec = envInt('REPORT_MIN_GAP_SECONDS', 30)
    const dailyMax = envInt('REPORT_DAILY_LIMIT', 10)

    if (minGapSec > 0) {
      const gap = await hit(`report_gap:${userId}`, minGapSec * 1000)
      if (gap.count > 1) {
        return sendRateLimited(
          res,
          `Please wait at least ${minGapSec} seconds between report submissions.`,
          gap.resetAt,
          minGapSec * 1000
        )
      }
    }

    if (dailyMax > 0) {
      const daily = await hit(`report_daily:${userId}`, 24 * 60 * 60 * 1000)
      if (daily.count > dailyMax) {
        if (minGapSec > 0) await reset(`report_gap:${userId}`)
        return sendRateLimited(
          res,
          `Daily report limit of ${dailyMax} reached. Please try again tomorrow.`,
          daily.resetAt,
          24 * 60 * 60 * 1000
        )
      }
    }

    next()
  } catch (err) {
    emitLog('error', 'reportCreateLimiter error:', redactError(err))
    next()
  }
}

/**
 * Roll back report creation counters when a request did not actually create a report
 * (e.g. duplicate confirmation prompt or validation failure).
 */
export async function rollbackReportLimitHit(userId) {
  if (!userId) return
  try {
    await reset(`report_gap:${userId.toString()}`)
    await decrement(`report_daily:${userId.toString()}`)
  } catch (_) { /* best-effort */ }
}

// 7. Comment create per user per hour (keyed by userId)
//    Default: COMMENT_HOURLY_LIMIT=20
export const commentCreateLimiter = async (req, res, next) => {
  try {
    const userId = req.user?.userId?.toString()
    if (!userId) return next()
    const max = envInt('COMMENT_HOURLY_LIMIT', 20)
    if (max <= 0) return next()
    const windowMs = 60 * 60 * 1000
    const { count, resetAt } = await hit(`comment_hr:${userId}`, windowMs)
    if (count > max) {
      return sendRateLimited(
        res,
        `Hourly comment limit of ${max} reached. Please try again later.`,
        resetAt,
        windowMs
      )
    }
    next()
  } catch (err) {
    emitLog('error', 'commentCreateLimiter error:', redactError(err))
    next()
  }
}

// 8. Upload per user per hour (keyed by userId; counts only when req.file exists)
//    Default: UPLOAD_HOURLY_LIMIT=30
export const uploadLimiter = async (req, res, next) => {
  try {
    if (!req.file) return next()
    const userId = req.user?.userId?.toString()
    if (!userId) return next()
    const max = envInt('UPLOAD_HOURLY_LIMIT', 30)
    if (max <= 0) return next()
    const windowMs = 60 * 60 * 1000
    const { count, resetAt } = await hit(`upload_hr:${userId}`, windowMs)
    if (count > max) {
      return sendRateLimited(
        res,
        `Hourly upload limit of ${max} reached. Please try again later.`,
        resetAt,
        windowMs
      )
    }
    next()
  } catch (err) {
    emitLog('error', 'uploadLimiter error:', redactError(err))
    next()
  }
}

// 9. Phase 8c: Data export per user per day (keyed by userId)
//    Default: EXPORT_DAILY_LIMIT=3
export const exportDailyLimiter = async (req, res, next) => {
  try {
    const userId = req.user?.userId?.toString()
    if (!userId) return next()
    const max = envInt('EXPORT_DAILY_LIMIT', 3)
    if (max <= 0) return next()
    const windowMs = 24 * 60 * 60 * 1000
    const { count, resetAt } = await hit(`export_daily:${userId}`, windowMs)
    if (count > max) {
      return sendRateLimited(
        res,
        `Daily data export limit of ${max} reached. Please try again tomorrow.`,
        resetAt,
        windowMs
      )
    }
    next()
  } catch (err) {
    emitLog('error', 'exportDailyLimiter error:', redactError(err))
    next()
  }
}
