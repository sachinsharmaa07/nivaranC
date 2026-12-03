/**
 * Phase 8a: Short deterministic wordlist for automated profanity flagging.
 * Covers common English and romanised Hindi/Punjabi abusive terms.
 * Whole-word matching with case and repeated-letter normalisation is handled
 * in contentChecks.js. Keep entries unambiguous so civic descriptions never false-positive.
 */
export const PROFANITY_WORDS = [
  // English
  'fuck',
  'fucking',
  'fucker',
  'shit',
  'bullshit',
  'bitch',
  'bastard',
  'asshole',
  'dickhead',
  'motherfucker',
  'cunt',
  'whore',
  'slut',
  // Romanised Hindi / Punjabi
  'chutiya',
  'chutiye',
  'madarchod',
  'bhenchod',
  'bhosdike',
  'bhosdi',
  'harami',
  'haramzada',
  'kamina',
  'kamine',
  'kutta',
  'kutte',
  'saala',
  'randi',
  'gandu',
  'behenchod',
  'maderchod',
  'lauda',
  'loda',
  'pencho',
  'fuddu',
]
