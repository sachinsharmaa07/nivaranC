import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ShieldCheck, MapPin, Clock, Zap, Sun, Moon,
  PhoneCall, Activity, CheckCircle2, Radio
} from 'lucide-react'

/* ─── Feature cards shown on the left hero panel ─── */
const HERO_FEATURES = [
  {
    icon: Zap,
    color: '#E65100',
    label: 'Zero Delay Routing',
    desc: 'Auto-routed to ward engineers & field teams in <60 seconds.',
  },
  {
    icon: MapPin,
    color: '#0277BD',
    label: 'GPS Photo Audit',
    desc: 'EXIF geo-tagged before/after photos prevent ghost closures.',
  },
  {
    icon: Clock,
    color: '#00875A',
    label: 'RTS SLA Enforced',
    desc: 'Legally binding 48–72h escalation to Zonal Commissioner.',
  },
]

/* ─── Static live stats strip ─── */
const LIVE_STATS = [
  { label: 'Live Redressals', value: '1,842', sub: 'Punjab wards', delta: '↓ 8.4%', deltaColor: '#00875A' },
  { label: 'Avg Resolution', value: '4.2h', sub: 'Roads & Sanitation', delta: 'RTS Sec-7', deltaColor: '#E65100' },
  { label: 'Verified Rate', value: '96.8%', sub: 'Photo validated', delta: 'Geo-Tagged', deltaColor: '#00875A' },
  { label: 'Field Squads', value: '42', sub: 'Roads, Light, Water', delta: 'Active', deltaColor: '#E65100' },
]

