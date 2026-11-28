import React from 'react'
import { UnreadBadge } from './UnreadBadge'
import { FileText, Shield, User, Building2 } from 'lucide-react'

export function ConversationItem({ conversation, isSelected, onClick, theme = 'citizen' }) {
  if (!conversation) return null

  const {
    subject = 'Conversation',
    participantLabel,
    participantName,
    lastMessagePreview,
    lastMessageAt,
    unreadCount = 0,
    status = 'open',
    report,
    type,
  } = conversation

  const isClosed = status === 'closed'
  const timeStr = lastMessageAt
    ? new Date(lastMessageAt).toLocaleDateString([], {
        month: 'short',
        day: 'numeric',
      })
    : ''

  const selectedClass =
    theme === 'admin'
      ? 'bg-slate-100 border-l-4 border-l-[#0B2545]'
      : theme === 'staff'
      ? 'bg-emerald-50 border-l-4 border-l-[#00875A]'
      : theme === 'superadmin'
      ? 'bg-slate-800/80 border-l-4 border-l-indigo-500 text-white'
      : 'bg-amber-500/10 border-l-4 border-l-[#E65100]'

  const textPrimary = theme === 'superadmin' ? 'text-slate-100' : 'text-slate-900'
  const textSecondary = theme === 'superadmin' ? 'text-slate-400' : 'text-slate-500'
  const textMuted = theme === 'superadmin' ? 'text-slate-500' : 'text-slate-400'
  const borderClass = theme === 'superadmin' ? 'border-slate-800' : 'border-slate-100'
  const hoverClass = theme === 'superadmin' ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50'

  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full text-left p-3.5 transition-all border-b ${borderClass} flex flex-col gap-1.5 focus:outline-none ${
        isSelected
          ? selectedClass
          : `${hoverClass} border-l-4 border-l-transparent`
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className={`text-xs font-bold ${textPrimary} truncate`}>
            {subject}
          </span>
          {isClosed && (
            <span className="shrink-0 text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200">
              Closed
            </span>
          )}
        </div>
        <span className={`text-[10px] ${textMuted} font-mono shrink-0`}>
          {timeStr}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className={`text-[11px] ${textSecondary} truncate`}>
          {participantLabel || participantName || 'Administration'}
        </span>
        {unreadCount > 0 && <UnreadBadge count={unreadCount} theme={theme} />}
      </div>

      {lastMessagePreview && (
        <p className={`text-xs ${textMuted} line-clamp-1 break-words font-normal`}>
          {lastMessagePreview}
        </p>
      )}

      {report && (
        <div className="flex items-center gap-1 text-[10px] text-amber-700 font-mono mt-0.5">
          <FileText size={10} className="shrink-0" />
          <span className="truncate">Ref: {report.ticketId || report.title || 'Civic Issue'}</span>
        </div>
      )}
    </button>
  )
}

export default ConversationItem
