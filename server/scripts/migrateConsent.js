/**
 * One-time migration: stamp all existing user accounts with the current
 * consent payload (privacyVersion, termsVersion, ageConfirmed = true).
 *
 * Safe to run multiple times — only updates users whose consent is missing
 * or has a stale version. Never overwrites a fresh/newer consent record.
 *
 * Usage (from server/ directory):
 *   node scripts/migrateConsent.js
 */

import dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import path from 'path'
import mongoose from 'mongoose'
import connectDB from '../config/db.js'
import User from '../models/User.js'
import { acceptedConsentPayload, PRIVACY_VERSION, TERMS_VERSION } from '../constants/legal.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
dotenv.config({ path: path.join(__dirname, '..', '.env') })

async function run() {
  await connectDB()

  // Find all users whose consent is missing or on a stale version
  const staleFilter = {
    $or: [
      { 'consent.privacyVersion': { $ne: PRIVACY_VERSION } },
      { 'consent.termsVersion': { $ne: TERMS_VERSION } },
      { ageConfirmed: { $ne: true } },
    ],
  }

  const count = await User.countDocuments(staleFilter)
  console.log(`Found ${count} user(s) needing consent migration.`)
  console.log(`  privacyVersion → ${PRIVACY_VERSION}`)
  console.log(`  termsVersion   → ${TERMS_VERSION}`)

  if (count === 0) {
    console.log('Nothing to do. All users already have current consent.')
    await mongoose.connection.close()
    return
  }

  const payload = acceptedConsentPayload(new Date())
  const result = await User.updateMany(staleFilter, {
    $set: {
      'consent.privacyVersion': payload.consent.privacyVersion,
      'consent.termsVersion': payload.consent.termsVersion,
      'consent.acceptedAt': payload.consent.acceptedAt,
      ageConfirmed: true,
    },
  })

  console.log(`✅ Migrated ${result.modifiedCount} user(s) successfully.`)
  await mongoose.connection.close()
}

run().catch((err) => {
  console.error('Migration failed:', err.message)
  process.exit(1)
})
