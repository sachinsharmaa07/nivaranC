import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck, FileText, LogOut, CheckCircle2 } from 'lucide-react'
import api from '../utils/api'
import { useAuth } from '../context/AuthContext'
import { ErrorState } from './FeedbackStates'

/**
 * Blocking "Review & Accept" consent screen displayed whenever a logged-in user
 * lacks consent at the current Privacy Policy / Terms version or 18+ age confirmation.
 */
export default function ConsentGateModal() {
  const { user, updateUser, logout } = useAuth()
  const [meta, setMeta] = useState(null)
  const [acceptTerms, setAcceptTerms] = useState(false)
  const [ageConfirmed, setAgeConfirmed] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .get('/api/legal/meta')
      .then((res) => setMeta(res.data))
      .catch(() => {})
  }, [])

  const handleAccept = async (e) => {
    e.preventDefault()
    setError('')
    if (!acceptTerms || !ageConfirmed) {
      return setError('Please agree to both checkboxes before continuing.')
    }
    setSubmitting(true)
    try {
      const res = await api.post('/api/me/consent', {
        acceptTerms: true,
        ageConfirmed: true,
      })
      if (res.data?.user) {
        updateUser({ ...res.data.user, consentRequired: false })
      } else {
        updateUser({ consentRequired: false, ageConfirmed: true })
      }
    } catch (err) {
      setError(err.message || 'Unable to record consent. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-lg rounded-3xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        <div className="h-1.5 flex">
          <div className="flex-1 bg-[#E65100]" />
          <div className="flex-1 bg-slate-200" />
          <div className="flex-1 bg-[#00875A]" />
        </div>

        <div className="p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-orange-50 border border-orange-200 flex items-center justify-center text-[#E65100] flex-shrink-0">
              <ShieldCheck size={22} />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold uppercase tracking-wider mb-1">
                {meta?.policyStatus === 'draft' ? 'Draft Policy Notice' : 'Policy Update'}
              </span>
              <h1 className="font-display font-bold text-xl text-slate-900">
                Review and Accept Terms to Continue
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Signed in as <strong className="text-slate-700">{user?.name || user?.email}</strong>
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600 leading-relaxed space-y-2">
            <p>
              Nivaran collects your name, email, optional phone number, home city, report locations, photos (EXIF metadata stripped), and IP address for civic grievance routing and abuse prevention under India&apos;s Digital Personal Data Protection Act, 2023.
            </p>
            {meta && (
              <p className="font-mono text-[11px] text-slate-500">
                Privacy v{meta.privacyVersion} · Terms v{meta.termsVersion}
              </p>
            )}
            <div className="flex flex-wrap gap-4 pt-1 font-semibold text-[#E65100]">
              <Link to="/privacy" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">
                <FileText size={12} /> Read Privacy Policy
              </Link>
              <Link to="/terms" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">
                <FileText size={12} /> Read Terms of Use
              </Link>
            </div>
          </div>

          <ErrorState message={error} />

          <form onSubmit={handleAccept} className="space-y-3.5">
            <label className="flex items-start gap-2.5 cursor-pointer p-3 rounded-xl border border-slate-200 hover:bg-slate-50">
              <input
                type="checkbox"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                className="mt-0.5 flex-shrink-0"
                style={{ accentColor: '#E65100' }}
              />
              <span className="text-xs text-slate-700 leading-relaxed">
                I agree to the{' '}
                <Link to="/privacy" target="_blank" rel="noopener noreferrer" className="font-bold text-[#E65100] underline">
                  Privacy Policy
                </Link>{' '}
                and{' '}
                <Link to="/terms" target="_blank" rel="noopener noreferrer" className="font-bold text-[#E65100] underline">
                  Terms of Use
                </Link>
                .
              </span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer p-3 rounded-xl border border-slate-200 hover:bg-slate-50">
              <input
                type="checkbox"
                checked={ageConfirmed}
                onChange={(e) => setAgeConfirmed(e.target.checked)}
                className="mt-0.5 flex-shrink-0"
                style={{ accentColor: '#E65100' }}
              />
              <span className="text-xs text-slate-700 leading-relaxed">
                I confirm that I am <strong>18 years or older</strong>.
              </span>
            </label>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                type="submit"
                disabled={submitting || !acceptTerms || !ageConfirmed}
                className="flex-1 py-3 px-4 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 transition disabled:opacity-50"
                style={{ background: 'linear-gradient(135deg, #E65100, #FF7A00)' }}
              >
                <CheckCircle2 size={16} />
                <span>{submitting ? 'Saving Consent…' : 'Accept & Continue'}</span>
              </button>

              <button
                type="button"
                onClick={logout}
                className="py-3 px-4 rounded-xl text-xs font-semibold text-slate-600 border border-slate-200 hover:bg-slate-100 flex items-center justify-center gap-1.5"
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
