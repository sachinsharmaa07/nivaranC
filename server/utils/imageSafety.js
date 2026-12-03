import sharp from 'sharp'

/**
 * Phase 8b: Image upload validation (magic bytes) and safe re-encoding via sharp.
 *
 * - Never trusts Multer's declared mimetype or file extension.
 * - Verifies JPEG, PNG, or WebP magic bytes and confirms declared mimetype matches.
 * - Auto-orients (.rotate()), strips all EXIF/GPS/XMP/IPTC metadata,
 *   caps longest side (PHOTO_MAX_SIDE_PX, default 1600), and re-encodes
 *   at PHOTO_QUALITY (default 80).
 */

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const MAX_IMAGE_FILES = 1

export function normalizeImageMime(mime) {
  if (!mime || typeof mime !== 'string') return ''
  const lower = mime.trim().toLowerCase()
  if (lower === 'image/jpg') return 'image/jpeg'
  return lower
}

/**
 * Inspect actual binary magic bytes for JPEG, PNG, or WebP.
 * Returns normalized mimetype or null if not an allowed image format.
 */
export function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg'
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png'
  }

  // WebP: "RIFF" ... "WEBP"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp'
  }

  return null
}

/**
 * Validate uploaded image bytes and ensure declared mimetype is consistent with magic bytes.
 * Throws Error with statusCode = 400 on mismatch or non-image bytes.
 */
export function validateImageMagicBytes(buffer, declaredMime = '') {
  const detected = detectImageType(buffer)
  if (!detected) {
    const err = new Error('Invalid image file content. Only valid JPEG, PNG, and WebP images are allowed.')
    err.statusCode = 400
    throw err
  }

  const normalizedDeclared = normalizeImageMime(declaredMime)
  if (normalizedDeclared && normalizedDeclared !== detected) {
    const err = new Error(`File content (${detected}) does not match declared type (${normalizedDeclared}).`)
    err.statusCode = 400
    throw err
  }

  return detected
}

function getPositiveInt(envKey, fallback, min = 1, max = 10000) {
  const raw = process.env[envKey]
  if (raw === undefined || raw === null || String(raw).trim() === '') return fallback
  const n = parseInt(String(raw).trim(), 10)
  if (Number.isNaN(n) || n < min) return fallback
  return Math.min(n, max)
}

/**
 * Re-encode an image buffer safely using sharp:
 * - Auto-orients based on EXIF orientation BEFORE stripping EXIF
 * - Strips all metadata (EXIF, GPS, XMP, camera info)
 * - Resizes longest side <= PHOTO_MAX_SIDE_PX (default 1600, fit inside, no upscaling)
 * - Encodes at PHOTO_QUALITY (default 80)
 */
export async function prepareImage(buffer, opts = {}) {
  const detectedMime = validateImageMagicBytes(buffer, opts.declaredMime)

  const maxSidePx = opts.maxSidePx ?? getPositiveInt('PHOTO_MAX_SIDE_PX', 1600, 100, 8000)
  const quality = opts.quality ?? getPositiveInt('PHOTO_QUALITY', 80, 1, 100)

  let pipeline = sharp(buffer, { failOn: 'error' })
    .rotate() // auto-orient before metadata strip
    .resize({
      width: maxSidePx,
      height: maxSidePx,
      fit: 'inside',
      withoutEnlargement: true,
    })

  // Note: sharp omits metadata by default; not calling withMetadata() strips EXIF/GPS/XMP/IPTC.
  let outBuffer
  let format
  let extension
  let mimetype = detectedMime

  if (detectedMime === 'image/png') {
    format = 'png'
    extension = 'png'
    outBuffer = await pipeline.png({ compressionLevel: 9 }).toBuffer()
  } else if (detectedMime === 'image/webp') {
    format = 'webp'
    extension = 'webp'
    outBuffer = await pipeline.webp({ quality }).toBuffer()
  } else {
    format = 'jpeg'
    extension = 'jpg'
    mimetype = 'image/jpeg'
    outBuffer = await pipeline.jpeg({ quality, mozjpeg: true }).toBuffer()
  }

  const outMeta = await sharp(outBuffer).metadata()

  return {
    buffer: outBuffer,
    mimetype,
    extension,
    format,
    width: outMeta.width || null,
    height: outMeta.height || null,
    sizeBytes: outBuffer.length,
  }
}

/**
 * Express middleware running right after Multer upload.single(...).
 * Rejects spoofed/invalid files with 400 and replaces req.file.buffer with
 * metadata-stripped re-encoded output.
 */
export const verifyUploadedImage = async (req, res, next) => {
  if (!req.file) return next()
  try {
    const prepared = await prepareImage(req.file.buffer, {
      declaredMime: req.file.mimetype,
    })
    req.file.buffer = prepared.buffer
    req.file.mimetype = prepared.mimetype
    req.file.size = prepared.sizeBytes
    req.preparedImage = prepared
    next()
  } catch (err) {
    err.statusCode = 400
    if (!err.message || !err.statusCode) {
      err.message = 'Invalid or corrupted image file.'
    }
    next(err)
  }
}
