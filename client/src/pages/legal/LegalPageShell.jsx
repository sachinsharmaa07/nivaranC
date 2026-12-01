import { Link, useLocation } from 'react-router-dom'
import { AlertTriangle, Shield, Scale, FileText } from 'lucide-react'
import PublicNavbar from '../../components/PublicNavbar'

/**
 * Shared public layout for /privacy and /terms.
 * Uses PublicNavbar and matches the light editorial #FAF8F5 theme of About & ContactUs.
 */
export default function LegalPageShell({
  title,
  subtitle,
  meta,
  children,
}) {
  const location = useLocation()
  const isDraft = !meta || meta.policyStatus !== 'published'

  const LEGAL_TABS = [
    { path: '/privacy', label: 'Privacy Policy', icon: Shield },
    { path: '/terms', label: 'Terms of Use', icon: FileText },
  ]

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-slate-800 flex flex-col relative overflow-x-hidden">
      {/* Subtle ambient background accents matching About / ContactUs */}
      <div
        className="pointer-events-none absolute top-16 right-0 w-96 h-96 rounded-full opacity-25 blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(230,81,0,0.16) 0%, transparent 70%)' }}
      />
      <div
        className="pointer-events-none absolute top-40 left-0 w-80 h-80 rounded-full opacity-20 blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(0,135,90,0.14) 0%, transparent 70%)' }}
      />

      <PublicNavbar />

      {/* ── Editorial Header matching About / ContactUs ── */}
      <section className="relative z-10 pt-28 pb-8 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-50 border border-orange-200/80 text-[11px] font-mono uppercase tracking-wider text-[#E65100] font-bold">
            <Scale size={12} />
            <span>Public Policy &amp; Governance</span>
          </div>

          <h1 className="font-display font-black text-3xl sm:text-4xl tracking-tight text-[#0B2545]">
            {title}
          </h1>

          {subtitle && (
            <p className="text-sm sm:text-base text-slate-600 max-w-2xl leading-relaxed">
              {subtitle}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {/* Quick Legal Navigation Tabs */}
            <div className="flex flex-wrap gap-2">
              {LEGAL_TABS.map(({ path, label, icon: Icon }) => {
                const active = location.pathname === path
                return (
                  <Link
                    key={path}
                    to={path}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${active
                        ? 'bg-[#0B2545] text-white shadow-sm'
                        : 'bg-white text-slate-600 hover:text-[#0B2545] border border-slate-200'
                      }`}
                  >
                    <Icon size={13} />
                    <span>{label}</span>
                  </Link>
                )
              })}
            </div>

            {meta && (
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500">
                <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200">
                  Privacy v{meta.privacyVersion}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200">
                  Terms v{meta.termsVersion}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200">
                  Region: {meta.hostingRegion}
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      <main className="flex-1 px-4 sm:px-6 pb-12 relative z-10">
        <div className="max-w-4xl mx-auto space-y-5">


          <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm p-6 sm:p-10 space-y-6">
            {children}
          </div>
        </div>
      </main>

      <footer className="border-t border-white/10 bg-[#08172E] px-4 sm:px-6 py-10 text-slate-300 relative z-10">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#E65100] to-[#FF7A00] text-white font-display font-black flex items-center justify-center text-base shadow-md">
              N
            </div>
            <div>
              <p className="font-display font-bold text-white text-sm leading-tight">Nivaran<span className="text-[#E65100]">.</span></p>
              <p className="text-[11px] text-slate-400">National Civic Issue Reporting &amp; Resolution Platform · Municipal SLA & Accountability Framework</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-xs font-semibold">
            <Link to="/about" className="transition hover:text-white">About</Link>
            <Link to="/contact" className="transition hover:text-white">Contact Us</Link>
            <Link to="/transparency" className="transition hover:text-white">Public Ledger</Link>
            <Link to="/privacy" className="transition hover:text-white">Privacy Policy</Link>
            <Link to="/terms" className="transition hover:text-white">Terms</Link>
          </div>

          <p className="text-xs text-slate-500 font-mono">
            Municipal SLA & Accountability Framework · © {new Date().getFullYear()} Nivaran
          </p>
        </div>
      </footer>
    </div>
  )
}
