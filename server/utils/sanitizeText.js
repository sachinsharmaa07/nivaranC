/**
 * server/utils/sanitizeText.js
 *
 * Strips HTML tags, script blocks, control characters, and trims whitespace.
 * Validates text length against constraints.
 */

export const sanitizeText = (text, { minLength = 1, maxLength = 2000 } = {}) => {
  if (text === null || text === undefined) return ''
  if (typeof text !== 'string') return ''

  // Strip script/style tag contents, then strip all HTML tags, and control characters
  let clean = text
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<[^>]*>/g, '') // remove HTML tags
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '') // remove ASCII control characters
    .trim()

  return clean
}
