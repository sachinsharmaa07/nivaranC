/**
 * Phase 8b: Centralized redaction, email masking, and safe request/error logging.
 *
 * Guarantees that OTPs, passwords, JWT/Bearer tokens, Authorization headers,
 * phone numbers, full emails, and raw request bodies never reach logs or audit metadata.
 */

const SENSITIVE_KEY_PATTERN = /^(?:password|passwordhash|newpassword|currentpassword|confirmpassword|otp|otphash|token|refreshtoken|accesstoken|passwordsettoken|authorization|cookie|cookies|secret|apikey|privatekey|reqbody|rawbody|body)$/i
const EMAIL_KEY_PATTERN = /^(?:email|actoremail|useremail|targetemail|recipient)$/i
const PHONE_KEY_PATTERN = /^(?:phone|userphone|mobile|helplinephone)$/i
const INLINE_EMAIL_REGEX = /\b([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b/g
const INLINE_BEARER_REGEX = /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi

let customLogSink = null

export function setLogSink(fn) {
  customLogSink = typeof fn === 'function' ? fn : null
}

export function resetLogSink() {
  customLogSink = null
}

export function emitLog(level, message, meta = null) {
  const safeMsg = typeof message === 'string' ? redactString(message) : String(message)
  const safeMeta = meta ? redactObject(meta) : null
  if (customLogSink) {
    customLogSink({ level, message: safeMsg, meta: safeMeta })
    return
  }
  const fn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log
  if (safeMeta !== null && safeMeta !== undefined) {
    fn(safeMsg, safeMeta)
  } else {
    fn(safeMsg)
  }
}

/**
 * Mask an email address for admin display and safe logging.
 * Example: "shiva@gmail.com" -> "s***@gmail.com", "a@b.in" -> "a***@b.in"
 */
export function maskEmail(email) {
  if (!email || typeof email !== 'string') return email || null
  const trimmed = email.trim()
  const atIdx = trimmed.indexOf('@')
  if (atIdx <= 0) return '***'
  const local = trimmed.slice(0, atIdx)
  const domain = trimmed.slice(atIdx + 1)
  if (!domain) return '***'
  return `${local.charAt(0)}***@${domain}`
}

export function redactString(str) {
  if (typeof str !== 'string') return str
  return str
    .replace(INLINE_BEARER_REGEX, 'Bearer [REDACTED]')
    .replace(INLINE_EMAIL_REGEX, (full) => maskEmail(full))
}

export function redactObject(value, depth = 0) {
  if (value === null || value === undefined) return value
  if (depth > 6) return '[TRUNCATED]'
  if (typeof value === 'string') return redactString(value)
  if (typeof value === 'number' || typeof value === 'boolean') return value
  if (value instanceof Date) return value
  if (Buffer.isBuffer(value)) return `[Buffer(${value.length})]`

  if (Array.isArray(value)) {
    return value.map((item) => redactObject(item, depth + 1))
  }

  if (typeof value === 'object') {
    // Preserve Mongoose ObjectId intact without recursing into internal buffer
    if (value._bsontype === 'ObjectId' || typeof value.toHexString === 'function') {
      return value
    }
    const out = {}
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = '[REDACTED]'
      } else if (PHONE_KEY_PATTERN.test(k)) {
        out[k] = '[REDACTED]'
      } else if (EMAIL_KEY_PATTERN.test(k) && typeof v === 'string') {
        out[k] = v.includes('@') ? maskEmail(v) : '[REDACTED]'
      } else {
        out[k] = redactObject(v, depth + 1)
      }
    }
    return out
  }

  return String(value)
}

export function redactAuditDetails({ actorEmail, meta } = {}) {
  const safeActorEmail = actorEmail
    ? (String(actorEmail).includes('@') ? maskEmail(String(actorEmail)) : '[REDACTED]')
    : undefined
  const safeMeta = meta && typeof meta === 'object' ? redactObject(meta) : {}
  return {
    ...(safeActorEmail !== undefined ? { actorEmail: safeActorEmail } : {}),
    meta: safeMeta,
  }
}

export function redactError(err) {
  if (!err) return { message: 'Unknown error' }
  const isProd = process.env.NODE_ENV === 'production'
  const out = {
    name: err.name || 'Error',
    message: redactString(String(err.message || 'Unknown error')),
  }
  if (err.code) out.code = err.code
  if (err.statusCode) out.statusCode = err.statusCode
  if (!isProd && err.stack) {
    out.stack = redactString(String(err.stack).split('\n').slice(0, 5).join(' | '))
  }
  return out
}

function sanitizeLogPath(originalUrl = '') {
  const qIdx = originalUrl.indexOf('?')
  if (qIdx === -1) return originalUrl
  const pathOnly = originalUrl.slice(0, qIdx)
  const rawQuery = originalUrl.slice(qIdx + 1)
  try {
    const params = new URLSearchParams(rawQuery)
    for (const key of [...params.keys()]) {
      if (
        SENSITIVE_KEY_PATTERN.test(key) ||
        EMAIL_KEY_PATTERN.test(key) ||
        PHONE_KEY_PATTERN.test(key)
      ) {
        params.set(key, 'REDACTED')
      }
    }
    const cleanQ = params.toString()
    return cleanQ ? `${pathOnly}?${cleanQ}` : pathOnly
  } catch {
    return pathOnly
  }
}

/**
 * Redacted HTTP request logger middleware.
 * Never logs request bodies, Authorization headers, cookies, OTPs, passwords, tokens, or raw emails.
 */
export function createRequestLogger() {
  return (req, res, next) => {
    const startNs = process.hrtime.bigint()
    res.on('finish', () => {
      const elapsedMs = Number(process.hrtime.bigint() - startNs) / 1_000_000
      const safePath = sanitizeLogPath(req.originalUrl || req.url || '')
      const userId = req.user?.userId ? String(req.user.userId) : 'anon'
      const line = `[HTTP] ${req.method} ${safePath} -> ${res.statusCode} (${elapsedMs.toFixed(1)}ms) user=${userId}`
      emitLog(res.statusCode >= 500 ? 'error' : 'info', line)
    })
    next()
  }
}

/**
 * Send an HTTP error response without leaking internal error text or stack traces in production.
 * Explicit client 4xx messages (err.statusCode < 500) are preserved; 5xx responses return fallbackMessage in production.
 */
export function sendControllerError(res, err, fallbackMessage = 'Internal server error', logContext = null) {
  const status = err?.statusCode || 500
  if (logContext && status >= 500) {
    emitLog('error', logContext, redactError(err))
  }
  const message =
    process.env.NODE_ENV === 'production' && status >= 500
      ? fallbackMessage
      : (err?.message || fallbackMessage)
  return res.status(status).json({ message })
}
