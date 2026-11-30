import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle } from 'lucide-react'
import api from '../../utils/api'
import LegalPageShell from './LegalPageShell'
import { LoadingState, ErrorState } from '../../components/FeedbackStates'

export default function TermsOfUse() {
  const [meta, setMeta] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadMeta = () => {
    setLoading(true)
    setError('')
    api
      .get('/api/legal/meta')
      .then((res) => setMeta(res.data))
      .catch((err) => setError(err.message || 'Unable to load terms metadata'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadMeta()
  }, [])

  return (
    <LegalPageShell
      title="Terms of Use"
      subtitle="Rules governing responsible civic reporting, content moderation, and platform limitations."
      meta={meta}
    >
      {loading && <LoadingState message="Loading terms of use…" />}
      <ErrorState message={error} onRetry={loadMeta} />

      {!loading && !error && (
        <div className="space-y-6 text-sm text-slate-700 leading-relaxed">
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 text-rose-900">
            <AlertCircle size={20} className="text-rose-700 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-rose-950">Not an Emergency Service</p>
              <p className="text-xs leading-relaxed">
                Nivaran is strictly for non-emergency municipal infrastructure reporting. Do not rely on Nivaran for life-threatening situations, active crimes, fires, or medical emergencies. Call emergency services immediately:
              </p>
              <p className="text-xs font-mono font-bold text-rose-950 pt-1">
                Police: 112 · Fire: 101 · Ambulance: 108
              </p>
            </div>
          </div>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-lg text-slate-900">1. Eligibility</h2>
            <p>
              By creating an account, you confirm that you are <strong>18 years of age or older</strong> and that your registration details are truthful.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-lg text-slate-900">2. Acceptable Use</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Submit accurate reports of genuine local civic infrastructure issues within covered municipalities.</li>
              <li>Do not submit fabricated reports, repeated duplicate bursts, promotional links, profanity, or threats.</li>
              <li>Do not publish other people&apos;s personal data (phone numbers, email addresses, home names) in text fields, and avoid capturing faces, vehicle number plates, or house numbers in photos.</li>
              <li>Do not attempt to bypass rate limits, exploit authentication endpoints, or tamper with municipal workflows.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-lg text-slate-900">3. Moderation, Photo Hiding & Account Restriction</h2>
            <p>
              Automated rules and optional image-review hooks may flag suspicious reports or photos for municipal review without rejecting genuine issues outright. City administrators may hide sensitive photos (<code className="text-xs bg-slate-100 px-1 py-0.5 rounded">photoHidden</code>), mark spam reports as rejected, and temporarily restrict accounts that repeatedly abuse the service (3 rejected spam reports within 30 days triggers an automatic 7-day reporting restriction).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-lg text-slate-900">4. No Guarantee of Resolution Time</h2>
            <p>
              While Nivaran displays statutory turnaround timelines and SLA escalation flags to help municipal administrators prioritise field work, submitting a report through Nivaran <strong>does not guarantee repair within any fixed timeframe or specific field outcome</strong>. Municipalities act subject to local operational capacity and engineering constraints.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-lg text-slate-900">5. Account Deletion & Preserved Civic Records</h2>
            <p>
              Citizens may anonymise and close their account anytime via <Link to="/citizen/data" className="font-semibold text-[#E65100] underline">My Data & Account</Link>. See our <Link to="/privacy" className="font-semibold text-[#E65100] underline">Privacy Policy</Link> and <Link to="/grievance" className="font-semibold text-[#E65100] underline">Grievance Redressal</Link> notice for details.
            </p>
          </section>
        </div>
      )}
    </LegalPageShell>
  )
}
