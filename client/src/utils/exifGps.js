/**
 * client/src/utils/exifGps.js
 *
 * Lightweight zero-dependency EXIF GPS coordinate extractor for JPEG images.
 * Returns { lat, lng } if valid GPSLatitude & GPSLongitude EXIF tags exist,
 * or null if the image is not geo-tagged.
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

export async function extractExifGps(file) {
  if (!file) return null

  // Read first 128 KB (EXIF APP1 header is always near the start of the file)
  const slice = file.slice(0, 131072)
  const buffer = await slice.arrayBuffer()
  const view = new DataView(buffer)

  if (view.byteLength < 12) return null

  // Must be JPEG (0xFFD8)
  if (view.getUint16(0, false) !== 0xffd8) return null

  let offset = 2
  while (offset + 4 < view.byteLength) {
    const marker = view.getUint16(offset, false)
    offset += 2

    if (marker === 0xffe1) {
      // APP1 segment
      const length = view.getUint16(offset, false)
      const exifHeader = readAscii(view, offset + 2, 6)
      if (exifHeader !== 'Exif') {
        offset += length
        continue
      }

      const tiffStart = offset + 8
      if (tiffStart + 8 > view.byteLength) return null

      const byteOrder = view.getUint16(tiffStart, false)
      const littleEndian = byteOrder === 0x4949 // 'II'
      if (!littleEndian && byteOrder !== 0x4d4d) return null // 'MM'

      const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian)
      const ifd0Start = tiffStart + firstIfdOffset
      if (ifd0Start + 2 > view.byteLength) return null

      const entries = view.getUint16(ifd0Start, littleEndian)
      let gpsIfdOffset = null

      for (let i = 0; i < entries; i++) {
        const entryOffset = ifd0Start + 2 + i * 12
        if (entryOffset + 12 > view.byteLength) break
        const tag = view.getUint16(entryOffset, littleEndian)
        if (tag === 0x8825) {
          // GPSInfoIFDPointer
          gpsIfdOffset = view.getUint32(entryOffset + 8, littleEndian)
          break
        }
      }

      if (gpsIfdOffset === null) return null

      const gpsStart = tiffStart + gpsIfdOffset
      if (gpsStart + 2 > view.byteLength) return null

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
          // GPSLatitudeRef ('N' or 'S')
          latRef = String.fromCharCode(view.getUint8(entryOffset + 8))
        } else if (tag === 0x0003) {
          // GPSLongitudeRef ('E' or 'W')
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

      if (!latVals || !lngVals) return null

      const lat = dmsToDecimal(latVals[0], latVals[1], latVals[2], latRef || 'N')
      const lng = dmsToDecimal(lngVals[0], lngVals[1], lngVals[2], lngRef || 'E')

      if (
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        lat >= -90 &&
        lat <= 90 &&
        lng >= -180 &&
        lng <= 180 &&
        !(lat === 0 && lng === 0)
      ) {
        return { lat, lng }
      }
      return null
    } else if ((marker & 0xff00) !== 0xff00) {
      break
    } else if (marker === 0xffda) {
      // Start of scan — no more metadata
      break
    } else {
      const length = view.getUint16(offset, false)
      offset += length
    }
  }

  return null
}
