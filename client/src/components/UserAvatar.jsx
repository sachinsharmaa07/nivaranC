import { useState, useEffect } from 'react'

/**
 * UserAvatar — displays a profile photo or a coloured initials fallback.
 *
 * Props:
 *   src       {string|{url?: string}|null}  — ImageKit URL or { url } object (or null for fallback)
 *   name      {string}       — user's display name (used to derive initials)
 *   size      {number}       — pixel size of the avatar circle (default 36)
 *   className {string}       — extra Tailwind classes
 */
export default function UserAvatar({ src, name = '', size = 36, className = '' }) {
  const resolvedSrc = typeof src === 'string' ? src : src?.url || null
  const [imgError, setImgError] = useState(false)

  useEffect(() => {
    setImgError(false)
  }, [resolvedSrc])

  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join('')

  const style = { width: size, height: size, minWidth: size, fontSize: Math.max(10, size * 0.38) }

  if (resolvedSrc && !imgError) {
    return (
      <img
        src={resolvedSrc}
        alt={name}
        style={style}
        className={`rounded-full object-cover ring-2 ring-white/30 ${className}`}
        onError={() => setImgError(true)}
      />
    )
  }

  return (
    <div
      style={style}
      className={`rounded-full bg-kesariya/80 text-white font-bold flex items-center justify-center select-none ring-2 ring-white/20 ${className}`}
    >
      {initials || '?'}
    </div>
  )
}
