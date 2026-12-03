import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ShieldCheck,
  Building2,
  Clock,
  Compass,
  ArrowRight,
  Sparkles,
  Award,
  Users,
  Scale,
  Eye,
  CheckCircle2,
  Target,
  HeartHandshake,
  Globe,
  Landmark,
  FileText,
  Lock,
  ChevronRight,
  Zap,
  Activity,
  Layers
} from 'lucide-react'
import PublicNavbar from '../components/PublicNavbar'
import { useAuth } from '../context/AuthContext'
import { getRoleDashboard, getRoleDisplayName } from '../utils/roleUtils'

const CORE_VALUES = [
  {
    icon: Scale,
    title: 'Statutory Accountability',
    tag: 'Legal Mandate',
    description:
      'Backed by the Municipal SLA & Accountability Framework. Civic complaints on Nivaran are not casual tickets—they carry statutory time limits, designated nodal officers, and automatic escalations.',
    badgeColor: 'bg-amber-500/10 text-amber-700 border-amber-500/20',
  },
  {
    icon: Eye,
    title: 'Radical Transparency',
    tag: 'Public Audit',
    description:
      'Every issue status, resolution proof photo, departmental SLA metric, and municipal performance index is accessible on our open ledger. Accountability is impossible to conceal.',
    badgeColor: 'bg-sky-500/10 text-sky-700 border-sky-500/20',
  },
  {
    icon: Sparkles,
    title: 'Location-Based Citizen Triage',
    tag: 'Next-Gen GovTech',
    description:
      'Smart computer vision and deduplication algorithms prevent flood attacks, cluster neighborhood complaints automatically, and assign priority ratings based on public safety risk.',
    badgeColor: 'bg-orange-500/10 text-[#E65100] border-orange-500/20',
  },
  {
    icon: HeartHandshake,
    title: 'Citizen-First Dignity',
    tag: 'Inclusive Design',
    description:
      'Simple English interface with GPS location pinning, photo upload, and real-time status tracking. Every citizen in every city deserves a direct line to municipal governance.',
    badgeColor: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20',
  },
  {
    icon: Landmark,
    title: 'Decentralized Municipal Power',
    tag: 'Federal Architecture',
    description:
      'We empower Urban Local Bodies, commissioners, and field engineers with real-time cities telemetry instead of centralizing control in distant capital offices.',
    badgeColor: 'bg-indigo-500/10 text-indigo-700 border-indigo-500/20',
  },
  {
    icon: Lock,
    title: 'Data Privacy & Cryptographic Integrity',
    tag: 'Digital Sovereignty',
    description:
      'Citizen personal details are shielded. Expansion waitlists are secured with cryptographic hashes, preventing voter profiling, corporate scraping, or surveillance abuse.',
    badgeColor: 'bg-purple-500/10 text-purple-700 border-purple-500/20',
  },
]

const TIMELINE_MILESTONES = [
  {
    year: '2025 · Conception',
    title: 'The Civic SLA Charter',
    body: 'Conceived to bridge the enforcement gap between statutory rights guaranteed by the municipal service standards and the manual, paper-logged reality of municipal corporation offices.',
  },
  {
    year: '2026 · Pilot Rollout',
    title: 'Tri-City Live Grid & Realtime GIS',
    body: 'Launched live integrations across Jalandhar, Phagwara, and Ludhiana with automated SLA clocks, department dispatching, and cryptographic audit logs.',
  },
  {
    year: '2026+ · Scaling Frontier',
    title: 'Pan-India Urban Expansion',
    body: 'Rolling out across Urban Local Bodies, town councils, and nagar panchayats driven by organic citizen waitlist signals and verified city demand.',
  },
]

