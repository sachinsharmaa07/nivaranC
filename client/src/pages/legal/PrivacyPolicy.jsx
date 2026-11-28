import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import api from '../../utils/api'
import LegalPageShell from './LegalPageShell'
import { LoadingState, ErrorState } from '../../components/FeedbackStates'

export default function PrivacyPolicy() {
  const [meta, setMeta] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadMeta = () => {
    setLoading(true)
    setError('')
    api
      .get('/api/legal/meta')
      .then((res) => setMeta(res.data))
      .catch((err) => setError(err.message || 'Unable to load policy metadata'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadMeta()
  }, [])

  return (
    <LegalPageShell
      title="Privacy Policy"
      subtitle="Plain-language notice on how Nivaran collects, processes, protects, and deletes personal data."
      meta={meta}
    >
      {loading && <LoadingState message="Loading privacy policy…" />}
      <ErrorState message={error} onRetry={loadMeta} />

      {!loading && !error && (
        <div className="space-y-6 text-sm text-slate-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-display font-bold text-lg text-slate-900">1. What Personal Data We Collect</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li><strong>Account details:</strong> Full name, email address, optional mobile phone number, role (citizen / staff / admin), and selected home city or municipality.</li>
              <li><strong>Civic reports & photos:</strong> Report titles, descriptions, optional street/locality notes, pinned map coordinates, and uploaded issue/resolution photos (from which EXIF, GPS, and camera metadata are automatically stripped on upload).</li>
              <li><strong>Security & anti-abuse telemetry:</strong> Client IP address and security counters (stored temporarily with TTL expiry in MongoDB) used strictly to prevent brute-force login, OTP guessing, and spam bursts.</li>
              <li><strong>Consent & audit timestamps:</strong> Version numbers and timestamps confirming Privacy Policy, Terms acceptance, and 18+ age eligibility.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-lg text-slate-900">2. Why We Collect It</h2>
            <p>
              We use your data strictly to verify your identity, route civic issues to the right municipal department, track statutory SLA deadlines, send service updates, and keep spam or abusive content out of public civic queues. We do not sell personal data or run third-party ad trackers.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-lg text-slate-900">3. Who Can See Your Data</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li><strong>You (the reporter):</strong> Your own profile, consent history, full reports, and your uploaded photos.</li>
              <li><strong>Municipal staff of the assigned city:</strong> Report description, location, uploaded photo (unless hidden by moderation), and your display name only — never your email address or phone number.</li>
              <li><strong>City administrators of that city:</strong> Report details, photos (with optional face blur when configured), display name, and masked email address (for example <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">s***@gmail.com</code>).</li>
              <li><strong>Platform operator (Super Admin):</strong> Platform-wide aggregate metrics and masked audit logs.</li>
              <li><strong>General public & other citizens:</strong> Public transparency dashboards and nearby/public feeds never show personal identity, contact details, or citizen photos.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-lg text-slate-900">4. Data Retention & Hosting Region (Proposed)</h2>
            <p>
              <strong>Proposed retention policy (subject to formal confirmation):</strong> Active accounts and resolved civic report records are kept while municipal records remain active; proposed photo purges for closed tickets (12 months), unverified accounts (7 days), and closed grievances (3 years) will be finalised in formal operational policy. Rate-limit and OTP counters expire automatically.
            </p>
            <p>
              <strong>Hosting region:</strong> <span className="font-mono text-xs bg-slate-100 px-2 py-0.5 rounded">{meta?.hostingRegion || 'to be confirmed'}</span>
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-lg text-slate-900">5. Your Rights Under India&apos;s DPDP Act, 2023</h2>
            <p>You have the right to access and export your data, correct inaccurate details, request erasure/anonymisation of your account, withdraw consent by deleting your account, and escalate privacy concerns:</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li><strong>Access & Download / Export:</strong> Use <Link to="/citizen/data" className="font-semibold text-[#E65100] underline">My Data & Account</Link> (up to 3 exports per day in JSON format).</li>
              <li><strong>Correction / Rectification:</strong> Update your name, phone number, home address, or OTP-verified email on <Link to="/citizen/data" className="font-semibold text-[#E65100] underline">My Data & Account</Link>.</li>
              <li><strong>Erasure & Withdraw Consent:</strong> Permanently anonymise your citizen account on <Link to="/citizen/data" className="font-semibold text-[#E65100] underline">My Data & Account</Link> (civic tickets stay open and routed under &ldquo;Deleted user&rdquo; while personal identifiers and photos are removed).</li>
              <li><strong>Grievance Redressal:</strong> Contact our designated officer via the <Link to="/grievance" className="font-semibold text-[#E65100] underline">Grievance Officer page</Link>.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-lg text-slate-900">6. Adults Only (18+) & Non-Essential Cookies</h2>
            <p>
              Registration on Nivaran is restricted to adults aged 18 or older because verifiable parental consent workflows are not implemented. Nivaran sets no advertising cookies or third-party analytics trackers; browser local storage holds only your authentication session token and UI theme preference.
            </p>
          </section>
        </div>
      )}
    </LegalPageShell>
  )
}
