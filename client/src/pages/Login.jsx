import { useState } from 'react'
import { Link, useNavigate, Navigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Mail, Lock, Eye, EyeOff, ArrowRight,
  User, Building2, ShieldCheck, AlertCircle, Zap, MapPin, Clock
} from 'lucide-react'
import api from '../utils/api'
import { useAuth } from '../context/AuthContext'
import { getRoleDashboard } from '../utils/roleUtils'

/* ─── small stat for the left panel ─── */
function Stat({ value, label }) {
  return (
    <div className="text-center">
      <div className="text-2xl font-display font-black text-white tabular-nums">{value}</div>
      <div className="text-[10px] font-semibold text-white/50 uppercase tracking-widest mt-0.5">{label}</div>
    </div>
  )
}

export default function Login() {
  const [activeRole, setActiveRole] = useState('citizen')
  const [formData, setFormData] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const navigate = useNavigate()
  const { user, login, isAuthenticated, loading: authLoading } = useAuth()

  if (!authLoading && isAuthenticated() && user) {
    return <Navigate to={getRoleDashboard(user.role)} replace />
  }

  const handleChange = e =>
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }))

  const handleSubmit = async e => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await api.post('/api/auth/login', { ...formData, portalRole: activeRole })
      login(res.data.token, res.data.user)
      const map = { citizen: '/citizen', staff: '/staff', admin: '/admin', superadmin: '/superadmin' }
      navigate(map[res.data.user.role] || '/')
    } catch (err) {
      if (err.response?.data?.requiresVerification) {
        navigate('/verify-otp', { state: { email: formData.email, role: activeRole } })
      } else if (err.response?.data?.applicationStatus) {
        const s = err.response.data.applicationStatus
        const r = err.response.data.rejectionReason
        setError(
          s === 'pending'
            ? 'Your staff application is pending approval from your municipal administration.'
            : s === 'rejected'
            ? `Application rejected: ${r || 'Contact your municipal administrator.'}`
            : err.response?.data?.message || 'Login failed.'
        )
      } else {
        setError(err.response?.data?.message || 'Invalid credentials. Please verify your details.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="min-h-screen flex font-body relative overflow-x-hidden selection:bg-[#E65100] selection:text-white"
      style={{ background: 'linear-gradient(135deg, #050B18 0%, #08172E 50%, #0B2545 100%)' }}
    >
      {/* Background ambient lighting across entire page */}
      <div className="absolute top-0 left-0 w-96 h-96 rounded-full pointer-events-none opacity-40 blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(230,81,0,0.25) 0%, transparent 70%)' }} />
      <div className="absolute bottom-0 right-0 w-[500px] h-[500px] rounded-full pointer-events-none opacity-30 blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(0,135,90,0.18) 0%, transparent 70%)' }} />
      <div className="absolute inset-0 opacity-[0.035] pointer-events-none"
        style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '32px 32px' }} />

      {/* ═══ LEFT BRAND PANEL ═══════════════════════════════════════ */}
      <div
        className="hidden lg:flex lg:w-[46%] xl:w-[42%] flex-col justify-between p-12 lg:p-14 relative flex-shrink-0"
      >
        <div className="absolute left-0 top-0 bottom-0 w-1 flex flex-col">
          <div className="flex-1 bg-[#E65100]" />
          <div className="flex-1 bg-white/20" />
          <div className="flex-1 bg-[#00875A]" />
        </div>

        {/* Top — brand */}
        <div className="relative">
          <Link to="/" className="inline-flex items-center gap-3 group">
            <div className="w-11 h-11 rounded-2xl flex items-center justify-center text-white font-bold transition-transform group-hover:scale-105"
              style={{ background: 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)', boxShadow: '0 6px 20px rgba(230,81,0,0.45)' }}>
              <span style={{ fontFamily: 'serif', fontSize: '20px' }}>N</span>
            </div>
            <div>
              <p className="font-display font-black text-white text-xl tracking-tight">Nivaran</p>
              <p className="text-[10px] text-white/50 tracking-wider uppercase font-semibold">Indian Civic Redressal</p>
            </div>
          </Link>
        </div>

        {/* Middle — headline */}
        <div className="relative space-y-6 max-w-md my-auto py-8">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full backdrop-blur-md"
            style={{ background: 'rgba(230,81,0,0.15)', border: '1px solid rgba(230,81,0,0.35)' }}>
            <div className="w-1.5 h-1.5 rounded-full bg-[#FF7A00] animate-pulse" />
            <span className="text-[10px] font-black uppercase tracking-widest text-[#FF9533]">
              Municipal SLA & Accountability Framework
            </span>
          </div>

          <h1 className="font-display font-black text-white leading-[1.15]"
            style={{ fontSize: 'clamp(2.1rem, 3.4vw, 2.85rem)' }}>
            Your voice,
            <br />
            <span style={{ background: 'linear-gradient(90deg,#FF7A00,#FFA040,#FFD080)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
              directly resolved.
            </span>
          </h1>

          <p className="text-sm text-slate-300/80 leading-relaxed">
            Report civic issues, track field teams, and enforce statutory SLA timelines across all India Urban Local Bodies.
          </p>

          {/* Feature pills */}
          <div className="space-y-3 pt-2">
            {[
              { icon: Zap, label: 'Auto-routed to ward engineers in <60 seconds' },
              { icon: MapPin, label: 'GPS geo-tagged before/after photo audit' },
              { icon: Clock, label: 'Automated SLA escalation on breach' },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: 'rgba(230,81,0,0.15)', border: '1px solid rgba(230,81,0,0.3)' }}>
                  <Icon size={12} className="text-[#FF9533]" />
                </div>
                <span className="text-xs font-medium text-slate-300/70">{label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom — live stats */}
        <div className="relative pt-6 border-t border-white/10">
          <div className="grid grid-cols-3 gap-4">
            <Stat value="1,842" label="Active cases" />
            <Stat value="96.8%" label="Resolution rate" />
            <Stat value="4.2h" label="Avg turnaround" />
          </div>
        </div>
      </div>

      {/* ═══ RIGHT FORM PANEL ═══════════════════════════════════════ */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 relative z-10">

        {/* Mobile brand */}
        <div className="lg:hidden mb-8 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white"
            style={{ background: 'linear-gradient(135deg,#E65100,#FF7A00)', boxShadow: '0 4px 16px rgba(230,81,0,0.4)' }}>
            <span style={{ fontFamily: 'serif', fontSize: '17px' }}>N</span>
          </div>
          <div>
            <p className="font-display font-black text-white text-lg tracking-tight">Nivaran</p>
            <p className="text-[10px] text-white/50 tracking-wide uppercase font-semibold">Indian Civic Redressal</p>
          </div>
        </div>

        {/* Form card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 240, damping: 24 }}
          className="w-full max-w-[420px]"
        >
          {/* Card */}
          <div className="rounded-3xl overflow-hidden relative shadow-2xl"
            style={{
              background: '#FFFFFF',
              boxShadow: '0 24px 60px -12px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(255, 255, 255, 0.1)',
            }}>
            {/* Top saffron accent strip */}
            <div className="h-[3.5px] flex">
              <div className="flex-1" style={{ background: 'linear-gradient(90deg,#E65100,#FF7A00)' }} />
              <div className="w-10 bg-white/60" />
              <div className="flex-1 bg-[#00875A]" />
            </div>

            <div className="p-7 sm:p-8 space-y-6">

              {/* Heading */}
              <div className="pb-4 border-b border-slate-100">
                <h2 className="font-display font-black text-slate-900 text-2xl tracking-tight">
                  Sign in to Nivaran
                </h2>
                <p className="text-xs text-slate-500 mt-1 font-medium">
                  Access your civic dashboard
                </p>
              </div>

              {/* Role tabs */}
              <div className="p-1 rounded-2xl grid grid-cols-2 gap-1"
                style={{ background: 'rgba(11,37,69,0.06)', border: '1px solid rgba(11,37,69,0.08)' }}>
                {[
                  { key: 'citizen', icon: User, label: 'Citizen' },
                  { key: 'staff', icon: Building2, label: 'Municipal Staff' },
                ].map(({ key, icon: Icon, label }) => (
                  <button key={key} type="button" onClick={() => setActiveRole(key)}
                    className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold transition-all"
                    style={activeRole === key ? {
                      background: 'linear-gradient(135deg,#E65100,#FF7A00)',
                      color: 'white',
                      boxShadow: '0 4px 14px rgba(230,81,0,0.35)',
                    } : {
                      color: 'rgba(11,37,69,0.45)',
                    }}>
                    <Icon size={12} />
                    {label}
                  </button>
                ))}
              </div>

              {/* 1-Click Showcase Demo Logins */}
              <div className="p-3 rounded-2xl"
                style={{ background: 'rgba(230,81,0,0.05)', border: '1px solid rgba(230,81,0,0.18)' }}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-[#E65100]">
                    Showcase Demo Logins
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">1-click autofill</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { label: 'Super Admin', role: 'staff', email: 'superadmin@nivaran.gov', password: 'Admin@123456' },
                    { label: 'City Admin', role: 'staff', email: 'admin@nivaran.gov', password: 'Demo@123' },
                    { label: 'Field Staff', role: 'staff', email: 'staff@nivaran.gov', password: 'Demo@123' },
                    { label: 'Citizen', role: 'citizen', email: 'citizen@nivaran.gov', password: 'Demo@123' },
                  ].map((demo) => (
                    <button key={demo.email} type="button"
                      onClick={() => {
                        setActiveRole(demo.role)
                        setFormData({ email: demo.email, password: demo.password })
                        setError('')
                      }}
                      className="py-1.5 px-2 rounded-xl text-[11px] font-bold text-left transition-all"
                      style={formData.email === demo.email ? {
                        background: 'rgba(230,81,0,0.12)', border: '1px solid rgba(230,81,0,0.45)', color: '#E65100',
                      } : {
                        background: 'white', border: '1px solid rgba(11,37,69,0.1)', color: '#0B2545',
                      }}>
                      {demo.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Error */}
              <AnimatePresence>
                {error && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="flex items-start gap-2 p-3.5 rounded-2xl text-xs"
                      style={{ background: 'rgba(185,28,28,0.07)', border: '1px solid rgba(185,28,28,0.16)', color: '#b91c1c' }}>
                      <AlertCircle size={13} className="shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{error}</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-4">

                {/* Email */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-widest text-[#0B2545]/70">
                    {activeRole === 'citizen' ? 'Email Address' : 'Official Email / Employee ID'}
                  </label>
                  <div className="relative">
                    <div className="absolute left-3.5 inset-y-0 flex items-center pointer-events-none">
                      <Mail size={15} className="text-gray-300" />
                    </div>
                    <input
                      type="text" name="email" value={formData.email}
                      onChange={handleChange} required
                      placeholder={activeRole === 'citizen' ? 'you@email.com' : 'officer@India.gov.in'}
                      className="w-full pl-10 pr-4 py-3 rounded-2xl text-sm font-medium text-[#0B2545] transition-all duration-200 focus:outline-none"
                      style={{
                        background: 'rgba(11,37,69,0.04)',
                        border: '1.5px solid rgba(11,37,69,0.1)',
                      }}
                      onFocus={e => { e.target.style.borderColor = '#E65100'; e.target.style.background = 'rgba(255,255,255,0.9)'; e.target.style.boxShadow = '0 0 0 3px rgba(230,81,0,0.1)' }}
                      onBlur={e => { e.target.style.borderColor = 'rgba(11,37,69,0.1)'; e.target.style.background = 'rgba(11,37,69,0.04)'; e.target.style.boxShadow = 'none' }}
                    />
                  </div>
                </div>

                {/* Password */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-widest text-[#0B2545]/70">
                    Password
                  </label>
                  <div className="relative">
                    <div className="absolute left-3.5 inset-y-0 flex items-center pointer-events-none">
                      <Lock size={15} className="text-gray-300" />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'} name="password"
                      value={formData.password} onChange={handleChange} required
                      placeholder="••••••••••••"
                      className="w-full pl-10 pr-11 py-3 rounded-2xl text-sm font-medium text-[#0B2545] transition-all duration-200 focus:outline-none"
                      style={{ background: 'rgba(11,37,69,0.04)', border: '1.5px solid rgba(11,37,69,0.1)' }}
                      onFocus={e => { e.target.style.borderColor = '#E65100'; e.target.style.background = 'rgba(255,255,255,0.9)'; e.target.style.boxShadow = '0 0 0 3px rgba(230,81,0,0.1)' }}
                      onBlur={e => { e.target.style.borderColor = 'rgba(11,37,69,0.1)'; e.target.style.background = 'rgba(11,37,69,0.04)'; e.target.style.boxShadow = 'none' }}
                    />
                    <button type="button" onClick={() => setShowPassword(p => !p)}
                      className="absolute right-3.5 inset-y-0 flex items-center text-gray-300 hover:text-gray-500 transition-colors">
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                {/* Submit */}
                <button type="submit" disabled={loading}
                  className="w-full py-3.5 rounded-2xl font-black text-sm text-white flex items-center justify-center gap-2 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60"
                  style={{
                    background: 'linear-gradient(135deg,#E65100 0%,#FF7A00 100%)',
                    boxShadow: '0 8px 28px rgba(230,81,0,0.4)',
                    marginTop: '8px',
                  }}>
                  {loading ? (
                    <><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Signing in…</>
                  ) : (
                    <><span>Sign In to Portal</span><ArrowRight size={15} /></>
                  )}
                </button>
              </form>

              {/* Trust + register */}
              <div className="space-y-3">
                <div className="flex items-center justify-center gap-1.5 text-[10px] text-gray-400">
                  <ShieldCheck size={11} className="text-[#00875A]" />
                  <span>256-bit TLS encrypted · Zero data sharing</span>
                </div>
                <p className="text-center text-xs text-gray-400">
                  New to Nivaran?{' '}
                  <Link to="/register" className="font-black text-[#E65100] hover:text-[#FF7A00] transition-colors">
                    Create account →
                  </Link>
                </p>
              </div>

            </div>
          </div>

          {/* Below card — back link */}
          <p className="text-center text-[11px] text-white/50 mt-5">
            <Link to="/" className="hover:text-white transition-colors">← Back to Nivaran Home</Link>
            {' · '}
            <Link to="/transparency" className="hover:text-[#FF7A00] text-amber-400 transition-colors">Public Transparency</Link>
            {' · '}
            <Link to="/privacy" className="hover:text-white transition-colors">Privacy</Link>
            {' · '}
            <Link to="/terms" className="hover:text-white transition-colors">Terms</Link>
            {' · '}
            <Link to="/contact" className="hover:text-white transition-colors">Contact</Link>
          </p>
        </motion.div>
      </div>
    </div>
  )
}