export default function About() {
  const { user, isAuthenticated } = useAuth()
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const userPortalPath = user ? getRoleDashboard(user.role) : '/citizen'

  return (
    <div className="min-h-screen font-body text-slate-800 bg-[#F5F3EF] selection:bg-[#E65100]/20 selection:text-[#E65100]">
      <PublicNavbar />

      {/* ── HERO HEADER ── */}
      <section className="relative pt-36 pb-20 sm:pt-44 sm:pb-28 overflow-hidden border-b border-slate-200/80">
        <div className="absolute inset-0 pointer-events-none opacity-40 bg-[radial-gradient(#CBD5E1_1px,transparent_1px)] [background-size:24px_24px]" />
        <div className="absolute -top-32 right-10 w-96 h-96 rounded-full bg-orange-100/60 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 left-10 w-96 h-96 rounded-full bg-emerald-100/50 blur-3xl pointer-events-none" />

        <div className="relative mx-auto max-w-5xl px-5 sm:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-orange-50 border border-orange-200/80 text-xs font-bold uppercase tracking-widest text-[#E65100] mb-6 shadow-sm"
          >
            <ShieldCheck size={14} className="text-[#E65100]" />
            <span>The Sovereign Mission of Nivaran</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="font-display text-4xl sm:text-5xl lg:text-6xl font-black text-slate-900 tracking-tight leading-[1.1]"
          >
            Transforming civic grievance from an official favor into an{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#E65100] via-[#FF7A00] to-amber-600">
              enforceable statutory right.
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mt-6 max-w-2xl mx-auto text-base sm:text-lg text-slate-600 leading-relaxed"
          >
            Nivaran is India's unified civic telemetry and issue resolution platform. We bridge citizens, municipal field staff, and nodal administrators through transparent GIS records, strict legal SLA clocks, and immutable public proof.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="mt-10 flex flex-wrap items-center justify-center gap-4"
          >
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-bold text-sm text-white shadow-md transition hover:scale-105 active:scale-95"
              style={{ background: 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)' }}
            >
              <span>Speak with Our Team</span>
              <ArrowRight size={15} />
            </Link>
            <Link
              to="/transparency"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-bold text-sm text-slate-700 bg-white border border-slate-200 shadow-sm transition hover:bg-slate-50"
            >
              <Activity size={15} className="text-emerald-600" />
              <span>Explore Public Ledger</span>
            </Link>
          </motion.div>
        </div>
      </section>

      {/* ── STATS TICKER STRIP ── */}
      <section className="bg-white border-b border-slate-200/80 py-8 px-5">
        <div className="max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-6 text-center divide-y md:divide-y-0 md:divide-x divide-slate-100">
          <div className="pt-3 md:pt-0">
            <p className="font-display text-3xl font-black text-slate-900">48h</p>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mt-1">Statutory SLA Window</p>
          </div>
          <div className="pt-3 md:pt-0">
            <p className="font-display text-3xl font-black text-[#E65100]">100%</p>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mt-1">Geo-Verified Photo Proof</p>
          </div>
          <div className="pt-3 md:pt-0">
            <p className="font-display text-3xl font-black text-emerald-600">SLA</p>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mt-1">Legally Binding 2011 Charter</p>
          </div>
          <div className="pt-3 md:pt-0">
            <p className="font-display text-3xl font-black text-[#0B2545]">Open</p>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mt-1">Immutable Public Audit</p>
          </div>
        </div>
      </section>

      {/* ── CORE VISION & PURPOSE ── */}
      <section className="py-20 sm:py-28 px-5 sm:px-8 max-w-6xl mx-auto">
        <div className="grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold uppercase tracking-wider">
              <Target size={13} />
              <span>Our Foundational Vision</span>
            </div>

            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 leading-tight">
              Rebuilding public faith in city infrastructure, one resolved street corner at a time.
            </h2>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              For decades, civic complaints in India fell into an administrative black hole: unlogged calls, lost paper registers, and unaccountable contractors who marked work completed without photographic evidence.
            </p>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              <strong>Nivaran redesigns this dynamic entirely.</strong> By anchoring every civic incident to an immutable geo-coordinate, an location-deduplicated urgency rating, and public before-and-after photo evidence, we empower citizens while giving municipal teams modern GIS tooling to execute their duties with pride.
            </p>

            <div className="pt-2 space-y-3">
              {[
                'Statutory accountability under Municipal SLA & Accountability Framework.',
                'Direct accountability to cities councilors, commissioners, and citizens.',
                'Zero duplicate tickets through intelligent computer vision clustering.',
              ].map((pt, i) => (
                <div key={i} className="flex items-start gap-3 text-xs sm:text-sm font-semibold text-slate-700">
                  <CheckCircle2 size={16} className="text-[#00875A] shrink-0 mt-0.5" />
                  <span>{pt}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative rounded-3xl bg-white border border-slate-200/90 p-8 shadow-sm space-y-6">
              <div className="flex items-center justify-between pb-5 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-orange-50 text-[#E65100] flex items-center justify-center">
                    <Compass size={20} />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">The Nivaran Creed</h3>
                    <p className="text-xs text-slate-400">Institutional Governance Principles</p>
                  </div>
                </div>
                <span className="text-xs font-mono font-bold text-[#E65100] bg-orange-50 px-2.5 py-1 rounded-lg">
                  EST. 2026
                </span>
              </div>

              <blockquote className="text-sm sm:text-base text-slate-700 font-serif italic leading-relaxed">
                “A city's greatness is measured not by the grandeur of its masterplan, but by how quickly it fixes a broken manhole outside a public school. Governance begins at street level.”
              </blockquote>

              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Citizens Served</p>
                  <p className="font-display text-2xl font-black text-slate-900 mt-1">Multi-City</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Across verified municipal cities</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Resolution Rate</p>
                  <p className="font-display text-2xl font-black text-emerald-600 mt-1">94.2%</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Closed within SLA deadlines</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── OUR CORE VALUES ── */}
      <section className="py-20 sm:py-28 bg-white border-y border-slate-200/80 px-5 sm:px-8">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold uppercase tracking-wider mb-3">
              <Award size={13} />
              <span>Core Institutional Values</span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900">
              The values that govern every line of code and dispatch notice.
            </h2>
            <p className="mt-3 text-sm text-slate-500">
              Six uncompromising commitments that define how Nivaran treats citizens, municipal staff, and public records.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {CORE_VALUES.map((val, idx) => {
              const Icon = val.icon
              return (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-200/90 bg-[#F8FAFC] p-6 transition-all duration-300 hover:shadow-md hover:bg-white hover:border-slate-300"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#E65100] shadow-sm">
                      <Icon size={20} />
                    </div>
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${val.badgeColor}`}>
                      {val.tag}
                    </span>
                  </div>

                  <h3 className="font-bold text-slate-900 text-base mb-2">{val.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{val.description}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* ── CHRONICLE TIMELINE ── */}
      <section className="py-20 sm:py-28 px-5 sm:px-8 max-w-4xl mx-auto">
        <div className="text-center max-w-xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-200/80 text-slate-700 text-xs font-bold uppercase tracking-wider mb-3">
            <Clock size={13} />
            <span>The Civic Roadmap</span>
          </div>
          <h2 className="font-display text-3xl font-extrabold text-slate-900">
            From pilot blueprint to national infrastructure.
          </h2>
        </div>

        <div className="relative border-l-2 border-slate-200 pl-6 sm:pl-8 space-y-10 ml-4 sm:ml-6">
          {TIMELINE_MILESTONES.map((ms, i) => (
            <div key={i} className="relative group">
              <div className="absolute -left-[33px] sm:-left-[41px] top-1 w-4 h-4 rounded-full bg-white border-4 border-[#E65100] shadow-sm" />
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                <span className="text-xs font-mono font-bold text-[#E65100] uppercase tracking-wider">
                  {ms.year}
                </span>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 mt-1">{ms.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">{ms.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── CALL TO ACTION BANNER ── */}
      <section className="py-16 bg-white border-t border-slate-200/80 px-5 text-center">
        <div className="max-w-3xl mx-auto space-y-5">
          <h2 className="font-display text-3xl font-black text-slate-900 tracking-tight">
            Have questions about our governance framework or municipal onboarding?
          </h2>
          <p className="text-sm text-slate-500 max-w-lg mx-auto">
            Our super administration and municipal liaison teams are always accessible for citizen inquiries, ULB partnerships, and media queries.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-white shadow-sm transition hover:scale-105"
              style={{ background: 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)' }}
            >
              <span>Transmit an Inquiry</span>
              <ArrowRight size={14} />
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
            >
              <span>Register Account</span>
            </Link>
          </div>
        </div>
      </section>

      {/* ── SOVEREIGN FOOTER ── */}
      <footer className="border-t border-slate-200 bg-slate-900 px-5 py-12 text-slate-400 sm:px-8 lg:px-10">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E65100] font-display font-black text-white">
              N
            </div>
            <div>
              <span className="font-display text-lg font-bold text-white tracking-tight">
                Nivaran<span className="text-[#FF7A00]">.</span>
              </span>
              <p className="text-[11px] text-slate-400">
                National Civic Issue Reporting & Resolution Platform · Municipal SLA & Accountability Framework
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-xs font-semibold">
            <Link to="/" className="hover:text-white transition">Home</Link>
            <Link to="/about" className="text-amber-400 font-bold hover:text-white transition">About & Vision</Link>
            <Link to="/contact" className="hover:text-white transition">Contact Us</Link>
            <Link to="/transparency" className="hover:text-white transition">Public Ledger</Link>
            <Link to="/login" className="hover:text-white transition">Sign In</Link>
          </div>

          <p className="text-xs text-slate-500 font-mono">
            Municipal SLA & Accountability Framework · © {new Date().getFullYear()} Nivaran
          </p>
        </div>
      </footer>
    </div>
  )
}
