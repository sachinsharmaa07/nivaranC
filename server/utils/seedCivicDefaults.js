/**
 * seedCivicDefaults.js
 * Seeds the 3 default "A Civic Atelier" chapters into the CivicUpdate collection
 * if they haven't been seeded yet. Called once on server startup.
 * Idempotent — safe to call multiple times.
 */
import CivicUpdate from '../models/CivicUpdate.js'

const DEFAULT_CHAPTERS = [
  {
    label: 'The Signal (ਚੇਤਨਾ)',
    title: 'Notice the details.',
    body: 'A cracked manhole on GT Road. A quiet streetlight near a girls\' school. The everyday hazards that shape an Indian city are often the easiest for bureaucracy to neglect.',
    image: '/pothole_before.jpg',
    tag: 'Foundation',
    order: 1,
    isDefault: true,
    isActive: true,
  },
  {
    label: 'The Response (ਕਾਰਵਾਈ)',
    title: 'Make the invisible visible.',
    body: 'Nivaran gives every complaint an immutable geo-coordinate, an AI-deduplicated urgency score, and statutory RTS Act accountability—so municipal teams must act.',
    image: '/hero_city_grid.jpg',
    tag: 'Platform',
    order: 2,
    isDefault: true,
    isActive: true,
  },
  {
    label: 'The Outcome (ਨਿਵਾਰਣ)',
    title: 'Leave a better trace.',
    body: 'When a repair finishes, the resolution record remains public on the ledger. Progress transforms from an empty official promise into tangible, verified neighborhood proof.',
    image: '/pothole_after.jpg',
    tag: 'Impact',
    order: 3,
    isDefault: true,
    isActive: true,
  },
]

export async function seedCivicDefaults() {
  try {
    // Insert only those default chapters that do not exist at all (active or deleted)
    for (const chapter of DEFAULT_CHAPTERS) {
      const exists = await CivicUpdate.findOne({ title: chapter.title, isDefault: true })
      if (!exists) {
        await CivicUpdate.create(chapter)
        console.log(`[Civic Seed] Initialized default chapter: "${chapter.title}"`)
      }
    }
  } catch (err) {
    // Non-fatal — log and continue. Static fallback in Landing.jsx handles this.
    console.error('[Civic Seed] Failed to seed default chapters:', err.message)
  }
}
