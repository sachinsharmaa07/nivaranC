/**
 * client/src/utils/exifGps.js
 *
 * Lightweight zero-dependency EXIF GPS & Timestamp extractor for JPEG images.
 * Returns { lat, lng, timestamp } if valid GPSLatitude & GPSLongitude EXIF tags exist
 * and the photo timestamp is within the last 48 hours (and not in the future).
 * Returns { error: 'NO_GPS' | 'EXIF_TOO_OLD' | 'EXIF_FUTURE' } on validation failure.
 */

function readRational(view, offset, littleEndian) {
  const num = view.getUint32(offset, littleEndian)
  const den = view.getUint32(offset + 4, littleEndian)
  return den === 0 ? 0 : num / den
}

function dmsToDecimal(deg, min, sec, ref) {
  let val = deg + min / 60 + sec / 3600
  if (ref === 'S' || ref === 'W') val = -val
  return val
}

function readAscii(view, offset, length) {
  let str = ''
  for (let i = 0; i < length; i++) {
    const code = view.getUint8(offset + i)
    if (code === 0) break
    str += String.fromCharCode(code)
  }
  return str
}

function parseExifDate(str) {
  // Format: "YYYY:MM:DD HH:MM:SS"
  const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/.exec(str?.trim() || '')
  if (!m) return null
  const d = new Date(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
    Number(m[6])
  )
  return Number.isNaN(d.getTime()) ? null : d
}

export async function extractExifGps(file, { maxAgeHours = 48 } = {}) {
  if (!file) return { error: 'NO_GPS' }

  const slice = file.slice(0, 131072)
  const buffer = await slice.arrayBuffer()
  const view = new DataView(buffer)

  if (view.byteLength < 12) return { error: 'NO_GPS' }
  if (view.getUint16(0, false) !== 0xffd8) return { error: 'NO_GPS' }

  let offset = 2
  while (offset + 4 < view.byteLength) {
    const marker = view.getUint16(offset, false)
    offset += 2

    if (marker === 0xffe1) {
      const length = view.getUint16(offset, false)
      const exifHeader = readAscii(view, offset + 2, 6)
      if (exifHeader !== 'Exif') {
        offset += length
        continue
      }

      const tiffStart = offset + 8
      if (tiffStart + 8 > view.byteLength) return { error: 'NO_GPS' }

      const byteOrder = view.getUint16(tiffStart, false)
      const littleEndian = byteOrder === 0x4949
      if (!littleEndian && byteOrder !== 0x4d4d) return { error: 'NO_GPS' }

      const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian)
      const ifd0Start = tiffStart + firstIfdOffset
      if (ifd0Start + 2 > view.byteLength) return { error: 'NO_GPS' }

      const entries = view.getUint16(ifd0Start, littleEndian)
      let gpsIfdOffset = null
      let exifIfdOffset = null
      let ifd0DateTimeStr = null

      for (let i = 0; i < entries; i++) {
        const entryOffset = ifd0Start + 2 + i * 12
        if (entryOffset + 12 > view.byteLength) break
        const tag = view.getUint16(entryOffset, littleEndian)
        if (tag === 0x8825) {
          gpsIfdOffset = view.getUint32(entryOffset + 8, littleEndian)
        } else if (tag === 0x8769) {
          exifIfdOffset = view.getUint32(entryOffset + 8, littleEndian)
        } else if (tag === 0x0132) {
          const count = view.getUint32(entryOffset + 4, littleEndian)
          const valOff = tiffStart + view.getUint32(entryOffset + 8, littleEndian)
          if (valOff + count <= view.byteLength) {
            ifd0DateTimeStr = readAscii(view, valOff, count)
          }
        }
      }

      if (gpsIfdOffset === null) return { error: 'NO_GPS' }

      // Read DateTimeOriginal from ExifIFD if present
      let dateTimeOriginalStr = null
      if (exifIfdOffset !== null) {
        const exifStart = tiffStart + exifIfdOffset
        if (exifStart + 2 <= view.byteLength) {
          const exifEntries = view.getUint16(exifStart, littleEndian)
          for (let i = 0; i < exifEntries; i++) {
            const entryOffset = exifStart + 2 + i * 12
            if (entryOffset + 12 > view.byteLength) break
            const tag = view.getUint16(entryOffset, littleEndian)
            if (tag === 0x9003) {
              const count = view.getUint32(entryOffset + 4, littleEndian)
              const valOff = tiffStart + view.getUint32(entryOffset + 8, littleEndian)
              if (valOff + count <= view.byteLength) {
                dateTimeOriginalStr = readAscii(view, valOff, count)
              }
              break
            }
          }
        }
      }

      const gpsStart = tiffStart + gpsIfdOffset
      if (gpsStart + 2 > view.byteLength) return { error: 'NO_GPS' }

      const gpsEntries = view.getUint16(gpsStart, littleEndian)
      let latRef = null
      let lngRef = null
      let latVals = null
      let lngVals = null

      for (let i = 0; i < gpsEntries; i++) {
        const entryOffset = gpsStart + 2 + i * 12
        if (entryOffset + 12 > view.byteLength) break
        const tag = view.getUint16(entryOffset, littleEndian)
        const count = view.getUint32(entryOffset + 4, littleEndian)
        const valueOffset = tiffStart + view.getUint32(entryOffset + 8, littleEndian)

        if (tag === 0x0001) {
          latRef = String.fromCharCode(view.getUint8(entryOffset + 8))
        } else if (tag === 0x0003) {
          lngRef = String.fromCharCode(view.getUint8(entryOffset + 8))
        } else if (tag === 0x0002 && count === 3 && valueOffset + 24 <= view.byteLength) {
          latVals = [
            readRational(view, valueOffset, littleEndian),
            readRational(view, valueOffset + 8, littleEndian),
            readRational(view, valueOffset + 16, littleEndian),
          ]
        } else if (tag === 0x0004 && count === 3 && valueOffset + 24 <= view.byteLength) {
          lngVals = [
            readRational(view, valueOffset, littleEndian),
            readRational(view, valueOffset + 8, littleEndian),
            readRational(view, valueOffset + 16, littleEndian),
          ]
        }
      }

      if (!latVals || !lngVals) return { error: 'NO_GPS' }

      const lat = dmsToDecimal(latVals[0], latVals[1], latVals[2], latRef || 'N')
      const lng = dmsToDecimal(lngVals[0], lngVals[1], lngVals[2], lngRef || 'E')

      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180 ||
        (lat === 0 && lng === 0)
      ) {
        return { error: 'NO_GPS' }
      }

      // Enforce configurable timestamp rule (default 48h, staff 12h) if EXIF timestamp is present
      const photoDate = parseExifDate(dateTimeOriginalStr || ifd0DateTimeStr)
      if (photoDate) {
        const now = Date.now()
        const diffMs = now - photoDate.getTime()
        const maxAgeMs = maxAgeHours * 60 * 60 * 1000
        const futureToleranceMs = 5 * 60 * 1000 // 5 min clock skew tolerance
        if (diffMs < -futureToleranceMs) {
          return { error: 'EXIF_FUTURE' }
        }
        if (diffMs > maxAgeMs) {
          return { error: 'EXIF_TOO_OLD' }
        }
      }

      return { lat, lng, timestamp: photoDate ? photoDate.toISOString() : null }
    } else if ((marker & 0xff00) !== 0xff00) {
      break
    } else if (marker === 0xffda) {
      break
    } else {
      const length = view.getUint16(offset, false)
      offset += length
    }
  }

  return { error: 'NO_GPS' }
}
