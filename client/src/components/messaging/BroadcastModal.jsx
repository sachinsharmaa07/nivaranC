import React, { useState } from 'react'
import { X, Send, Megaphone, AlertCircle } from 'lucide-react'

export function BroadcastModal({
  isOpen,
  onClose,
  onSubmit,
  title = 'Send Broadcast Announcement',
  targetType = 'staff', // 'cities' | 'staff'
  departments = [],
  cities = [],
}) {
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [selectedDept, setSelectedDept] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  if (!isOpen) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!subject.trim() || subject.trim().length < 3) {
      setError('Subject must be at least 3 characters')
      return
    }
    if (!body.trim()) {
      setError('Message body cannot be empty')
      return
    }

    try {
      setSubmitting(true)
      setError('')
      const payload = {
        subject: subject.trim(),
        body: body.trim(),
      }
      if (targetType === 'staff' && selectedDept) {
        payload.departmentId = selectedDept
      }
      await onSubmit(payload)
      onClose()
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to dispatch broadcast')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Megaphone className="text-[#E65100]" size={18} />
            <h3 className="text-base font-bold text-slate-900">{title}</h3>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 rounded-lg">
            <X size={16} />
          </button>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs p-2.5 rounded-xl flex items-center gap-1.5">
            <AlertCircle size={14} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {targetType === 'staff' && departments.length > 0 && (
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Target Department:
              </label>
              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="w-full text-xs p-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E65100]/20 focus:border-[#E65100]"
              >
                <option value="">All Internal Departments</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Announcement Title / Subject:
            </label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Official announcement subject…"
              maxLength={120}
              className="w-full text-xs p-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E65100]/20 focus:border-[#E65100]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Announcement Directive:
            </label>
            <textarea
              rows={4}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write the full directive message to be delivered into recipient threads…"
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
              <span>{submitting ? 'Dispatching…' : 'Dispatch Announcement'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default BroadcastModal
