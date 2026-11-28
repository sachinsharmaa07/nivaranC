import React, { useState } from 'react'
import { Send, FileText, X } from 'lucide-react'

export function Composer({
  onSend,
  disabled = false,
  placeholder = 'Type your message… (Enter to send, Shift+Enter for newline)',
  selectedReport = null,
  onClearReport = null,
  theme = 'citizen',
}) {
  const [text, setText] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit(e)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!text.trim() || disabled || submitting) return

    try {
      setSubmitting(true)
      await onSend(text.trim(), selectedReport?._id || null)
      setText('')
      if (onClearReport) onClearReport()
    } catch (err) {
      // Error handled by caller
    } finally {
      setSubmitting(false)
    }
  }

  const isSuperAdmin = theme === 'superadmin'

  const buttonBg =
    theme === 'admin'
      ? 'bg-[#0B2545] hover:bg-[#134074]'
      : theme === 'staff'
      ? 'bg-[#00875A] hover:bg-[#006e49]'
      : theme === 'superadmin'
      ? 'bg-indigo-600 hover:bg-indigo-700'
      : 'bg-[#E65100] hover:bg-[#c44300]'

  const containerBg = isSuperAdmin ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
  const textareaBg = isSuperAdmin ? 'bg-slate-950 border-slate-700 text-slate-100 placeholder-slate-500' : 'bg-white border-slate-300 text-slate-900'

  return (
    <form onSubmit={handleSubmit} className={`p-3 border-t ${containerBg}`}>
      {selectedReport && (
        <div className="flex items-center justify-between bg-amber-50 border border-amber-200 text-amber-800 text-xs px-2.5 py-1.5 rounded-lg mb-2">
          <div className="flex items-center gap-1.5 truncate">
            <FileText size={12} className="shrink-0 text-amber-600" />
            <span className="truncate font-semibold">Attached: {selectedReport.title || selectedReport.ticketId}</span>
          </div>
          {onClearReport && (
            <button
              type="button"
              onClick={onClearReport}
              className="text-amber-500 hover:text-amber-700 ml-2"
            >
              <X size={12} />
            </button>
          )}
        </div>
      )}

      <div className="flex items-end gap-2">
        <div className="flex-1 relative">
          <textarea
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled || submitting}
            placeholder={disabled ? 'This thread is closed.' : placeholder}
            maxLength={2000}
            className={`w-full text-xs p-2.5 border rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-none disabled:bg-slate-800/40 disabled:text-slate-500 ${textareaBg}`}
          />
          <div className="absolute right-2 bottom-1.5 text-[9px] text-slate-400 font-mono">
            {text.length}/2000
          </div>
        </div>

        <button
          type="submit"
          disabled={disabled || submitting || !text.trim()}
          className={`h-10 px-4 rounded-xl text-white font-medium text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 shadow-sm shrink-0 ${buttonBg}`}
          title="Send message"
        >
          <Send size={13} />
          <span className="hidden sm:inline">Send</span>
        </button>
      </div>
    </form>
  )
}

export default Composer
