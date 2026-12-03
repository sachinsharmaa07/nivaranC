/**
 * Phase 8a: Shared server-side text sanitisation and max-length enforcement.
 *
 * Trims whitespace, strips HTML tags (and <script>/<style> contents) and ASCII
 * control characters, and enforces field-specific max lengths.
 * Client limits are never trusted.
 */

export const MAX_LENGTHS = {
  title: 120,
  description: 2000,
  comment: 1000,
  notes: 1000,
  name: 80,
}

/**
 * Strip HTML tags, script/style blocks, and dangerous control characters, then trim.
 * Preserves newlines (\n, \r) and tabs (\t) for readable multi-line descriptions/notes.
 * Supports optional `{ maxLength }` slicing for callers like messaging controllers.
 *
 * @param {*} input
 * @param {object} [opts]
 * @param {number} [opts.maxLength]
 * @returns {string}
 */
export function sanitizeText(input, opts = {}) {
  if (input === null || input === undefined) return ''
  let str = String(input)

  // Remove script and style blocks completely before stripping remaining tags
  str = str.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
  str = str.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
  // Strip any remaining HTML/XML tags
  str = str.replace(/<[^>]*>/g, '')
  // Remove ASCII control characters except \t (0x09), \n (0x0A), \r (0x0D)
  // eslint-disable-next-line no-control-regex
  str = str.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')

  str = str.trim()
  if (typeof opts?.maxLength === 'number' && opts.maxLength >= 0 && str.length > opts.maxLength) {
    str = str.slice(0, opts.maxLength).trim()
  }
  return str
}

/**
 * Sanitize text and validate required / minLength / maxLength constraints.
 *
 * @param {*} raw
 * @param {'title'|'description'|'comment'|'notes'|'name'} field
 * @param {object} [opts]
 * @param {boolean} [opts.required=false]
 * @param {number} [opts.minLength=0]
 * @param {number} [opts.maxLength]
 * @param {string} [opts.label]
 * @returns {{ value: string, error: string|null }}
 */
export function validateText(raw, field, opts = {}) {
  const { required = false, minLength = 0, maxLength, label } = opts
  const max = typeof maxLength === 'number' ? maxLength : (MAX_LENGTHS[field] || 1000)
  const displayName = label || field.charAt(0).toUpperCase() + field.slice(1)

  if (raw === undefined || raw === null || raw === '') {
    if (required) {
      return { value: '', error: `${displayName} is required` }
    }
    return { value: '', error: null }
  }

  if (typeof raw !== 'string') {
    return { value: '', error: `${displayName} must be text` }
  }

  // Reject blatantly oversized raw payloads before or after sanitisation
  if (raw.trim().length > max && sanitizeText(raw).length > max) {
    return { value: '', error: `${displayName} cannot exceed ${max} characters` }
  }

  const cleaned = sanitizeText(raw)

  if (required && cleaned.length === 0) {
    return { value: '', error: `${displayName} is required` }
  }

  if (cleaned.length > max) {
    return { value: '', error: `${displayName} cannot exceed ${max} characters` }
  }

  if (cleaned.length > 0 && minLength > 0 && cleaned.length < minLength) {
    return { value: '', error: `${displayName} must be at least ${minLength} characters` }
  }

  return { value: cleaned, error: null }
}
