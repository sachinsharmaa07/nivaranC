import React, { useState } from 'react'
import { X, Send, AlertCircle } from 'lucide-react'

export function NewConversationModal({
  isOpen,
  onClose,
  onSubmit,
  title = 'Contact City Administration',
  showSubject = true,
  defaultSubject = '',
  report = null,
}) {
  const [subject, setSubject] = useState(defaultSubject)
  const [body, setBody] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  if (!isOpen) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!body.trim()) {
      setError('Message body cannot be empty')
      return
    }
    if (showSubject && (!subject.trim() || subject.trim().length < 3)) {
      setError('Subject must be at least 3 characters')
      return
    }

    try {
      setSubmitting(true)
      setError('')
      await onSubmit({
        subject: subject.trim(),
        body: body.trim(),
        reportId: report?._id || null,
      })
      onClose()
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to start conversation')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">{title}</h3>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 rounded-lg">
            <X size={16} />
          </button>
        </div>

        {report && (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs p-2.5 rounded-xl">
            Linking to report: <strong>{report.title}</strong> ({report.ticketId})
          </div>
        )}

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs p-2.5 rounded-xl flex items-center gap-1.5">
            <AlertCircle size={14} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {showSubject && (
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Subject:
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of your question or issue…"
                maxLength={120}
                className="w-full text-xs p-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E65100]/20 focus:border-[#E65100]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Message:
            </label>
            <textarea
              rows={4}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Provide complete details so the administration can assist you effectively…"
              maxLength={2000}
              className="w-full text-xs p-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E65100]/20 focus:border-[#E65100]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 bg-[#E65100] hover:bg-[#d44800] text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 disabled:opacity-50 shadow-sm"
            >
              <Send size={13} />
              <span>{submitting ? 'Starting…' : 'Start Conversation'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default NewConversationModal
