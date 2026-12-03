import { PROFANITY_WORDS } from './profanityList.js'

/**
 * Phase 8a: Deterministic content checks for civic report submissions.
 *
 * No external AI/ML calls — flags suspicious content so it is saved as
 * `moderation.state = 'flagged'` and held for admin review rather than
 * silently rejected or pushed to staff/public queues.
 */

function collapseRepeatedLetters(word) {
  return word.toLowerCase().replace(/(.)\1+/g, '$1')
}

const COLLAPSED_PROFANITY_SET = new Set(
  PROFANITY_WORDS.map((w) => collapseRepeatedLetters(w))
)

const LINK_REGEX = /(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]{2,}\.(?:com|in|org|net|co|io|xyz|info|biz|ly|me|app|site|online)(?:\/\S*)?\b/i
const EMAIL_REGEX = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/
// Indian 10-digit mobile starting 6-9, with optional +91 / 91 / 0 prefix and separators, not part of coords/numbers
const PHONE_REGEX = /(?<![\d.])(?:(?:\+?91[\s.-]?)|0)?[6-9]\d{4}[\s.-]?\d{5}(?![\d.])/
const CHAR_REPEAT_REGEX = /(.)\1{5,}/i
const WORD_REPEAT_REGEX = /\b([a-z0-9]{2,})\b(?:\s+\1\b){3,}/i

/**
 * Normalize description text for duplicate-submission comparison.
 */
export function normalizeDescription(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
}

/**
 * Pure deterministic checks on { title, description }.
 * Returns { flags: string[] }.
 */
export function checkText({ title = '', description = '' } = {}) {
  const flags = new Set()
  const titleStr = typeof title === 'string' ? title.trim() : ''
  const descStr = typeof description === 'string' ? description.trim() : ''
  const combined = [titleStr, descStr].filter(Boolean).join(' ').trim()

  if (!combined) {
    flags.add('too_short_or_gibberish')
    return { flags: [...flags] }
  }

  // 1. Profanity: whole-word match with case + repeated-letter normalisation
  const tokens = combined.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
  for (const tok of tokens) {
    if (COLLAPSED_PROFANITY_SET.has(collapseRepeatedLetters(tok))) {
      flags.add('profanity')
      break
    }
  }

  // 2. Contains link
  if (LINK_REGEX.test(combined)) {
    flags.add('contains_link')
  }

  // 3. Contains phone or email
  if (EMAIL_REGEX.test(combined) || PHONE_REGEX.test(combined)) {
    flags.add('contains_phone_or_email')
  }

  // 4. Repeated character / repeated word
  if (CHAR_REPEAT_REGEX.test(combined) || WORD_REPEAT_REGEX.test(combined)) {
    flags.add('repeated_text')
  } else if (tokens.length >= 6) {
    const counts = new Map()
    let maxFreq = 0
    for (const tok of tokens) {
      const next = (counts.get(tok) || 0) + 1
      counts.set(tok, next)
      if (next > maxFreq) maxFreq = next
    }
    if (maxFreq / tokens.length >= 0.75) {
      flags.add('repeated_text')
    }
  }

  // 5. Too short or gibberish
  const targetForLength = descStr || titleStr
  const alphaNumChars = (targetForLength.match(/[a-zA-Z0-9]/g) || []).length
  const totalNonSpace = targetForLength.replace(/\s/g, '').length

  if (targetForLength.length < 10) {
    flags.add('too_short_or_gibberish')
  } else if (totalNonSpace > 0 && alphaNumChars / totalNonSpace < 0.4) {
    // Mostly punctuation / symbols
    flags.add('too_short_or_gibberish')
  } else if (
    // Keyboard smash / gibberish: single long word with no spaces and very few vowels,
    // or classic test placeholders
    /^(?:test|testing|asdf|qwerty|zxcv|hjkl|aaaa+|xxxx+|abcd+|12345+)$/i.test(targetForLength) ||
    (tokens.length === 1 && targetForLength.length >= 10 && !/[aeiouy]/i.test(targetForLength))
  ) {
    flags.add('too_short_or_gibberish')
  }

  return { flags: [...flags] }
}
