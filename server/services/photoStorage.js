import cloudinary from '../config/cloudinary.js'
import imagekit from '../config/imagekit.js'
import { toFile } from '@imagekit/nodejs'

/**
 * Phase 8b: Photo storage adapter wrapping Cloudinary (with ImageKit fallback if
 * only ImageKit credentials exist in the local environment).
 *
 * Exports uploadPhoto, deletePhoto, getDeliveryUrl, and test adapter injection.
 * Note: getDeliveryUrl can apply Cloudinary `e_blur_faces` when PHOTO_BLUR_FACES=true,
 * which depends on Cloudinary plan/add-ons; vehicle number plates and house numbers
 * are NOT automatically blurred.
 */

let customAdapter = null

export function setPhotoStorageAdapter(adapter) {
  customAdapter = adapter || null
}

export function resetPhotoStorageAdapter() {
  customAdapter = null
}

function hasCloudinaryConfig() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  )
}

function hasImageKitConfig() {
  return Boolean(
    process.env.IMAGEKIT_PUBLIC_KEY &&
      process.env.IMAGEKIT_PRIVATE_KEY &&
      process.env.IMAGEKIT_URL_ENDPOINT
  )
}

function extractCloudinaryPublicId(urlOrId) {
  if (!urlOrId || typeof urlOrId !== 'string') return null
  if (!urlOrId.startsWith('http://') && !urlOrId.startsWith('https://')) {
    return urlOrId
  }
  const match = urlOrId.match(/\/image\/upload\/(?:[^/]+\/)*?(?:v\d+\/)?(.+?)(?:\.[a-z0-9]+)?$/i)
  return match ? match[1] : null
}

const defaultCloudinaryAdapter = {
  async uploadPhoto(buffer, { filename = `photo-${Date.now()}.jpg`, mimetype = 'image/jpeg', folder = 'nivaran/reports' } = {}) {
    if (hasCloudinaryConfig()) {
      return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder, resource_type: 'image' },
          (err, result) => {
            if (err) return reject(err)
            resolve({
              url: result.secure_url || result.url,
              publicId: result.public_id,
              provider: 'cloudinary',
            })
          }
        )
        stream.end(buffer)
      })
    }

    if (hasImageKitConfig()) {
      const safeName = filename.replace(/[^a-zA-Z0-9.-]/g, '_')
      const file = await toFile(buffer, safeName, { type: mimetype })
      const ikFolder = folder.startsWith('/') ? folder : `/${folder}`
      const uploadResponse = await imagekit.files.upload({
        file,
        fileName: safeName,
        useUniqueFileName: true,
        folder: ikFolder,
      })
      if (!uploadResponse || !uploadResponse.url) {
        throw new Error('Invalid response from storage provider')
      }
      return {
        url: uploadResponse.url,
        publicId: uploadResponse.fileId || uploadResponse.url,
        provider: 'imagekit',
      }
    }

    throw new Error('No photo storage provider configured')
  },

  async deletePhoto(urlOrPublicId) {
    if (!urlOrPublicId) return { deleted: false }
    if (hasCloudinaryConfig()) {
      const publicId = extractCloudinaryPublicId(urlOrPublicId)
      if (!publicId) return { deleted: false }
      const result = await cloudinary.uploader.destroy(publicId, { resource_type: 'image' })
      return { deleted: result?.result === 'ok' || result?.result === 'not found', result }
    }
    return { deleted: false }
  },
}

export async function uploadPhoto(buffer, opts = {}) {
  const adapter = customAdapter || defaultCloudinaryAdapter
  return adapter.uploadPhoto(buffer, opts)
}

export async function deletePhoto(urlOrPublicId) {
  const adapter = customAdapter || defaultCloudinaryAdapter
  if (typeof adapter.deletePhoto !== 'function') return { deleted: false }
  return adapter.deletePhoto(urlOrPublicId)
}

/**
 * Construct delivery URL for a stored photo.
 * Adds Cloudinary `e_blur_faces` ONLY for staff/admin views when `PHOTO_BLUR_FACES=true` (or blurFaces: true).
 * Accepts either full Cloudinary URLs, bare public_ids, or external URLs.
 */
export function getDeliveryUrl(urlOrPublicId, { role = 'citizen', blurFaces } = {}) {
  if (!urlOrPublicId || typeof urlOrPublicId !== 'string') return null

  const adapterUrl = customAdapter?.getDeliveryUrl
    ? customAdapter.getDeliveryUrl(urlOrPublicId, { role, blurFaces })
    : urlOrPublicId

  if (!adapterUrl) return null

  const shouldBlur =
    blurFaces !== undefined
      ? Boolean(blurFaces)
      : process.env.PHOTO_BLUR_FACES === 'true'

  const eligibleRole = role === 'staff' || role === 'admin' || role === 'superadmin'

  if (!shouldBlur || !eligibleRole) {
    return adapterUrl
  }

  // Full Cloudinary delivery URL
  if (/^https?:\/\/res\.cloudinary\.com\/.+\/image\/upload\//i.test(adapterUrl)) {
    if (adapterUrl.includes('e_blur_faces')) return adapterUrl
    return adapterUrl.replace(/(\/image\/upload\/)/i, '$1e_blur_faces/')
  }

  // Bare Cloudinary public_id (not http(s))
  if (!/^https?:\/\//i.test(adapterUrl) && !adapterUrl.startsWith('/')) {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME || 'demo'
    if (hasCloudinaryConfig()) {
      return cloudinary.url(adapterUrl, {
        secure: true,
        transformation: [{ effect: 'blur_faces' }],
      })
    }
    return `https://res.cloudinary.com/${cloudName}/image/upload/e_blur_faces/${adapterUrl}`
  }

  return adapterUrl
}
