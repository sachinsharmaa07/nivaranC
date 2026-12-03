/**
 * Phase 8b: Image moderation hook.
 *
 * By default returns { ok: true, labels: [] }.
 * External moderation providers (such as Cloudinary's AI content moderation add-on)
 * can be registered via setImageModerationProvider(fn) without changing controllers.
 * No external API calls are performed unless a provider is explicitly configured.
 */

let customProvider = null

export function setImageModerationProvider(providerFn) {
  if (providerFn !== null && typeof providerFn !== 'function') {
    throw new Error('Image moderation provider must be a function or null')
  }
  customProvider = providerFn
}

export function resetImageModerationProvider() {
  customProvider = null
}

/**
 * Inspect image buffer before publishing.
 *
 * @param {Buffer} buffer
 * @param {object} [opts]
 * @returns {Promise<{ ok: boolean, labels: string[] }>}
 */
export async function moderateImage(buffer, opts = {}) {
  if (customProvider) {
    const res = await customProvider(buffer, opts)
    return {
      ok: Boolean(res?.ok),
      labels: Array.isArray(res?.labels) ? res.labels : [],
    }
  }

  return { ok: true, labels: [] }
}
