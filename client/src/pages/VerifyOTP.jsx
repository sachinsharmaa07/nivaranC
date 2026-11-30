import { useState, useEffect, useRef } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ShieldCheck, AlertCircle, ArrowRight,
  RefreshCw, Mail, CheckCircle2, Clock, Lock
} from 'lucide-react'
import api from '../utils/api'
import { useAuth } from '../context/AuthContext'

export default function VerifyOTP() {
  const [digits, setDigits] = useState(['', '', '', '', '', ''])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [resendDisabled, setResendDisabled] = useState(true)
  const [countdown, setCountdown] = useState(39)
  const [requiresApproval, setRequiresApproval] = useState(false)
  const [applicationStatus, setApplicationStatus] = useState('')
  const [verified, setVerified] = useState(false)

  const inputRefs = useRef([])
  const navigate = useNavigate()
  const location = useLocation()
  const { login } = useAuth()

  const email = location.state?.email
  const role = location.state?.role || 'citizen'
  const phone = location.state?.phone || ''

  /* redirect if no email */
  useEffect(() => { if (!email) navigate('/register') }, [email, navigate])

  /* countdown timer */
  useEffect(() => {
    if (countdown <= 0) { setResendDisabled(false); return }
    const t = setInterval(() => setCountdown(p => p - 1), 1000)
    return () => clearInterval(t)
  }, [countdown])

  /* ── digit input handlers ── */
  const handleDigitChange = (index, value) => {
    if (value.length > 1) {
      const pasted = value.replace(/\D/g, '').slice(0, 6).split('')
      const updated = [...digits]
      pasted.forEach((c, i) => { if (index + i < 6) updated[index + i] = c })
      setDigits(updated)
      inputRefs.current[Math.min(index + pasted.length, 5)]?.focus()
      return
    }
    const clean = value.replace(/\D/g, '')
    const updated = [...digits]; updated[index] = clean; setDigits(updated)
    if (clean && index < 5) inputRefs.current[index + 1]?.focus()
  }

  const handlePaste = (index, e) => {
    e.preventDefault()
    const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6)
    if (!pasted) return
    const updated = [...digits]
    const start = pasted.length === 6 ? 0 : index
    for (let i = 0; i < pasted.length && start + i < 6; i++) {
      updated[start + i] = pasted[i]
    }
    setDigits(updated)
    inputRefs.current[Math.min(start + pasted.length, 5)]?.focus()
  }

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0)
      inputRefs.current[index - 1]?.focus()
  }

  /* ── verify ── */
  const handleVerify = async e => {
    e.preventDefault(); setError('')
    const otp = digits.join('')
    if (otp.length !== 6) return setError('Please enter the complete 6-digit verification code.')
    setLoading(true)
    try {
      const res = await api.post('/api/auth/verify-otp', { email, otp })
      if (res.data.requiresApproval) {
        setRequiresApproval(true)
        setApplicationStatus(res.data.applicationStatus)
        return
      }
      setVerified(true)
      await new Promise(r => setTimeout(r, 900))
      login(res.data.token, res.data.user)
      const u = res.data.user
      const map = { citizen: '/citizen', staff: '/staff', admin: '/admin', superadmin: '/superadmin' }
      navigate(map[u.role] || '/')
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'OTP verification failed. Please try again.')
    } finally { setLoading(false) }
  }

  /* ── resend ── */
  const handleResend = async () => {
    setError(''); setResendDisabled(true); setCountdown(60)
    try { await api.post('/api/auth/resend-otp', { email }) }
    catch (err) {
      setError(err.response?.data?.message || 'Failed to resend OTP.')
      setResendDisabled(false); setCountdown(0)
    }
  }

  const filled = digits.filter(Boolean).length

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
        className="hidden lg:flex lg:w-[42%] xl:w-[38%] flex-col justify-between p-12 lg:p-14 relative flex-shrink-0"
      >
        {/* Tricolor left bar */}
        <div className="absolute left-0 top-0 bottom-0 w-1 flex flex-col">
          <div className="flex-1 bg-[#E65100]" />
          <div className="flex-1 bg-white/20" />
          <div className="flex-1 bg-[#00875A]" />
        </div>

        {/* Brand */}
        <div className="relative">
          <Link to="/" className="inline-flex items-center gap-3 group">
            <div className="w-11 h-11 rounded-2xl flex items-center justify-center text-white transition-transform group-hover:scale-105"
              style={{ background: 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)', boxShadow: '0 6px 20px rgba(230,81,0,0.45)' }}>
              <span style={{ fontFamily: 'serif', fontSize: '20px' }}>ਨ</span>
            </div>
            <div>
              <p className="font-display font-black text-white text-xl tracking-tight">Nivaran</p>
              <p className="text-[10px] text-white/50 tracking-wider uppercase font-semibold">Punjab Civic Redressal</p>
            </div>
          </Link>
        </div>

        {/* Middle */}
        <div className="relative space-y-6 max-w-md my-auto py-8">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full backdrop-blur-md"
            style={{ background: 'rgba(0,135,90,0.15)', border: '1px solid rgba(0,135,90,0.35)' }}>
            <div className="w-1.5 h-1.5 rounded-full bg-[#4ade80] animate-pulse" />
            <span className="text-[10px] font-black uppercase tracking-widest text-[#4ade80]">
              Secure Verification Gateway
            </span>
          </div>

          <h1 className="font-display font-black text-white leading-[1.15]"
            style={{ fontSize: 'clamp(2rem, 3.2vw, 2.75rem)' }}>
            One step away
            <br />
            <span style={{ background: 'linear-gradient(90deg, #FF7A00, #FFA040, #FFD080)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
              from your portal.
            </span>
          </h1>

          <p className="text-sm text-slate-300/80 leading-relaxed">
            A 6-digit verification code was sent to your registered email or mobile.
            This confirms your identity under Punjab Right to Service Act 2011.
          </p>

          {/* Security highlights */}
          <div className="space-y-3 pt-2">
            {[
              { icon: Lock, color: '#FF9533', text: 'End-to-end encrypted OTP dispatch' },
              { icon: Clock, color: '#FF7A00', text: 'Code valid for 10 minutes only' },
              { icon: ShieldCheck, color: '#4ade80', text: 'NIC certified · UIDAI standard' },
            ].map(({ icon: Icon, color, text }) => (
              <div key={text} className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: `${color}18`, border: `1px solid ${color}35` }}>
                  <Icon size={12} style={{ color }} />
                </div>
                <span className="text-xs font-medium text-slate-300/70">{text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom */}
        <div className="relative pt-6 border-t border-white/10">
          <p className="text-[11px] text-slate-400/90 leading-relaxed">
            Punjab Right to Service Act 2011 · Sec-7 Audit Compliant · Zero PII sharing
          </p>
        </div>
      </div>

      {/* ═══ RIGHT FORM PANEL ═══════════════════════════════════════ */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 relative z-10">

        {/* Mobile brand */}
        <div className="lg:hidden mb-8 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white"
            style={{ background: 'linear-gradient(135deg, #E65100, #FF7A00)', boxShadow: '0 4px 16px rgba(230,81,0,0.4)' }}>
            <span style={{ fontFamily: 'serif', fontSize: '17px' }}>ਨ</span>
          </div>
          <div>
            <p className="font-display font-black text-white text-lg tracking-tight">Nivaran</p>
            <p className="text-[10px] text-white/50 tracking-wide uppercase font-semibold">Punjab Civic Redressal</p>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 240, damping: 24 }}
          className="w-full max-w-[420px]"
        >
          {/* Step dots */}
          <div className="flex items-center gap-2 justify-between mb-4 px-2">
            <span className="text-xs font-bold uppercase tracking-wider text-white/60">
              Final Step
            </span>
            <div className="flex items-center gap-2">
              {['Identity', 'Jurisdiction', 'Verify'].map((s, i) => {
                const done = i < 2
                const active = i === 2
                return (
                  <div key={s} className="flex items-center gap-1.5">
                    <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black transition-all"
                      style={{
                        background: done ? '#00875A' : active ? '#E65100' : 'rgba(255,255,255,0.1)',
                        color: done || active ? 'white' : 'rgba(255,255,255,0.4)',
                        border: done || active ? 'none' : '1px solid rgba(255,255,255,0.15)',
                        boxShadow: active ? '0 0 12px rgba(230,81,0,0.5)' : done ? '0 0 8px rgba(0,135,90,0.4)' : 'none',
                      }}>
                      {done ? <CheckCircle2 size={12} /> : 3}
                    </div>
                    <span className="text-[11px] font-bold tracking-wide"
                      style={{ color: active ? '#FF9533' : '#4ade80' }}>{s}</span>
                    {i < 2 && (
                      <span className="w-4 h-px bg-white/20 mx-1" />
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Card */}
          <div className="rounded-3xl overflow-hidden relative shadow-2xl"
            style={{
              background: '#FFFFFF',
              boxShadow: '0 24px 60px -12px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(255, 255, 255, 0.1)',
            }}>
            {/* Accent strip */}
            <div className="h-[3.5px] flex">
              <div className="flex-1" style={{ background: 'linear-gradient(90deg, #E65100, #FF7A00)' }} />
              <div className="w-10 bg-white/60" />
              <div className="flex-1 bg-[#00875A]" />
            </div>

            <div className="p-7 sm:p-8">

              {/* ── SUCCESS STATE ── */}
              <AnimatePresence>
                {verified && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-center py-6 space-y-4"
                  >
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 20, delay: 0.1 }}
                      className="w-20 h-20 rounded-3xl flex items-center justify-center mx-auto"
                      style={{ background: 'rgba(0,135,90,0.1)', border: '2px solid rgba(0,135,90,0.3)' }}>
                      <CheckCircle2 size={36} style={{ color: '#00875A' }} />
                    </motion.div>
                    <div>
                      <h3 className="font-display font-black text-[#0B2545] text-xl">Identity Verified!</h3>
                      <p className="text-xs text-gray-400 mt-1">Redirecting to your civic portal…</p>
                    </div>
                    <div className="flex items-center justify-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#00875A] animate-pulse" />
                      <span className="text-[10px] font-black uppercase tracking-widest text-[#00875A]">Portal Access Granted</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ── APPROVAL PENDING STATE ── */}
              <AnimatePresence>
                {requiresApproval && !verified && (
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-center space-y-5 py-4"
                  >
                    <div className="w-20 h-20 rounded-3xl flex items-center justify-center mx-auto"
                      style={{ background: 'rgba(180,131,9,0.1)', border: '2px solid rgba(180,131,9,0.25)' }}>
                      <Clock size={34} style={{ color: '#92680a' }} />
                    </div>
                    <div>
                      <h3 className="font-display font-black text-[#0B2545] text-xl">Application Submitted</h3>
                      <p className="text-xs text-gray-500 mt-1.5 leading-relaxed max-w-xs mx-auto">
                        Your municipal staff application is pending verification from your city nodal administrator.
                        You'll receive an email once approved.
                      </p>
                    </div>
                    <div className="flex items-center justify-between p-3.5 rounded-2xl"
                      style={{ background: 'rgba(11,37,69,0.04)', border: '1px solid rgba(11,37,69,0.08)' }}>
                      <span className="text-xs text-gray-400">Current Status</span>
                      <span className="text-xs font-black px-2.5 py-1 rounded-full uppercase tracking-wider"
                        style={{ background: 'rgba(180,131,9,0.1)', color: '#92680a', border: '1px solid rgba(180,131,9,0.2)' }}>
                        {applicationStatus || 'Pending Approval'}
                      </span>
                    </div>
                    <button onClick={() => navigate('/login')}
                      className="w-full py-3 rounded-2xl font-black text-sm text-white transition-all hover:scale-[1.02] active:scale-[0.98]"
                      style={{ background: 'linear-gradient(135deg, #0B2545, #163559)', boxShadow: '0 8px 24px rgba(11,37,69,0.25)' }}>
                      Return to Login Portal
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ── MAIN VERIFY FORM ── */}
              {!verified && !requiresApproval && (
                <>
                  {/* Header */}
                  <div className="text-center mb-7">
                    <div className="relative inline-flex mb-5">
                      {/* Shield icon */}
                      <div className="w-20 h-20 rounded-3xl flex items-center justify-center"
                        style={{
                          background: 'rgba(230,81,0,0.08)',
                          border: '1.5px solid rgba(230,81,0,0.2)',
                          boxShadow: '0 8px 28px rgba(230,81,0,0.12)',
                        }}>
                        <ShieldCheck size={36} style={{ color: '#E65100' }} />
                      </div>
                      {/* Pulsing ring */}
                      <div className="absolute inset-0 rounded-3xl animate-ping"
                        style={{ border: '1.5px solid rgba(230,81,0,0.2)', animationDuration: '2s' }} />
                      {/* Green check badge */}
                      <div className="absolute -bottom-2 -right-2 w-7 h-7 rounded-xl flex items-center justify-center"
                        style={{ background: '#00875A', border: '2px solid white', boxShadow: '0 4px 10px rgba(0,135,90,0.4)' }}>
                        <CheckCircle2 size={13} className="text-white" />
                      </div>
                    </div>

                    <h2 className="font-display font-black text-[#0B2545] text-2xl tracking-tight">
                      Verify Your Identity
                    </h2>
                    <p className="text-[11px] font-bold mt-1" style={{ color: '#E65100' }}>
                      ਮੋਬਾਈਲ / ਈਮੇਲ ਪੁਸ਼ਟੀਕਰਨ
                    </p>
                    <p className="text-xs text-gray-400 mt-2 leading-relaxed max-w-xs mx-auto">
                      A 6-digit code was sent to{' '}
                      <span className="font-black text-[#0B2545]">{email}</span>
                    </p>
                  </div>

                  {/* Delivery info strip */}
                  <div className="flex items-center gap-2.5 p-3 rounded-2xl mb-6"
                    style={{ background: 'rgba(11,37,69,0.04)', border: '1px solid rgba(11,37,69,0.07)' }}>
                    <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ background: 'rgba(230,81,0,0.1)', border: '1px solid rgba(230,81,0,0.2)' }}>
                      <Mail size={12} style={{ color: '#E65100' }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] font-black uppercase tracking-widest text-[#0B2545]/50">Code sent to</p>
                      <p className="text-xs font-bold text-[#0B2545] truncate">{email}</p>
                    </div>
                    <Link to="/register"
                      className="text-[10px] font-black uppercase tracking-widest shrink-0 transition-colors"
                      style={{ color: '#E65100' }}>
                      Change →
                    </Link>
                  </div>

                  {/* Error */}
                  <AnimatePresence>
                    {error && (
                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }} className="overflow-hidden mb-5">
                        <div className="flex items-start gap-2 p-3.5 rounded-2xl text-xs"
                          style={{ background: 'rgba(185,28,28,0.07)', border: '1px solid rgba(185,28,28,0.16)', color: '#b91c1c' }}>
                          <AlertCircle size={13} className="shrink-0 mt-0.5" />
                          <span className="leading-relaxed">{error}</span>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* OTP box form */}
                  <form onSubmit={handleVerify} className="space-y-6">

                    {/* 6-digit boxes */}
                    <div>
                      <p className="text-[11px] font-black uppercase tracking-widest text-[#0B2545]/60 text-center mb-4">
                        Enter Verification Code
                      </p>
                      <div className="flex justify-center gap-2.5">
                        {digits.map((digit, idx) => (
                          <motion.input
                            key={idx}
                            ref={el => (inputRefs.current[idx] = el)}
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            maxLength={6}
                            value={digit}
                            onChange={e => handleDigitChange(idx, e.target.value)}
                            onPaste={e => handlePaste(idx, e)}
                            onKeyDown={e => handleKeyDown(idx, e)}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.04 }}
                            className="w-11 h-14 text-center text-2xl font-black font-mono rounded-2xl transition-all duration-200 focus:outline-none"
                            style={{
                              background: digit
                                ? 'rgba(230,81,0,0.08)'
                                : 'rgba(11,37,69,0.04)',
                              border: digit
                                ? '2px solid #E65100'
                                : '1.5px solid rgba(11,37,69,0.12)',
                              color: digit ? '#E65100' : '#0B2545',
                              boxShadow: digit
                                ? '0 4px 14px rgba(230,81,0,0.18)'
                                : 'none',
                            }}
                            onFocus={e => {
                              e.target.style.borderColor = '#E65100'
                              e.target.style.boxShadow = '0 0 0 3px rgba(230,81,0,0.15)'
                              e.target.style.background = 'rgba(255,255,255,0.95)'
                            }}
                            onBlur={e => {
                              if (!digit) {
                                e.target.style.borderColor = 'rgba(11,37,69,0.12)'
                                e.target.style.boxShadow = 'none'
                                e.target.style.background = 'rgba(11,37,69,0.04)'
                              } else {
                                e.target.style.borderColor = '#E65100'
                                e.target.style.boxShadow = '0 4px 14px rgba(230,81,0,0.18)'
                                e.target.style.background = 'rgba(230,81,0,0.08)'
                              }
                            }}
                          />
                        ))}
                      </div>

                      {/* Progress dots */}
                      <div className="flex items-center justify-center gap-1.5 mt-3">
                        {digits.map((d, i) => (
                          <div key={i} className="w-1.5 h-1.5 rounded-full transition-all duration-200"
                            style={{ background: d ? '#E65100' : 'rgba(11,37,69,0.12)' }} />
                        ))}
                      </div>
                    </div>

                    {/* Countdown */}
                    <div className="flex items-center justify-between px-1">
                      <div className="flex items-center gap-1.5 text-xs text-gray-400">
                        <Clock size={11} />
                        <span>Code expires in</span>
                      </div>
                      <span className="text-xs font-black font-mono tabular-nums"
                        style={{ color: countdown < 10 ? '#b91c1c' : '#E65100' }}>
                        00:{countdown < 10 ? `0${countdown}` : countdown}
                      </span>
                    </div>

                    {/* Submit */}
                    <button type="submit" disabled={loading || filled < 6}
                      className="w-full py-3.5 rounded-2xl font-black text-sm text-white flex items-center justify-center gap-2 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                      style={{
                        background: filled === 6
                          ? 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)'
                          : 'rgba(11,37,69,0.15)',
                        boxShadow: filled === 6 ? '0 8px 28px rgba(230,81,0,0.4)' : 'none',
                        color: filled === 6 ? 'white' : 'rgba(11,37,69,0.3)',
                        transition: 'all 0.2s ease',
                      }}>
                      {loading ? (
                        <><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Verifying…</>
                      ) : (
                        <><ShieldCheck size={15} /><span>Verify &amp; Enter Portal</span><ArrowRight size={15} /></>
                      )}
                    </button>
                  </form>

                  {/* Resend */}
                  <div className="mt-6 pt-5 text-center space-y-2"
                    style={{ borderTop: '1px solid rgba(11,37,69,0.07)' }}>
                    <p className="text-xs text-gray-400">Didn't receive the code?</p>
                    <button onClick={handleResend} disabled={resendDisabled}
                      className="inline-flex items-center gap-1.5 text-xs font-black transition-all disabled:opacity-40"
                      style={{ color: resendDisabled ? 'rgba(11,37,69,0.3)' : '#E65100' }}>
                      <RefreshCw size={11} className={resendDisabled ? '' : 'hover:rotate-180 transition-transform'} />
                      {resendDisabled ? `Resend in ${countdown}s` : 'Resend Code'}
                    </button>
                  </div>

                  {/* Compliance tags */}
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
                    {['NIC SMS Certified', 'UIDAI Encrypted', 'RTS Compliant'].map(t => (
                      <div key={t} className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-widest text-gray-300">
                        <div className="w-1 h-1 rounded-full bg-[#00875A]" />
                        {t}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          <p className="text-center text-[11px] text-white/50 mt-5">
            <Link to="/register" className="hover:text-white transition-colors">← Back to Registration</Link>
            {' · '}
            <Link to="/login" className="hover:text-[#FF7A00] text-amber-400 transition-colors">Sign In</Link>
          </p>
        </motion.div>
      </div>
    </div>
  )
}
