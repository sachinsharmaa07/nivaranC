import { useState, useEffect } from 'react'
import { Mail, MapPin, UserCheck, Clock, AlertTriangle } from 'lucide-react'
import api from '../../utils/api'
import LegalPageShell from './LegalPageShell'
import { LoadingState, ErrorState } from '../../components/FeedbackStates'

export default function GrievanceRedressal() {
  const [meta, setMeta] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadMeta = () => {
    setLoading(true)
    setError('')
    api
      .get('/api/legal/meta')
      .then((res) => setMeta(res.data))
      .catch((err) => setError(err.message || 'Unable to load grievance officer details'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadMeta()
  }, [])

  const officer = meta?.grievanceOfficer

  return (
    <LegalPageShell
      title="Data Protection & Grievance Officer"
      subtitle="Contact details for data privacy inquiries, consent withdrawal questions, and grievance escalation."
      meta={meta}
    >
      {loading && <LoadingState message="Loading grievance officer details…" />}
      <ErrorState message={error} onRetry={loadMeta} />

      {!loading && !error && (
        <div className="space-y-6 text-sm text-slate-700 leading-relaxed">
          {!officer?.configured && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3 text-amber-900">
              <AlertTriangle size={18} className="text-amber-700 flex-shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed">
                <p className="font-bold text-amber-950">Grievance Officer Not Configured</p>
                <p className="mt-0.5">
                  Officer contact fields are read from server configuration (<code className="bg-white/70 px-1 rounded">GRIEVANCE_OFFICER_*</code>). An administrator must configure these before public production launch.
                </p>
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                <UserCheck size={14} className="text-[#E65100]" />
                <span>Officer Name</span>
              </div>
              <p className="font-semibold text-slate-900 text-base">
                {officer?.name || 'Not configured'}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Mail size={14} className="text-[#E65100]" />
                <span>Email Address</span>
              </div>
              <p className="font-semibold text-slate-900 text-base break-all">
                {officer?.email ? (
                  <a href={`mailto:${officer.email}`} className="text-[#E65100] underline">
                    {officer.email}
                  </a>
                ) : (
                  'Not configured'
                )}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                <MapPin size={14} className="text-[#E65100]" />
                <span>Official Postal Address</span>
              </div>
              <p className="font-medium text-slate-800 whitespace-pre-line">
                {officer?.address || 'Not configured'}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Clock size={14} className="text-[#00875A]" />
                <span>Target Response Window</span>
              </div>
              <p className="font-semibold text-slate-900 text-base">
                {officer?.responseDays ? `${officer.responseDays} days` : '15 days'}
              </p>
            </div>
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600 space-y-2">
            <p className="font-bold text-slate-900 text-sm">How to Raise a Privacy Grievance</p>
            <p>
              Please write to the designated Grievance Officer above with your registered email address, the city involved, and details of your concern (correction, erasure, consent, or wrongful visibility). Self-service data export and account anonymisation remain directly accessible inside your citizen portal under <strong>My Data & Account</strong>.
            </p>
          </section>
        </div>
      )}
    </LegalPageShell>
  )
}
