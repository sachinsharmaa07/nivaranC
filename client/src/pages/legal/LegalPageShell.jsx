import { Link } from 'react-router-dom'
import { ArrowLeft, AlertTriangle, Shield } from 'lucide-react'

/**
 * Shared public layout for /privacy, /terms, and /grievance.
 * Explicitly displays the legal-draft banner and works cleanly at 360px width.
 */
export default function LegalPageShell({
  title,
  subtitle,
  meta,
  children,
}) {
  const isDraft = !meta || meta.policyStatus !== 'published'

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-slate-800 flex flex-col">
      <div className="h-[3px] flex">
        <div className="flex-1 bg-[#E65100]" />
        <div className="flex-1 bg-white" />
        <div className="flex-1 bg-[#00875A]" />
      </div>

      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-4">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#E65100] text-white font-display font-black flex items-center justify-center text-base">
              ਨ
            </div>
            <div>
              <span className="font-display font-bold text-slate-900 text-base block leading-none">
                Nivaran<span className="text-[#E65100]">.</span>
              </span>
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                Public Policy & Governance
              </span>
            </div>
          </Link>

          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
            <Link to="/privacy" className="text-slate-600 hover:text-[#E65100]">Privacy</Link>
            <Link to="/terms" className="text-slate-600 hover:text-[#E65100]">Terms</Link>
            <Link to="/grievance" className="text-slate-600 hover:text-[#E65100]">Grievance</Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
            >
              <ArrowLeft size={13} /> Home
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 sm:px-6 py-8">
        <div className="max-w-4xl mx-auto space-y-6">
          {isDraft && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3 text-amber-900">
              <AlertTriangle size={18} className="text-amber-700 flex-shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed">
                <p className="font-bold uppercase tracking-wider text-amber-950">
                  Draft for Legal Review (Status: {meta?.policyStatus || 'draft'})
                </p>
                <p className="mt-0.5">
                  This document is a plain-language draft prepared for review by a qualified legal practitioner before production rollout. It does not constitute formal legal advice.
                </p>
              </div>
            </div>
          )}

          {meta?.deploymentMode === 'demo' && (
            <div className="rounded-2xl bg-sky-50 border border-sky-200 p-4 flex items-start gap-3 text-sky-900">
              <Shield size={18} className="text-sky-700 flex-shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed">
                <p className="font-bold uppercase tracking-wider">Demonstration Mode Active</p>
                <p className="mt-0.5">
                  This Nivaran instance is currently running in <strong>demo mode</strong>. Do not submit sensitive real-world personal documents unless operating an official municipal deployment.
                </p>
              </div>
            </div>
          )}

          <div className="rounded-3xl bg-white border border-slate-200 shadow-sm p-5 sm:p-8 space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <h1 className="font-display font-black text-2xl sm:text-3xl text-slate-900">
                {title}
              </h1>
              {subtitle && (
                <p className="text-sm text-slate-500 mt-1">{subtitle}</p>
              )}
              {meta && (
                <p className="text-[11px] font-mono text-slate-400 mt-2">
                  Privacy v{meta.privacyVersion} · Terms v{meta.termsVersion} · Hosting Region: {meta.hostingRegion}
                </p>
              )}
            </div>

            {children}
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 py-6 text-xs text-slate-500">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <span>© {new Date().getFullYear()} Nivaran Civic Redressal</span>
          <div className="flex flex-wrap gap-4 font-semibold">
            <Link to="/privacy" className="hover:text-slate-900">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-slate-900">Terms of Use</Link>
            <Link to="/grievance" className="hover:text-slate-900">Grievance Officer</Link>
            <Link to="/transparency" className="hover:text-slate-900">Public Ledger</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
