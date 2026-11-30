import { useState, useEffect } from 'react'
import { useSearchParams, useNavigate, Link } from 'react-router-dom'
import {
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Check,
} from 'lucide-react'
import api from '../utils/api'
import { useAuth } from '../context/AuthContext'

/**
 * /set-password
 *
 * City admins land here after clicking the invite link in their email.
 * The token is in the query string: /set-password?token=<hex>
 */
function SetPassword() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const navigate = useNavigate()
  const { login } = useAuth()

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState(null)

  useEffect(() => {
    if (!token) {
      setError('No invite token found. Please use the link from your invitation email.')
    }
  }, [token])

  const hasMinLength = password.length >= 8
  const passwordsMatch = password.length > 0 && password === confirm

  const validate = () => {
    if (!photoFile) return 'Profile photo is required to complete account setup.'
    if (!hasMinLength) return 'Password must be at least 8 characters.'
    if (!passwordsMatch) return 'Passwords do not match.'
    return null
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const err = validate()
    if (err) {
      setError(err)
      return
    }

    setError('')
    setLoading(true)
    try {
      const fd = new FormData()
      fd.append('token', token)
      fd.append('password', password)
      if (photoFile) fd.append('photo', photoFile)
      const res = await api.post('/api/auth/set-password', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      login(res.data.token, res.data.user)
      setDone(true)
      setTimeout(() => navigate('/admin'), 1800)
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to set password. The link may have expired.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="min-h-screen flex flex-col justify-center items-center px-4 py-12 relative overflow-hidden"
      style={{
        background: '#F8FAFC',
        backgroundImage: `
          radial-gradient(ellipse 65% 50% at 50% -10%, rgba(230, 81, 0, 0.08) 0%, transparent 60%),
          radial-gradient(ellipse 50% 45% at 90% 90%, rgba(11, 37, 69, 0.06) 0%, transparent 60%)
        `,
      }}
    >
      {/* Top Sovereign Micro-Ribbon */}
      <div className="fixed top-0 left-0 right-0 z-50 flex h-[3px]">
        <div className="flex-1 bg-[#E65100]" />
        <div className="flex-1 bg-white" />
        <div className="flex-1 bg-[#00875A]" />
      </div>

      {/* Brand Header */}
      <Link to="/" className="flex items-center gap-3 mb-8 group">
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#E65100] via-[#FF7A00] to-[#E65100] text-white font-bold text-lg flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
          <span style={{ fontFamily: 'serif' }}>ਨ</span>
        </div>
        <div className="leading-none">
          <span className="font-display font-extrabold text-[#0B2545] text-xl tracking-tight block">
            Nivaran<span className="text-[#E65100]">.</span>
          </span>
          <span className="text-[10px] font-mono font-bold tracking-widest uppercase text-slate-400">
            Municipal Governance
          </span>
        </div>
      </Link>

      {/* Main Card */}
      <div className="w-full max-w-md bg-white/95 backdrop-blur-xl border border-slate-200/80 rounded-3xl shadow-[0_20px_60px_rgba(11,37,69,0.08)] p-7 sm:p-9">
        {done ? (
          <div className="text-center py-8 space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-[#00875A] flex items-center justify-center mx-auto">
              <CheckCircle2 size={28} />
            </div>
            <h2 className="font-display text-2xl font-bold text-[#0B2545]">
              Account Activated
            </h2>
            <p className="text-slate-500 text-sm">
              Your City Administrator credentials are ready. Redirecting to your dashboard…
            </p>
          </div>
        ) : (
          <>
            <div className="mb-6">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-[#0B2545]/5 text-[#0B2545] border border-[#0B2545]/10 mb-3">
                <ShieldCheck size={12} className="text-[#E65100]" />
                City Admin Onboarding
              </span>
              <h1 className="font-display text-2xl font-bold text-[#0B2545] tracking-tight">
                Set your password
              </h1>
              <p className="text-slate-500 text-xs mt-1 leading-relaxed">
                Create a secure password to activate your municipal administrator account.
              </p>
            </div>

            {error && (
              <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {!token ? (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-slate-600 text-xs leading-relaxed">
                Please open the invitation link sent to your official email address to access this page.
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" id="set-password-form">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Profile Photo *
                  </label>
                  <div className="flex items-center gap-3">
                    {photoPreview ? (
                      <img
                        src={photoPreview}
                        alt="Profile preview"
                        className="w-12 h-12 rounded-full object-cover border border-slate-200 flex-shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 text-[10px] font-bold flex-shrink-0">
                        Photo
                      </div>
                    )}
                    <input
                      type="file"
                      accept="image/jpeg,image/jpg,image/png,image/webp"
                      required
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null
                        setPhotoFile(file)
                        setPhotoPreview(file ? URL.createObjectURL(file) : null)
                      }}
                      className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-slate-100 file:text-[#0B2545] hover:file:bg-slate-200 cursor-pointer"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="sp-password"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    New Password
                  </label>
                  <div className="relative">
                    <Lock
                      size={15}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="sp-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={8}
                      placeholder="Minimum 8 characters"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl text-sm bg-slate-50/70 border border-slate-200 text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#0B2545] focus:ring-2 focus:ring-[#0B2545]/10 transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="sp-confirm"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock
                      size={15}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="sp-confirm"
                      type={showConfirm ? 'text' : 'password'}
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      required
                      placeholder="Re-enter password"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl text-sm bg-slate-50/70 border border-slate-200 text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#0B2545] focus:ring-2 focus:ring-[#0B2545]/10 transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      aria-label={showConfirm ? 'Hide password' : 'Show password'}
                    >
                      {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                {/* Minimal inline checks */}
                <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px]">
                  <span
                    className={`inline-flex items-center gap-1 font-medium ${
                      hasMinLength ? 'text-[#00875A]' : 'text-slate-400'
                    }`}
                  >
                    <Check size={12} />
                    8+ characters
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-medium ${
                      passwordsMatch ? 'text-[#00875A]' : 'text-slate-400'
                    }`}
                  >
                    <Check size={12} />
                    Passwords match
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  id="set-password-submit"
                  className="w-full mt-2 py-3 px-4 rounded-xl bg-[#0B2545] hover:bg-[#13345e] text-white text-sm font-bold shadow-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Activating Account…</span>
                    </>
                  ) : (
                    <>
                      <span>Activate Account</span>
                      <ArrowRight size={15} />
                    </>
                  )}
                </button>
              </form>
            )}
          </>
        )}
      </div>

      <p className="mt-6 text-[11px] text-slate-400">
        Nivaran Civic Governance Platform
      </p>
    </div>
  )
}

export default SetPassword