export default function AuthLayout({
  children,
  badgeText = 'PUNJAB RIGHT TO SERVICE ACT • CITIZEN PORTAL',
  badgeSub = 'RTS SEC-7',
  step = null,
  steps = null,
  showTicker = true,
  customHero = null,
}) {
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('nivaran_auth_theme') || 'dark'
  })

  useEffect(() => {
    localStorage.setItem('nivaran_auth_theme', theme)
  }, [theme])

  const toggleTheme = () => setTheme(prev => prev === 'dark' ? 'light' : 'dark')
  const isDark = theme === 'dark'

  /* shared glass style helpers */
  const glassCard = isDark
    ? {
        background: 'rgba(255,255,255,0.045)',
        backdropFilter: 'blur(28px) saturate(180%)',
        WebkitBackdropFilter: 'blur(28px) saturate(180%)',
        border: '1px solid rgba(255,255,255,0.1)',
        boxShadow: '0 20px 60px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.12)',
      }
    : {
        background: 'rgba(255,255,255,0.88)',
        backdropFilter: 'blur(28px) saturate(160%)',
        WebkitBackdropFilter: 'blur(28px) saturate(160%)',
        border: '1px solid rgba(255,255,255,0.95)',
        boxShadow: '0 20px 60px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,1)',
      }

  const bgStyle = isDark
    ? {
        background: 'linear-gradient(145deg, #060D1F 0%, #080f1e 50%, #0a1428 100%)',
        backgroundImage: `
          radial-gradient(ellipse 70% 60% at 20% -10%, rgba(230,81,0,0.14) 0%, transparent 60%),
          radial-gradient(ellipse 60% 50% at 80% 110%, rgba(0,135,90,0.08) 0%, transparent 60%),
          radial-gradient(circle at 1px 1px, rgba(255,255,255,0.028) 1px, transparent 0)
        `,
        backgroundSize: 'auto, auto, 28px 28px',
      }
    : {
        background: '#F7F5F1',
        backgroundImage: `
          radial-gradient(ellipse 60% 50% at 20% -10%, rgba(230,81,0,0.07) 0%, transparent 55%),
          radial-gradient(ellipse 50% 50% at 85% 110%, rgba(11,37,69,0.05) 0%, transparent 55%),
          radial-gradient(circle at 1px 1px, rgba(11,37,69,0.04) 1px, transparent 0)
        `,
        backgroundSize: 'auto, auto, 26px 26px',
      }

  return (
    <div
      className="relative min-h-screen flex flex-col font-body transition-colors duration-300"
      style={bgStyle}
    >
      {/* ── Ambient aurora orbs (dark only) ──────────────── */}
      {isDark && (
        <>
          <div className="pointer-events-none fixed -top-32 left-[8%] h-[560px] w-[560px] rounded-full blur-[130px]"
            style={{ background: 'radial-gradient(circle, rgba(230,81,0,0.14) 0%, transparent 70%)' }} />
          <div className="pointer-events-none fixed top-[30%] right-[2%] h-[500px] w-[500px] rounded-full blur-[150px]"
            style={{ background: 'radial-gradient(circle, rgba(0,135,90,0.1) 0%, transparent 70%)' }} />
          <div className="pointer-events-none fixed bottom-0 left-[40%] h-[400px] w-[400px] rounded-full blur-[120px]"
            style={{ background: 'radial-gradient(circle, rgba(11,37,69,0.3) 0%, transparent 70%)' }} />
        </>
      )}

      {/* ── Sticky glass navbar ──────────────────────────── */}
      <header
        className="sticky top-0 z-40 transition-all duration-300"
        style={{
          background: isDark ? 'rgba(6,13,31,0.75)' : 'rgba(255,255,255,0.84)',
          backdropFilter: 'blur(24px) saturate(160%)',
          WebkitBackdropFilter: 'blur(24px) saturate(160%)',
          borderBottom: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.07)',
          boxShadow: isDark
            ? '0 8px 32px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.08)'
            : '0 4px 24px rgba(0,0,0,0.06), inset 0 1px 0 rgba(255,255,255,1)',
        }}
      >
        {/* Tricolor micro-ribbon */}
        <div className="flex h-[3px]">
          <div className="flex-1 bg-[#E65100]" />
          <div className="flex-1" style={{ background: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.6)' }} />
          <div className="flex-1 bg-[#00875A]" />
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[60px] flex items-center justify-between gap-4">
          {/* Brand */}
          <Link to="/" className="flex items-center gap-3 group flex-shrink-0">
            <div className="relative w-10 h-10 rounded-2xl flex items-center justify-center text-white font-bold shadow-lg group-hover:scale-105 transition-transform"
              style={{ background: 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)', boxShadow: '0 6px 20px rgba(230,81,0,0.4)' }}>
              <span style={{ fontFamily: 'serif', fontSize: '17px' }}>ਨ</span>
              {/* Live dot */}
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-400" />
              </span>
            </div>
            <div className="leading-none">
              <div className="flex items-center gap-2">
                <span className={`font-display font-bold text-[17px] tracking-tight ${isDark ? 'text-white' : 'text-[#0B2545]'}`}>
                  Nivaran
                </span>
                <span className={`px-2 py-0.5 text-[9px] font-bold rounded-full font-mono uppercase tracking-wider ${
                  isDark ? 'bg-[#E65100]/15 text-[#FF7A00] border border-[#E65100]/30' : 'bg-orange-50 text-orange-700 border border-orange-200'
                }`}>ਨਿਵਾਰਣ</span>
              </div>
              <p className={`text-[11px] leading-none mt-0.5 ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
                Punjab Public Redressal Infrastructure
              </p>
            </div>
          </Link>

          {/* Centre indicator */}
          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full"
            style={{ background: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(11,37,69,0.05)', border: `1px solid ${isDark ? 'rgba(255,255,255,0.1)' : 'rgba(11,37,69,0.1)'}` }}>
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            <span className={`text-[10px] font-bold uppercase tracking-widest ${isDark ? 'text-slate-300' : 'text-[#0B2545]'}`}>
              Punjab Municipal Grid
            </span>
            <span className={`text-[9px] font-mono px-2 py-0.5 rounded-full ${isDark ? 'bg-white/10 text-slate-300' : 'bg-black/06 text-gray-600'}`}>
              80 Wards Active
            </span>
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-2 flex-shrink-0">
            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all hover:scale-105 ${
                isDark
                  ? 'bg-white/[0.06] border-white/12 text-slate-200 hover:border-white/25'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 shadow-sm'
              }`}
            >
              {isDark
                ? <><Moon className="h-3.5 w-3.5 text-amber-300" /><span>Dark</span></>
                : <><Sun className="h-3.5 w-3.5 text-amber-500" /><span>Light</span></>
              }
            </button>

            {/* Quick nav links */}
            <nav className="hidden lg:flex items-center gap-4 text-[11px] font-semibold">
              {[
                { to: '/', label: 'Home' },
                { to: '/transparency', label: 'Transparency' },
              ].map(({ to, label }) => (
                <Link key={to} to={to}
                  className={`transition hover:text-[#E65100] ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
                  {label}
                </Link>
              ))}
            </nav>

            {/* CTA */}
            <Link
              to="/register"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white transition-all hover:scale-105 active:scale-95"
              style={{ background: 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)', boxShadow: '0 4px 14px rgba(230,81,0,0.35)' }}
            >
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              <span>Report Issue</span>
            </Link>
          </div>
        </div>
      </header>

      {/* ── Main layout ──────────────────────────────────── */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 relative z-10">

        {/* Step progress tracker */}
        {steps && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8 max-w-3xl mx-auto"
          >
            {/* Step line */}
            <div className="flex items-center gap-0">
              {steps.map((st, idx) => {
                const num = idx + 1
                const isActive = step?.current === num
                const isPassed = step?.current > num
                const isLast = idx === steps.length - 1
                return (
                  <div key={st.title} className={`flex items-center ${isLast ? '' : 'flex-1'}`}>
                    {/* Node */}
                    <div className="flex flex-col items-center gap-1.5">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-black transition-all duration-300"
                        style={{
                          background: isPassed ? '#00875A' : isActive ? '#E65100' : isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)',
                          color: isPassed || isActive ? 'white' : isDark ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.3)',
                          boxShadow: isActive ? '0 4px 14px rgba(230,81,0,0.4)' : isPassed ? '0 4px 14px rgba(0,135,90,0.3)' : 'none',
                        }}
                      >
                        {isPassed ? <CheckCircle2 size={16} /> : `0${num}`}
                      </div>
                      <p className={`text-[9px] font-bold uppercase tracking-wider text-center ${
                        isActive ? 'text-[#E65100]' : isPassed ? 'text-[#00875A]' : isDark ? 'text-slate-500' : 'text-gray-400'
                      }`}>{st.title}</p>
                    </div>
                    {/* Connector */}
                    {!isLast && (
                      <div className="flex-1 h-[2px] mx-2 mt-[-18px]" style={{
                        background: isPassed ? '#00875A' : isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'
                      }} />
                    )}
                  </div>
                )
              })}
            </div>
          </motion.div>
        )}

        {/* Two-column grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">

          {/* ── Left hero panel ─────────────────────── */}
          <div className="lg:col-span-6 xl:col-span-7 space-y-7">
            {customHero || (
              <>
                {/* Badge */}
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                  className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full text-xs font-semibold"
                  style={{
                    background: isDark ? 'rgba(230,81,0,0.14)' : 'rgba(230,81,0,0.08)',
                    border: isDark ? '1px solid rgba(230,81,0,0.3)' : '1px solid rgba(230,81,0,0.2)',
                    backdropFilter: 'blur(12px)',
                  }}
                >
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                  </span>
                  <span style={{ color: isDark ? '#FF7A00' : '#c65100' }}>{badgeText}</span>
                  <span className="px-2 py-0.5 text-[9px] rounded-full font-mono font-bold text-white" style={{ background: '#E65100' }}>
                    {badgeSub}
                  </span>
                </motion.div>

                {/* Headline */}
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ type: 'spring', stiffness: 240, damping: 24, delay: 0.07 }}
                  className="space-y-3"
                >
                  <div className={`flex items-center gap-3 text-[10px] font-bold uppercase tracking-[.22em] ${isDark ? 'text-slate-500' : 'text-gray-400'}`}>
                    <span>NIVARAN / SOVEREIGN CIVIC PORTAL</span>
                    <span className="h-px w-8" style={{ background: isDark ? 'rgba(230,81,0,0.4)' : 'rgba(230,81,0,0.3)' }} />
                    <span>2026</span>
                  </div>

                  <h1
                    className="font-display font-extrabold tracking-tight leading-[1.04]"
                    style={{
                      fontSize: 'clamp(2.2rem, 5vw, 3.6rem)',
                      color: isDark ? '#fff' : '#0B2545',
                    }}
                  >
                    Your voice connects
                    <br />
                    <span style={{
                      background: 'linear-gradient(90deg, #E65100, #FF7A00, #FFAB40)',
                      WebkitBackgroundClip: 'text',
                      WebkitTextFillColor: 'transparent',
                      backgroundClip: 'text',
                    }}>
                      directly to resolution.
                    </span>
                  </h1>

                  <p className="text-sm font-bold" style={{ color: '#E65100' }}>
                    ਤੁਹਾਡੀ ਆਵਾਜ਼, ਸਿੱਧਾ ਨਿਵਾਰਣ • त्वरित नागरिक समाधान
                  </p>

                  <p className={`text-sm leading-relaxed max-w-lg ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
                    A single-window command gateway for residents and municipal officers. Report ground issues, track field teams,
                    enforce statutory SLA timelines, and audit every resolved repair.
                  </p>
                </motion.div>

                {/* Feature cards — glass */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.18 }}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-3"
                >
                  {HERO_FEATURES.map(({ icon: Icon, color, label, desc }, i) => (
                    <div
                      key={label}
                      className="p-4 rounded-2xl"
                      style={{
                        ...(isDark ? {
                          background: 'rgba(255,255,255,0.038)',
                          border: '1px solid rgba(255,255,255,0.09)',
                          backdropFilter: 'blur(20px)',
                        } : {
                          background: 'rgba(255,255,255,0.88)',
                          border: '1px solid rgba(255,255,255,0.95)',
                          boxShadow: '0 4px 16px rgba(0,0,0,0.055)',
                          backdropFilter: 'blur(20px)',
                        }),
                      }}
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-7 h-7 rounded-lg flex items-center justify-center"
                          style={{ background: `${color}18`, border: `1px solid ${color}30` }}>
                          <Icon size={13} style={{ color }} />
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-widest" style={{ color }}>{label}</span>
                      </div>
                      <p className={`text-[11px] leading-relaxed ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>{desc}</p>
                    </div>
                  ))}
                </motion.div>

                {/* Helpline strip */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.24 }}
                  className="p-4 rounded-2xl flex items-center justify-between"
                  style={{
                    background: isDark ? 'rgba(230,81,0,0.1)' : 'rgba(230,81,0,0.07)',
                    border: `1px solid ${isDark ? 'rgba(230,81,0,0.25)' : 'rgba(230,81,0,0.18)'}`,
                    backdropFilter: 'blur(16px)',
                  }}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center"
                      style={{ background: 'rgba(230,81,0,0.2)', border: '1px solid rgba(230,81,0,0.3)' }}>
                      <PhoneCall size={15} style={{ color: '#E65100' }} />
                    </div>
                    <div>
                      <p className={`text-xs font-bold ${isDark ? 'text-white' : 'text-[#0B2545]'}`}>
                        Toll-Free Punjab Civic Redressal Helpline
                      </p>
                      <p className={`text-[10px] mt-0.5 ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
                        Dial 1800-180-2121 (24×7 Nodal Center)
                      </p>
                    </div>
                  </div>
                  <span className="text-[9px] font-bold font-mono px-2.5 py-1 rounded-full"
                    style={{ background: 'rgba(230,81,0,0.2)', color: isDark ? '#FF7A00' : '#c65100', border: '1px solid rgba(230,81,0,0.3)' }}>
                    TOLL-FREE
                  </span>
                </motion.div>
              </>
            )}
          </div>

          {/* ── Right glass form card ─────────────────── */}
          <div className="lg:col-span-6 xl:col-span-5">
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 240, damping: 26, delay: 0.05 }}
              className="rounded-3xl overflow-hidden relative"
              style={glassCard}
            >
              {/* Inner specular highlight */}
              <div className="absolute inset-x-0 top-0 h-px"
                style={{ background: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,1)' }} />

              {/* Card header bar */}
              <div className="flex items-center justify-between px-7 pt-6 pb-4"
                style={{ borderBottom: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.06)' }}>
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className={`text-[10px] font-black uppercase tracking-[.2em] ${isDark ? 'text-[#FF7A00]' : 'text-[#E65100]'}`}>
                    Sovereign Gateway
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full"
                  style={{
                    background: isDark ? 'rgba(0,135,90,0.12)' : 'rgba(0,135,90,0.08)',
                    border: '1px solid rgba(0,135,90,0.25)',
                    color: '#00875A',
                  }}>
                  <ShieldCheck size={11} />
                  256-BIT TLS
                </div>
              </div>

              {/* Form content */}
              <div className="px-7 py-6" data-theme={theme}>
                {children}
              </div>
            </motion.div>
          </div>

        </div>

        {/* ── Bottom stats strip ───────────────────────── */}
        {showTicker && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="mt-10 rounded-3xl p-6"
            style={{
              ...(isDark ? {
                background: 'rgba(255,255,255,0.038)',
                border: '1px solid rgba(255,255,255,0.09)',
                backdropFilter: 'blur(28px)',
                boxShadow: '0 20px 60px rgba(0,0,0,0.4)',
              } : {
                background: 'rgba(255,255,255,0.86)',
                border: '1px solid rgba(255,255,255,0.95)',
                backdropFilter: 'blur(28px)',
                boxShadow: '0 8px 32px rgba(0,0,0,0.06)',
              }),
            }}
          >
            {/* Section label */}
            <div className="flex items-center gap-2 mb-5">
              <Activity size={12} style={{ color: '#E65100' }} />
              <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: '#E65100' }}>
                Punjab Municipal Live Dashboard
              </span>
              <div className="flex-1 h-px" style={{ background: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)' }} />
              <div className="flex items-center gap-1 text-[9px] font-bold" style={{ color: '#00875A' }}>
                <span className="w-1.5 h-1.5 rounded-full bg-[#00875A] animate-pulse" />
                LIVE
              </div>
            </div>
            <div className={`grid grid-cols-2 sm:grid-cols-4 gap-5 divide-y sm:divide-y-0 sm:divide-x ${
              isDark ? 'divide-white/08' : 'divide-black/06'
            }`}>
              {LIVE_STATS.map(({ label, value, sub, delta, deltaColor }, i) => (
                <div key={label} className={`${i > 0 ? 'pt-4 sm:pt-0 sm:pl-5' : ''}`}>
                  <p className={`text-[9px] uppercase tracking-widest font-bold mb-1 ${isDark ? 'text-slate-500' : 'text-gray-400'}`}>
                    {label}
                  </p>
                  <div className="flex items-baseline gap-2">
                    <span className={`text-2xl font-black font-display tabular-nums ${isDark ? 'text-white' : 'text-[#0B2545]'}`}>
                      {value}
                    </span>
                    <span className="text-[10px] font-bold font-mono" style={{ color: deltaColor }}>{delta}</span>
                  </div>
                  <p className={`text-[10px] mt-0.5 ${isDark ? 'text-slate-500' : 'text-gray-400'}`}>{sub}</p>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </main>

      {/* ── Footer ─────────────────────────────────────── */}
      <footer
        className="border-t py-4 text-xs relative z-10"
        style={{
          background: isDark ? 'rgba(4,7,13,0.9)' : 'rgba(255,255,255,0.9)',
          borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)',
          backdropFilter: 'blur(16px)',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span className={isDark ? 'text-slate-500' : 'text-gray-500'}>
              Punjab Public Redressal Infrastructure • Right to Service Act 2011
            </span>
          </div>
          <div className={`flex items-center gap-4 ${isDark ? 'text-slate-500' : 'text-gray-500'}`}>
            <Link to="/transparency" className="hover:text-[#E65100] transition">Statutory Citizen Charter</Link>
            <span>•</span>
            <span className="font-mono">© {new Date().getFullYear()} Nivaran OS</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
