import imagekit from '../config/imagekit.js'
import { toFile } from '@imagekit/nodejs'

/**
 * Phase 8b: Photo storage adapter wrapping ImageKit.
 *
 * Tests can swap in an in-memory adapter via setPhotoStorageAdapter() so they
 * never hit external network storage.
 */

let customAdapter = null

export function setPhotoStorageAdapter(adapter) {
  customAdapter = adapter || null
}

export function resetPhotoStorageAdapter() {
  customAdapter = null
}

function hasImageKitConfig() {
  return Boolean(
    process.env.IMAGEKIT_PUBLIC_KEY &&
      process.env.IMAGEKIT_PRIVATE_KEY &&
      process.env.IMAGEKIT_URL_ENDPOINT
  )
}

export async function uploadPhoto(buffer, { folder = 'nivaran', mimetype = 'image/jpeg', fileName } = {}) {
  if (customAdapter?.uploadPhoto) {
    return customAdapter.uploadPhoto(buffer, { folder, mimetype, fileName })
  }

  if (!hasImageKitConfig()) {
    throw new Error('No image storage provider configured (ImageKit credentials missing)')
  }

  const ext = mimetype === 'image/png' ? 'png' : mimetype === 'image/webp' ? 'webp' : 'jpg'
  const finalName = fileName || `upload-${Date.now()}.${ext}`
  const result = await imagekit.files.upload({
    file: await toFile(buffer, finalName),
    fileName: finalName,
    folder: `/${folder.replace(/^\/+/, '')}`,
  })
  return {
    url: result.url,
    publicId: result.fileId || null,
    provider: 'imagekit',
  }
}

export async function deletePhoto(publicId) {
  if (!publicId) return { deleted: false }
  if (customAdapter?.deletePhoto) {
    return customAdapter.deletePhoto(publicId)
  }
  if (!hasImageKitConfig()) return { deleted: false }
  try {
    await imagekit.files.delete(publicId)
    return { deleted: true }
  } catch {
    return { deleted: false }
  }
}

export function getDeliveryUrl(url) {
  if (customAdapter?.getDeliveryUrl) {
    return customAdapter.getDeliveryUrl(url)
  }
  return url || null
}

export default {
  uploadPhoto,
  deletePhoto,
  getDeliveryUrl,
  setPhotoStorageAdapter,
  resetPhotoStorageAdapter,
}
