import React from 'react'
import { FileText, ExternalLink } from 'lucide-react'

export function MessageBubble({ message, isOwn, theme = 'citizen' }) {
  if (!message) return null

  const {
    sender,
    senderName,
    senderRole,
    body = '',
    createdAt,
    report,
    isBroadcast
  } = message

  const displayName = senderName || (typeof sender === 'object' ? sender?.name : null) || (isOwn ? 'You' : 'User')
  const timeStr = createdAt
    ? new Date(createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : ''

  const roleBadge = isOwn
    ? 'You'
    : senderRole === 'admin'
    ? 'City Administrator'
    : senderRole === 'superadmin'
    ? 'Super Admin'
    : senderRole === 'staff'
    ? 'Staff Member'
    : 'Citizen'

  const ownBg =
    theme === 'admin'
      ? 'bg-[#0B2545] text-white rounded-tr-none'
      : theme === 'staff'
      ? 'bg-[#00875A] text-white rounded-tr-none'
      : theme === 'superadmin'
      ? 'bg-indigo-600 text-white rounded-tr-none'
      : 'bg-[#E65100] text-white rounded-tr-none'

  const otherBg =
    theme === 'superadmin'
      ? 'bg-slate-900 text-slate-100 border border-slate-800 rounded-tl-none'
      : 'bg-white text-slate-800 border border-slate-200/90 rounded-tl-none'

  const labelColor = theme === 'superadmin' ? 'text-slate-400' : 'text-slate-600'
  const subLabelColor = theme === 'superadmin' ? 'text-slate-500' : 'text-slate-400'

  return (
    <div className={`flex flex-col mb-4 ${isOwn ? 'items-end' : 'items-start'}`}>
      <div className="flex items-center gap-1.5 mb-1 px-1">
        <span className={`text-[11px] font-bold ${labelColor}`}>
          {isOwn ? 'You' : displayName}
        </span>
        <span className={`text-[10px] ${subLabelColor} font-mono`}>({roleBadge})</span>
        {isBroadcast && (
          <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 border border-amber-200">
            Announcement
          </span>
        )}
      </div>

      <div
        className={`relative max-w-[85%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 shadow-sm text-sm ${
          isOwn
            ? ownBg
            : isBroadcast
            ? 'bg-amber-50 text-slate-900 border border-amber-200 rounded-tl-none'
            : otherBg
        }`}
      >
        {report && (
          <div
            className={`flex items-center gap-2 p-2 mb-2 rounded-lg text-xs border ${
              isOwn
                ? 'bg-black/20 border-white/20 text-white'
                : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            <FileText size={14} className="shrink-0" />
            <div className="min-w-0 flex-1 truncate">
              <span className="font-semibold block truncate">Report: {report.title || report.ticketId || 'Civic Report'}</span>
              {report.status && (
                <span className="text-[10px] uppercase font-mono tracking-wider opacity-80">
                  Status: {report.status}
                </span>
              )}
            </div>
          </div>
        )}

        <p className="whitespace-pre-wrap leading-relaxed break-words font-normal">
          {body}
        </p>

        <div
          className={`text-[10px] text-right mt-1 font-mono ${
            isOwn ? 'text-white/70' : subLabelColor
          }`}
        >
          {timeStr}
        </div>
      </div>
    </div>
  )
}

export default MessageBubble
