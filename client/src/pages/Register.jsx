import { useState, useEffect } from 'react'
import { Link, useNavigate, Navigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import icon from 'leaflet/dist/images/marker-icon.png'
import iconShadow from 'leaflet/dist/images/marker-shadow.png'
import {
  User, Building2, Mail, Lock, Phone, MapPin,
  ArrowRight, ArrowLeft, AlertCircle,
  FileBadge, Eye, EyeOff, Globe, X,
  CheckCircle2, ShieldCheck, Clock, RefreshCw, Send, Check
} from 'lucide-react'
import api from '../utils/api'
import { useAuth } from '../context/AuthContext'
import { getRoleDashboard } from '../utils/roleUtils'

L.Icon.Default.mergeOptions({ iconUrl: icon, shadowUrl: iconShadow })

function PinMarker({ position, setPosition }) {
  useMapEvents({
    click(e) {
      setPosition([e.latlng.lat, e.latlng.lng])
    },
  })
  return position ? (
    <Marker
      position={position}
      draggable={true}
      eventHandlers={{
        dragend(e) {
          const coords = e.target.getLatLng()
          setPosition([coords.lat, coords.lng])
        },
      }}
    />
  ) : null
}

const CITIZEN_STEPS = ['Identity', 'Verify OTP', 'Location']
const STAFF_STEPS = ['Identity', 'Department & Role']

function getPasswordStrength(password) {
  if (!password) return { score: 0, label: '', color: 'transparent', width: '0%', checks: {} }
  const checks = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  }
  const met = Object.values(checks).filter(Boolean).length

  if (met <= 2) return { score: 1, label: 'Weak', color: '#DC2626', width: '25%', checks }
  if (met === 3) return { score: 2, label: 'Fair', color: '#F59E0B', width: '50%', checks }
  if (met === 4) return { score: 3, label: 'Almost there', color: '#0284C7', width: '75%', checks }
  return { score: 4, label: 'Strong', color: '#00875A', width: '100%', checks }
}

function Field({ label, hint, children }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-black uppercase tracking-widest text-[#0B2545]/70">{label}</span>
        {hint && <span className="text-[10px] text-gray-400">{hint}</span>}
      </div>
      {children}
    </div>
  )
}

function Input({ icon: Icon, ...props }) {
  const [focused, setFocused] = useState(false)
  return (
    <div className="relative">
      {Icon && (
        <div className="absolute left-3.5 inset-y-0 flex items-center pointer-events-none">
          <Icon size={14} style={{ color: focused ? '#E65100' : '#d1d5db' }} />
        </div>
      )}
      <input
        {...props}
        className={`w-full ${Icon ? 'pl-10' : 'pl-4'} pr-4 py-3 rounded-2xl text-sm font-medium text-[#0B2545] transition-all duration-200 focus:outline-none`}
        style={{
          background: focused ? 'rgba(255,255,255,0.95)' : 'rgba(11,37,69,0.04)',
          border: `1.5px solid ${focused ? '#E65100' : 'rgba(11,37,69,0.1)'}`,
          boxShadow: focused ? '0 0 0 3px rgba(230,81,0,0.1)' : 'none',
        }}
        onFocus={e => { setFocused(true); props.onFocus?.(e) }}
        onBlur={e => { setFocused(false); props.onBlur?.(e) }}
      />
    </div>
  )
}

function Select({ children, ...props }) {
  const [focused, setFocused] = useState(false)
  return (
    <select
      {...props}
      className="w-full px-4 py-3 rounded-2xl text-sm font-medium text-[#0B2545] transition-all duration-200 focus:outline-none"
      style={{
        background: focused ? 'rgba(255,255,255,0.95)' : 'rgba(11,37,69,0.04)',
        border: `1.5px solid ${focused ? '#E65100' : 'rgba(11,37,69,0.1)'}`,
        boxShadow: focused ? '0 0 0 3px rgba(230,81,0,0.1)' : 'none',
      }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      {children}
    </select>
  )
}

const INDIAN_STATES = [
  'India', 'Haryana', 'Himachal Pradesh', 'Delhi', 'Chandigarh', 'Rajasthan',
  'Uttar Pradesh', 'Uttarakhand', 'Maharashtra', 'Karnataka', 'Gujarat',
  'Madhya Pradesh', 'West Bengal', 'Bihar', 'Andhra Pradesh', 'Telangana',
  'Tamil Nadu', 'Kerala', 'Odisha', 'Assam', 'Other'
]

export default function Register() {
  const { user, isAuthenticated, loading: authLoading, login: authLogin, updateUser } = useAuth()
  const navigate = useNavigate()

  const [role, setRole] = useState('citizen')
  const [step, setStep] = useState(1) // Citizen: 1, 2 (OTP), 3 (Location). Staff: 1, 2 (Muni & Dept)
  const [showPass, setShowPass] = useState(false)
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState(null)

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    // Staff & Citizen Step 3
    municipality: '',
    // Citizen Location
    streetAddress: '',
    locality: '',
    pincode: '',
    // Staff specific
    department: '',
    employeeId: '',
    designation: '',
    consentSms: true,
    declareJurisdiction: true,
    acceptTerms: false,
    ageConfirmed: false,
  })

  // OTP state (for Citizen step 2 inline)
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', ''])
  const [otpLoading, setOtpLoading] = useState(false)
  const [otpError, setOtpError] = useState('')
  const [resendDisabled, setResendDisabled] = useState(true)
  const [countdown, setCountdown] = useState(45)

  // Citizen step 3 panel: 'live' | 'request'
  const [locPanel, setLocPanel] = useState('live')
  const [reqCity, setReqCity] = useState('')
  const [reqState, setReqState] = useState('India')
  const [reqLoading, setReqLoading] = useState(false)
  const [reqSuccess, setReqSuccess] = useState('')
  const [reqError, setReqError] = useState('')

  const [homePin, setHomePin] = useState(null)
  const [municipalities, setMunicipalities] = useState([])
  const [departments, setDepartments] = useState([])
  const [selectedMuni, setSelectedMuni] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // If already authenticated and fully active with municipality, go to dashboard
  if (!authLoading && isAuthenticated() && user && user.municipality && user.jurisdictionStatus === 'active') {
    return <Navigate to={getRoleDashboard(user.role)} replace />
  }

  // If citizen is authenticated but has no municipality (e.g. refreshed during Stage 3), resume at Stage 3
  useEffect(() => {
    if (!authLoading && isAuthenticated() && user?.role === 'citizen') {
      if (!user.municipality || user.jurisdictionStatus === 'pending_expansion') {
        setStep(3)
        if (user.email && !formData.email) {
          setFormData(prev => ({ ...prev, email: user.email, name: user.name || '' }))
        }
      }
    }
  }, [authLoading, isAuthenticated, user])

  // Load municipalities
  useEffect(() => {
    api.get('/api/municipalities').then(r => setMunicipalities(r.data.municipalities || [])).catch(() => { })
  }, [])

  // Load departments for staff
  useEffect(() => {
    if (role === 'staff' && formData.municipality) {
      api.get(`/api/municipalities/${formData.municipality}/departments`)
        .then(r => setDepartments(r.data.departments || [])).catch(() => { })
    } else {
      setDepartments([])
    }
  }, [role, formData.municipality])

  // OTP timer
  useEffect(() => {
    if (step !== 2 || role !== 'citizen') return
    if (countdown <= 0) {
      setResendDisabled(false)
      return
    }
    const timer = setInterval(() => setCountdown(p => p - 1), 1000)
    return () => clearInterval(timer)
  }, [countdown, step, role])

  const handleChange = e => {
    const { name, value, type, checked } = e.target
    setFormData(p => ({ ...p, [name]: type === 'checkbox' ? checked : value }))
    if (name === 'municipality') {
      const m = municipalities.find(x => x._id === value)
      setSelectedMuni(m || null)
      if (m?.centroid) setHomePin([m.centroid.lat, m.centroid.lng])
    }
  }

  /* ────────── STEP 1: Continue / Register ────────── */
  const handleStep1Submit = async e => {
    e.preventDefault()
    setError('')

    if (!formData.name.trim()) return setError('Please enter your full legal name.')
    if (!formData.email.trim()) return setError('Please enter a valid email address.')

    const rawPhone = formData.phone.trim().replace(/[\s-]/g, '')
    if (!rawPhone) return setError('Mobile phone number is mandatory.')
    if (!/^[0-9]{10}$/.test(rawPhone)) return setError('Please enter a valid 10-digit Indian mobile number.')
    if (
      formData.password.length < 8 ||
      !/[A-Z]/.test(formData.password) ||
      !/[a-z]/.test(formData.password) ||
      !/[0-9]/.test(formData.password) ||
      !/[^A-Za-z0-9]/.test(formData.password)
    ) {
      return setError('Password must be at least 8 characters with 1 uppercase, 1 lowercase, 1 number, and 1 special character.')
    }
    if (!formData.acceptTerms) return setError('You must agree to the Privacy Policy and Terms of Use.')
    if (!formData.ageConfirmed) return setError('You must confirm that you are 18 years or older.')
    if (role === 'staff' && !photoFile) return setError('Profile photo is required for staff registration.')

    if (role === 'staff') {
      // Staff moves to step 2 (Muni & Dept) inside form
      setStep(2)
      return
    }

    // Citizen: Register user now without municipality to generate & send OTP
    setLoading(true)
    try {
      const formattedPhone = `+91${rawPhone}`
      const fd = new FormData()
      fd.append('name', formData.name.trim())
      fd.append('email', formData.email.trim().toLowerCase())
      fd.append('password', formData.password)
      fd.append('phone', formattedPhone)
      fd.append('role', 'citizen')
      fd.append('acceptTerms', String(formData.acceptTerms))
      fd.append('ageConfirmed', String(formData.ageConfirmed))
      if (photoFile) fd.append('photo', photoFile)
      await api.post('/api/auth/register', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      // Success: move to Step 2 (OTP)
      setStep(2)
      setCountdown(45)
      setResendDisabled(true)
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Registration failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  /* ────────── STEP 2 (CITIZEN): VERIFY OTP INLINE ────────── */
  const handleOtpPaste = (index, e) => {
    e.preventDefault()
    const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6)
    if (!pasted) return
    const next = [...otpDigits]
    const start = pasted.length === 6 ? 0 : index
    for (let idx = 0; idx < pasted.length && start + idx < 6; idx++) {
      next[start + idx] = pasted[idx]
    }
    setOtpDigits(next)
    const focusEl = document.getElementById(`reg-otp-${Math.min(start + pasted.length, 5)}`)
    if (focusEl) focusEl.focus()
  }

  const handleOtpDigitChange = (index, val) => {
    const clean = val.replace(/\D/g, '')
    if (clean.length > 1) {
      const pasted = clean.slice(0, 6).split('')
      const next = [...otpDigits]
      pasted.forEach((ch, idx) => {
        if (index + idx < 6) next[index + idx] = ch
      })
      setOtpDigits(next)
      return
    }
    const next = [...otpDigits]
    next[index] = clean
    setOtpDigits(next)
    if (clean && index < 5) {
      const el = document.getElementById(`reg-otp-${index + 1}`)
      if (el) el.focus()
    }
  }

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      const el = document.getElementById(`reg-otp-${index - 1}`)
      if (el) el.focus()
    }
  }

  const handleVerifyOtp = async e => {
    e.preventDefault()
    setOtpError('')
    const code = otpDigits.join('')
    if (code.length !== 6) return setOtpError('Please enter the full 6-digit verification code.')

    setOtpLoading(true)
    try {
      const res = await api.post('/api/auth/verify-otp', {
        email: formData.email.trim().toLowerCase(),
        otp: code,
      })

      // Authenticate user in localStorage / authContext
      if (res.data?.token && res.data?.user) {
        authLogin(res.data.token, res.data.user)
      }

      // Move directly to Step 3: Location / City setup
      setStep(3)
    } catch (err) {
      setOtpError(err.response?.data?.message || 'OTP verification failed. Please check the code.')
    } finally {
      setOtpLoading(false)
    }
  }

  const handleResendOtp = async () => {
    setOtpError('')
    setResendDisabled(true)
    setCountdown(45)
    try {
      await api.post('/api/auth/resend-otp', { email: formData.email.trim().toLowerCase() })
    } catch (err) {
      setOtpError(err.response?.data?.message || 'Failed to resend verification OTP.')
      setResendDisabled(false)
      setCountdown(0)
    }
  }

  /* ────────── STEP 3 (CITIZEN): LOCATION SELECTION ────────── */
  const handleCitizenLocationSubmit = async e => {
    e.preventDefault()
    setError('')
    if (!formData.municipality) {
      return setError('Please select your municipal corporation or town.')
    }
    if (!formData.streetAddress.trim()) {
      return setError('Street address / House number is mandatory.')
    }
    if (!formData.locality.trim()) {
      return setError('Locality / cities is mandatory.')
    }
    if (!formData.pincode.trim() || !/^[0-9]{6}$/.test(formData.pincode.trim())) {
      return setError('Please enter a valid 6-digit postal Pincode.')
    }

    setLoading(true)
    try {
      const fullAddress = [
        formData.streetAddress.trim(),
        formData.locality.trim(),
        `PIN: ${formData.pincode.trim()}`
      ].filter(Boolean).join(', ')

      const res = await api.patch('/api/auth/jurisdiction', {
        municipality: formData.municipality,
        homeAddress: {
          text: fullAddress,
          lat: homePin?.[0] || null,
          lng: homePin?.[1] || null,
        }
      })

      if (res.data?.user) {
        updateUser(res.data.user)
      }
      navigate('/citizen', { replace: true })
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to set municipal location.')
    } finally {
      setLoading(false)
    }
  }

  /* ────────── STEP 3 (CITIZEN): REQUEST NEW CITY ────────── */
  const handleCityRequestSubmit = async e => {
    e.preventDefault()
    setReqError('')
    setReqSuccess('')
    if (!reqCity.trim()) return setReqError('Please enter the city or town name.')
    if (!reqState) return setReqError('Please select a state.')

    setReqLoading(true)
    try {
      const res = await api.post('/api/city-requests', {
        cityName: reqCity.trim(),
        name: reqCity.trim(),
        state: reqState,
      })
      setReqSuccess(res.data?.message || 'Your city request has been recorded!')
      updateUser({ jurisdictionStatus: 'pending_expansion' })
      setTimeout(() => {
        navigate('/citizen/expansion-waitlist', { replace: true })
      }, 1400)
    } catch (err) {
      setReqError(err.response?.data?.message || 'Failed to submit city request.')
    } finally {
      setReqLoading(false)
    }
  }

  /* ────────── STAFF SUBMIT (ORIGINAL STEP 2) ────────── */
  const handleStaffSubmit = async e => {
    e.preventDefault()
    setError('')

    if (!formData.municipality) return setError('Please select your municipality.')
    if (!formData.department) return setError('Please select your department.')
    if (!formData.employeeId.trim()) return setError('Employee ID is required.')

    setLoading(true)
    try {
      let rawPhone = formData.phone.trim().replace(/[\s-]/g, '')
      const formattedPhone = `+91${rawPhone}`

      const fd = new FormData()
      fd.append('name', formData.name.trim())
      fd.append('email', formData.email.trim().toLowerCase())
      fd.append('password', formData.password)
      fd.append('phone', formattedPhone)
      fd.append('municipality', formData.municipality)
      fd.append('role', 'staff')
      fd.append('department', formData.department)
      fd.append('employeeId', formData.employeeId.trim())
      fd.append('designation', formData.designation.trim() || 'Staff Officer')
      fd.append('acceptTerms', String(formData.acceptTerms))
      fd.append('ageConfirmed', String(formData.ageConfirmed))
      if (photoFile) fd.append('photo', photoFile)

      await api.post('/api/auth/register', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      // Staff redirects to /verify-otp page like before
      navigate('/verify-otp', {
        state: {
          email: formData.email.trim().toLowerCase(),
          role: 'staff',
          phone: formattedPhone,
        }
      })
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Staff registration failed.')
    } finally {
      setLoading(false)
    }
  }

  const mapCenter = selectedMuni?.centroid ? [selectedMuni.centroid.lat, selectedMuni.centroid.lng] : [31.326, 75.5762]
  const passStrength = getPasswordStrength(formData.password)
  const stepsList = role === 'citizen' ? CITIZEN_STEPS : STAFF_STEPS

  return (
    <div
      className="min-h-screen flex font-body relative overflow-x-hidden selection:bg-[#E65100] selection:text-white"
      style={{ background: 'linear-gradient(135deg, #050B18 0%, #08172E 50%, #0B2545 100%)' }}
    >
      <div className="absolute top-0 left-0 w-96 h-96 rounded-full pointer-events-none opacity-40 blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(230,81,0,0.25) 0%, transparent 70%)' }} />
      <div className="absolute bottom-0 right-0 w-[500px] h-[500px] rounded-full pointer-events-none opacity-30 blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(0,135,90,0.18) 0%, transparent 70%)' }} />
      <div className="absolute inset-0 opacity-[0.035] pointer-events-none"
        style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '32px 32px' }} />

      {/* ═══ LEFT PANEL ═══ */}
      <div className="hidden lg:flex lg:w-[42%] xl:w-[38%] flex-col justify-between p-12 lg:p-14 relative flex-shrink-0">
        <div className="absolute left-0 top-0 bottom-0 w-1 flex flex-col">
          <div className="flex-1 bg-[#E65100]" />
          <div className="flex-1 bg-white/20" />
          <div className="flex-1 bg-[#00875A]" />
        </div>

        <div className="relative">
          <Link to="/" className="inline-flex items-center gap-3 group">
            <div className="w-11 h-11 rounded-2xl flex items-center justify-center text-white transition-transform group-hover:scale-105"
              style={{ background: 'linear-gradient(135deg,#E65100,#FF7A00)', boxShadow: '0 6px 20px rgba(230,81,0,0.45)' }}>
              <span style={{ fontFamily: 'serif', fontSize: '20px' }}>N</span>
            </div>
            <div>
              <p className="font-display font-black text-white text-xl tracking-tight">Nivaran</p>
              <p className="text-[10px] text-white/50 tracking-wider uppercase font-semibold">Indian Civic Redressal</p>
            </div>
          </Link>
        </div>

        <div className="relative space-y-6 max-w-md my-auto py-8">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full backdrop-blur-md"
            style={{ background: 'rgba(0,135,90,0.15)', border: '1px solid rgba(0,135,90,0.35)' }}>
            <div className="w-1.5 h-1.5 rounded-full bg-[#4ade80] animate-pulse" />
            <span className="text-[10px] font-black uppercase tracking-widest text-[#4ade80]">
              Statutory Citizen Registry
            </span>
          </div>

          <h1 className="font-display font-black text-white leading-[1.15]"
            style={{ fontSize: 'clamp(2rem, 3.2vw, 2.75rem)' }}>
            Empower your city.
            <br />
            <span style={{ background: 'linear-gradient(90deg,#FF7A00,#FFA040,#FFD080)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
              Register your account.
            </span>
          </h1>

          <p className="text-sm text-slate-300/80 leading-relaxed">
            {role === 'citizen'
              ? 'Complete identity details, verify with instant email OTP, and select or request your municipal town.'
              : 'Authorized municipal staff portal. Link your official department credentials for grievance redressal.'}
          </p>

          <div className="space-y-3 pt-2">
            {stepsList.map((t, idx) => (
              <div key={t} className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0 font-mono font-black text-[11px]"
                  style={{
                    background: step > idx + 1 ? '#00875A' : step === idx + 1 ? 'rgba(230,81,0,0.2)' : 'rgba(255,255,255,0.05)',
                    border: step === idx + 1 ? '1px solid rgba(230,81,0,0.5)' : '1px solid rgba(255,255,255,0.1)',
                    color: step === idx + 1 ? '#FF9533' : 'white',
                  }}>
                  {step > idx + 1 ? <Check size={12} /> : `0${idx + 1}`}
                </div>
                <span className="text-xs font-medium text-slate-300/80">{t}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative pt-6 border-t border-white/10 flex items-center gap-2.5">
          <ShieldCheck size={16} className="text-[#4ade80] shrink-0" />
          <p className="text-[11px] text-slate-400/90 leading-tight">
            Legally backed by the <strong className="text-slate-300 font-semibold">Municipal SLA & Accountability Framework</strong>
          </p>
        </div>
      </div>

      {/* ═══ RIGHT FORM PANEL ═══ */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-8 lg:py-12 overflow-y-auto relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 240, damping: 24 }}
          className="w-full max-w-[500px]"
        >
          {/* Step Pill */}
          <div className="flex items-center justify-between gap-3 mb-3 px-2">
            <span className="text-xs font-bold uppercase tracking-wider text-white/60">
              Step {step} of {stepsList.length}
            </span>
            <div className="flex items-center gap-2">
              {stepsList.map((s, i) => {
                const n = i + 1
                const done = step > n
                const active = step === n
                return (
                  <div key={s} className="flex items-center gap-1.5">
                    <div
                      className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black transition-all"
                      style={{
                        background: done ? '#00875A' : active ? '#E65100' : 'rgba(255,255,255,0.1)',
                        color: done || active ? 'white' : 'rgba(255,255,255,0.4)',
                        boxShadow: active ? '0 0 10px rgba(230,81,0,0.5)' : 'none',
                      }}
                    >
                      {done ? <Check size={11} /> : n}
                    </div>
                    <span className="text-[11px] font-bold tracking-wide"
                      style={{ color: active ? '#FF9533' : done ? '#4ade80' : 'rgba(255,255,255,0.4)' }}>
                      {s}
                    </span>
                    {i < stepsList.length - 1 && <span className="w-4 h-px bg-white/20 mx-1" />}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Elevated Form Card */}
          <div className="rounded-3xl overflow-hidden relative shadow-2xl bg-white"
            style={{ boxShadow: '0 24px 60px -12px rgba(0, 0, 0, 0.45)' }}>
            <div className="h-[3.5px] flex">
              <div className="flex-1" style={{ background: 'linear-gradient(90deg,#E65100,#FF7A00)' }} />
              <div className="w-12 bg-white/60" />
              <div className="flex-1 bg-[#00875A]" />
            </div>

            <div className="p-6 sm:p-7">
              {/* Header */}
              <div className="flex items-start justify-between pb-4 mb-4 border-b border-slate-100">
                <div>
                  <h2 className="font-display font-black text-slate-900 text-xl tracking-tight">
                    {role === 'citizen' ? 'Citizen Registration' : 'Municipal Staff Registration'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 font-medium">
                    {role === 'citizen'
                      ? step === 1 ? 'Step 1: Personal Details' : step === 2 ? 'Step 2: Instant Email OTP Verification' : 'Step 3: Select or Request Your City'
                      : step === 1 ? 'Step 1: Officer Identity' : 'Step 2: Department & Designation'}
                  </p>
                </div>
                <div className="w-9 h-9 rounded-2xl flex items-center justify-center flex-shrink-0"
                  style={{ background: 'rgba(230,81,0,0.08)', border: '1px solid rgba(230,81,0,0.18)' }}>
                  <FileBadge size={16} style={{ color: '#E65100' }} />
                </div>
              </div>

              {/* Role selector (Only in step 1) */}
              {step === 1 && (
                <div className="p-1 rounded-2xl grid grid-cols-2 gap-1 mb-4"
                  style={{ background: 'rgba(11,37,69,0.06)', border: '1px solid rgba(11,37,69,0.08)' }}>
                  {[
                    { key: 'citizen', icon: User, label: 'Citizen' },
                    { key: 'staff', icon: Building2, label: 'Municipal Staff' },
                  ].map(({ key, icon: Icon, label }) => (
                    <button key={key} type="button"
                      onClick={() => { setRole(key); setStep(1); setError('') }}
                      className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition-all"
                      style={role === key ? {
                        background: 'linear-gradient(135deg,#E65100,#FF7A00)',
                        color: 'white',
                        boxShadow: '0 4px 12px rgba(230,81,0,0.35)',
                      } : { color: 'rgba(11,37,69,0.45)' }}>
                      <Icon size={12} />{label}
                    </button>
                  ))}
                </div>
              )}

              {/* Error Alert */}
              <AnimatePresence>
                {error && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }} className="overflow-hidden mb-4">
                    <div className="flex items-start gap-2 p-3 rounded-2xl text-xs bg-red-50 border border-red-200 text-red-600">
                      <AlertCircle size={14} className="shrink-0 mt-0.5" />
                      <span className="font-medium">{error}</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ══════════ CITIZEN STEP 1 & STAFF STEP 1 ══════════ */}
              {step === 1 && (
                <form onSubmit={handleStep1Submit} className="space-y-3.5">
                  <Field label="Full Legal Name *" hint="Official Name">
                    <Input icon={User} name="name" type="text" value={formData.name}
                      onChange={handleChange} required placeholder="Harpreet Singh Dhillon" />
                  </Field>

                  <Field label="Email Address *" hint={<span style={{ color: '#00875A' }}>OTP Sent Here</span>}>
                    <Input icon={Mail} name="email" type="email" value={formData.email}
                      onChange={handleChange} required placeholder="harpreet@domain.com" />
                  </Field>

                  <Field label="Mobile Phone Number *" hint={<span className="font-bold text-[#E65100]">Mandatory</span>}>
                    <div className="flex gap-2">
                      <div className="flex items-center px-3 rounded-2xl text-xs font-mono font-bold flex-shrink-0 text-[#0B2545]/75 bg-slate-100 border border-slate-200">
                        🇮🇳 +91
                      </div>
                      <div className="flex-1">
                        <Input icon={Phone} name="phone" type="tel" maxLength={10}
                          value={formData.phone} onChange={handleChange} required placeholder="9876543210" />
                      </div>
                    </div>
                  </Field>

                  <Field label="Create Password *" hint="Min 8 characters">
                    <div className="relative">
                      <div className="absolute left-3.5 inset-y-0 flex items-center pointer-events-none">
                        <Lock size={14} className="text-gray-300" />
                      </div>
                      <input name="password" type={showPass ? 'text' : 'password'}
                        value={formData.password} onChange={handleChange}
                        required minLength={8} placeholder="••••••••"
                        className="w-full pl-10 pr-11 py-3 rounded-2xl text-sm font-medium text-[#0B2545] transition-all duration-200 focus:outline-none"
                        style={{ background: 'rgba(11,37,69,0.04)', border: '1.5px solid rgba(11,37,69,0.1)' }}
                        onFocus={e => { e.target.style.borderColor = '#E65100'; e.target.style.background = '#fff' }}
                        onBlur={e => { e.target.style.borderColor = 'rgba(11,37,69,0.1)'; e.target.style.background = 'rgba(11,37,69,0.04)' }}
                      />
                      <button type="button" onClick={() => setShowPass(p => !p)}
                        className="absolute right-3.5 inset-y-0 flex items-center text-gray-400 hover:text-gray-600">
                        {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>

                    {formData.password && (
                      <div className="pt-1 space-y-1">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="text-gray-400">Password strength:</span>
                          <span className="font-bold uppercase text-[9px]" style={{ color: passStrength.color }}>
                            {passStrength.label}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-gray-100 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: passStrength.width, background: passStrength.color }}
                          />
                        </div>
                        <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-[10px] font-medium">
                          {[
                            ['length', '8+ chars'],
                            ['upper', 'A-Z'],
                            ['lower', 'a-z'],
                            ['number', '0-9'],
                            ['special', 'Special (!@#)'],
                          ].map(([key, text]) => (
                            <span
                              key={key}
                              className={passStrength.checks?.[key] ? 'text-emerald-600 font-bold' : 'text-gray-400'}
                            >
                              {passStrength.checks?.[key] ? '✓' : '○'} {text}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </Field>

                  <Field
                    label={role === 'staff' ? 'Profile Photo *' : 'Profile Photo (Optional)'}
                    hint="JPEG or PNG, max 5 MB"
                  >
                    <div className="flex items-center gap-3">
                      {photoPreview ? (
                        <img
                          src={photoPreview}
                          alt="Profile preview"
                          className="w-12 h-12 rounded-full object-cover border border-slate-200 flex-shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 text-xs font-bold flex-shrink-0">
                          Photo
                        </div>
                      )}
                      <input
                        type="file"
                        accept="image/jpeg,image/jpg,image/png,image/webp"
                        onChange={(e) => {
                          const file = e.target.files?.[0] || null
                          setPhotoFile(file)
                          setPhotoPreview(file ? URL.createObjectURL(file) : null)
                        }}
                        className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-slate-100 file:text-[#0B2545] hover:file:bg-slate-200 cursor-pointer"
                      />
                    </div>
                  </Field>

                  {/* Phase 8c: Mandatory Privacy/Terms consent & 18+ age confirmation */}
                  <div className="space-y-2 pt-1">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        name="acceptTerms"
                        checked={formData.acceptTerms}
                        onChange={handleChange}
                        required
                        className="mt-0.5 rounded flex-shrink-0"
                        style={{ accentColor: '#E65100' }}
                      />
                      <span className="text-[11px] text-slate-600 leading-relaxed">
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

                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        name="ageConfirmed"
                        checked={formData.ageConfirmed}
                        onChange={handleChange}
                        required
                        className="mt-0.5 rounded flex-shrink-0"
                        style={{ accentColor: '#E65100' }}
                      />
                      <span className="text-[11px] text-slate-600 leading-relaxed">
                        I am <strong>18 years or older</strong>.
                      </span>
                    </label>
                  </div>

                  <button type="submit" disabled={loading}
                    className="w-full py-3.5 rounded-2xl font-black text-sm text-white flex items-center justify-center gap-2 transition-all hover:scale-[1.01] active:scale-[0.99] mt-2 disabled:opacity-60"
                    style={{ background: 'linear-gradient(135deg,#E65100,#FF7A00)', boxShadow: '0 6px 20px rgba(230,81,0,0.35)' }}>
                    {loading ? (
                      <><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Sending OTP…</>
                    ) : (
                      <>
                        <span>{role === 'citizen' ? 'Verify with OTP' : 'Continue to Department Details'}</span>
                        <ArrowRight size={14} />
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* ══════════ CITIZEN STEP 2: INLINE OTP VERIFICATION ══════════ */}
              {step === 2 && role === 'citizen' && (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-2xl bg-orange-50/70 border border-orange-200/60 text-xs text-slate-700">
                    <p className="font-bold text-[#E65100]">OTP Dispatched</p>
                    <p className="mt-0.5 text-slate-500">
                      We sent a 6-digit verification code to <strong className="text-slate-800">{formData.email}</strong>.
                    </p>
                  </div>

                  <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <div>
                      <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 mb-2 text-center">
                        Enter 6-Digit Code
                      </label>
                      <div className="flex justify-center gap-2 sm:gap-2.5">
                        {otpDigits.map((digit, i) => (
                          <input
                            key={i}
                            id={`reg-otp-${i}`}
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            value={digit}
                            onChange={e => handleOtpDigitChange(i, e.target.value)}
                            onPaste={e => handleOtpPaste(i, e)}
                            onKeyDown={e => handleOtpKeyDown(i, e.target.value ? e : e)}
                            className="w-10 h-12 sm:w-11 sm:h-12 text-center text-lg font-black font-mono rounded-xl border border-slate-200 bg-slate-50 text-[#0B2545] focus:outline-none focus:border-[#E65100] focus:ring-2 focus:ring-orange-100 transition"
                          />
                        ))}
                      </div>
                    </div>

                    {otpError && (
                      <div className="flex items-center gap-1.5 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-600 font-medium">
                        <AlertCircle size={14} className="shrink-0" />
                        <span>{otpError}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-xs text-slate-500 px-1">
                      <span className="flex items-center gap-1">
                        <Clock size={12} />
                        Expires in: <strong className="text-[#E65100]">{countdown}s</strong>
                      </span>
                      <button
                        type="button"
                        onClick={handleResendOtp}
                        disabled={resendDisabled}
                        className="font-bold text-[#E65100] hover:underline disabled:opacity-40 flex items-center gap-1"
                      >
                        <RefreshCw size={11} /> Resend OTP
                      </button>
                    </div>

                    <div className="flex gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => { setStep(1); setError('') }}
                        className="px-4 py-3 rounded-2xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition"
                      >
                        <ArrowLeft size={13} />
                      </button>
                      <button
                        type="submit"
                        disabled={otpLoading || otpDigits.join('').length !== 6}
                        className="flex-1 py-3.5 rounded-2xl font-black text-sm text-white flex items-center justify-center gap-2 transition-all hover:scale-[1.01] disabled:opacity-50"
                        style={{ background: 'linear-gradient(135deg,#E65100,#FF7A00)', boxShadow: '0 6px 20px rgba(230,81,0,0.35)' }}
                      >
                        {otpLoading ? (
                          <><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Verifying…</>
                        ) : (
                          <><span>Verify & Continue to Location</span><ArrowRight size={14} /></>
                        )}
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* ══════════ CITIZEN STEP 3: MUNICIPALITY SELECTION OR REQUEST ══════════ */}
              {step === 3 && role === 'citizen' && (
                <div className="space-y-4">
                  {/* Sub-tabs */}
                  <div className="flex rounded-xl bg-slate-100 p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => setLocPanel('live')}
                      className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${locPanel === 'live' ? 'bg-white text-[#E65100] shadow-sm' : 'text-slate-500'
                        }`}
                    >
                      <Building2 size={13} /> Choose Live City
                    </button>
                    <button
                      type="button"
                      onClick={() => setLocPanel('request')}
                      className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${locPanel === 'request' ? 'bg-white text-[#E65100] shadow-sm' : 'text-slate-500'
                        }`}
                    >
                      <Globe size={13} /> My City is Not Listed
                    </button>
                  </div>

                  {/* Panel A: Live City & Address */}
                  {locPanel === 'live' && (
                    <form onSubmit={handleCitizenLocationSubmit} className="space-y-3.5">
                      <Field label="Municipal Corporation / ULB *" hint="Covered Cities">
                        <Select name="municipality" value={formData.municipality} onChange={handleChange} required>
                          <option value="">— Select Your Municipality —</option>
                          {municipalities.map(m => (
                            <option key={m._id} value={m._id}>
                              {m.name}{m.nameLocal ? ` (${m.nameLocal})` : ''} — {m.state}
                            </option>
                          ))}
                        </Select>
                      </Field>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Field label="Locality / Mohalla / cities *" hint="cities Area">
                          <Input name="locality" type="text" required value={formData.locality}
                            onChange={handleChange} placeholder="e.g. Model Town / cities 12" />
                        </Field>
                        <Field label="Postal PIN Code *" hint="6 Digits">
                          <Input name="pincode" type="text" maxLength={6} required value={formData.pincode}
                            onChange={handleChange} placeholder="144001" />
                        </Field>
                      </div>

                      <Field label="Street / House Address *" hint="Residential">
                        <Input name="streetAddress" type="text" required value={formData.streetAddress}
                          onChange={handleChange} placeholder="H.No 142, Street 3" />
                      </Field>

                      {/* Map Pin */}
                      {selectedMuni && (
                        <div className="space-y-1.5 pt-1">
                          <div className="flex items-center justify-between text-[11px] text-slate-600 font-bold">
                            <span className="flex items-center gap-1">
                              <MapPin size={12} className="text-[#E65100]" /> Tap map to pin neighborhood
                            </span>
                            {homePin && <span className="text-emerald-600 text-[10px]">✓ Pin Set</span>}
                          </div>
                          <div className="h-36 rounded-2xl overflow-hidden border border-slate-200">
                            <MapContainer center={homePin || mapCenter} zoom={13} style={{ height: '100%', width: '100%' }}>
                              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                              <PinMarker position={homePin} setPosition={setHomePin} />
                            </MapContainer>
                          </div>
                        </div>
                      )}

                      <button type="submit" disabled={loading}
                        className="w-full py-3.5 rounded-2xl font-black text-sm text-white flex items-center justify-center gap-2 transition-all hover:scale-[1.01] active:scale-[0.99] mt-2 disabled:opacity-60"
                        style={{ background: 'linear-gradient(135deg,#E65100,#FF7A00)', boxShadow: '0 6px 20px rgba(230,81,0,0.35)' }}>
                        {loading ? (
                          <><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Setting Up…</>
                        ) : (
                          <><span>Save & Open Dashboard</span><ArrowRight size={14} /></>
                        )}
                      </button>
                    </form>
                  )}

                  {/* Panel B: Request Your City (Linked directly to verified user) */}
                  {locPanel === 'request' && (
                    <form onSubmit={handleCityRequestSubmit} className="space-y-3.5">
                      <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/70 text-xs text-amber-900 leading-relaxed">
                        <p className="font-bold">🏙️ City Expansion Request</p>
                        <p className="mt-0.5 text-amber-800">
                          Because your email is already verified, this single request is linked directly to your account. You can log in anytime to track rollout status!
                        </p>
                      </div>

                      <Field label="City / Town Name *" hint="Required">
                        <Input name="reqCity" type="text" required value={reqCity}
                          onChange={e => setReqCity(e.target.value)} placeholder="e.g. Abohar, Moga, Fazilka" />
                      </Field>

                      <Field label="State / Union Territory *" hint="Priority Region">
                        <Select value={reqState} onChange={e => setReqState(e.target.value)} required>
                          {INDIAN_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                        </Select>
                      </Field>

                      {reqSuccess && (
                        <div className="flex items-center gap-1.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 font-semibold">
                          <CheckCircle2 size={15} /> <span>{reqSuccess}</span>
                        </div>
                      )}

                      {reqError && (
                        <div className="flex items-center gap-1.5 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-600 font-medium">
                          <AlertCircle size={15} /> <span>{reqError}</span>
                        </div>
                      )}

                      <button type="submit" disabled={reqLoading}
                        className="w-full py-3.5 rounded-2xl font-black text-sm text-white flex items-center justify-center gap-2 transition-all hover:scale-[1.01] active:scale-[0.99] mt-2 disabled:opacity-60"
                        style={{ background: 'linear-gradient(135deg,#E65100,#FF7A00)', boxShadow: '0 6px 20px rgba(230,81,0,0.35)' }}>
                        {reqLoading ? (
                          <><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Submitting…</>
                        ) : (
                          <><span>Submit City Request</span><Send size={14} /></>
                        )}
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* ══════════ STAFF STEP 2 (ORIGINAL FLOW PRESERVED) ══════════ */}
              {step === 2 && role === 'staff' && (
                <form onSubmit={handleStaffSubmit} className="space-y-3.5">
                  <Field label="Municipal Corporation / ULB *" hint="Posting City">
                    <Select name="municipality" value={formData.municipality} onChange={handleChange} required>
                      <option value="">— Select Municipal Body —</option>
                      {municipalities.map(m => (
                        <option key={m._id} value={m._id}>
                          {m.name}{m.nameLocal ? ` (${m.nameLocal})` : ''} — {m.state}
                        </option>
                      ))}
                    </Select>
                  </Field>

                  <Field label="Official Municipal Department *">
                    <Select name="department" value={formData.department} onChange={handleChange} required>
                      <option value="">— Choose Department —</option>
                      {departments.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
                    </Select>
                  </Field>

                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Employee ID *">
                      <Input name="employeeId" type="text" value={formData.employeeId}
                        onChange={handleChange} required placeholder="EMP-1024" />
                    </Field>
                    <Field label="Designation">
                      <Input name="designation" type="text" value={formData.designation}
                        onChange={handleChange} placeholder="Field Officer" />
                    </Field>
                  </div>

                  <div className="space-y-2 pt-1">
                    {[
                      { n: 'consentSms', t: 'I agree to receive automated grievance resolution updates, SMS OTPs, and field crew notices.' },
                      { n: 'declareJurisdiction', r: true, t: 'I declare my civic submissions pertain to the chosen municipal jurisdiction under the Municipal SLA & Accountability Framework.' },
                    ].map(({ n, r, t }) => (
                      <label key={n} className="flex items-start gap-2.5 cursor-pointer">
                        <input type="checkbox" name={n} checked={formData[n]} onChange={handleChange}
                          required={r} className="mt-0.5 rounded flex-shrink-0"
                          style={{ accentColor: '#E65100' }} />
                        <span className="text-[11px] text-gray-500 leading-relaxed">{t}</span>
                      </label>
                    ))}
                  </div>

                  <div className="flex gap-2.5 mt-2">
                    <button type="button" onClick={() => { setStep(1); setError('') }}
                      className="px-4 py-3 rounded-2xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition">
                      <ArrowLeft size={13} />
                    </button>
                    <button type="submit" disabled={loading}
                      className="flex-1 py-3.5 rounded-2xl font-black text-sm text-white flex items-center justify-center gap-2 transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60"
                      style={{ background: 'linear-gradient(135deg,#E65100,#FF7A00)', boxShadow: '0 6px 20px rgba(230,81,0,0.35)' }}>
                      {loading ? (
                        <><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Creating Staff Profile…</>
                      ) : (
                        <><span>Register & Verify OTP</span><ArrowRight size={14} /></>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {/* Footer Login & Legal Links */}
              <div className="text-center text-xs text-gray-400 mt-5 pt-4 border-t border-slate-100 space-y-2">
                <p>
                  Already registered with Nivaran?{' '}
                  <Link to="/login" className="font-black text-[#E65100] hover:underline">
                    Sign in here →
                  </Link>
                </p>
                <p className="text-[11px] flex items-center justify-center gap-3 flex-wrap">
                  <Link to="/privacy" className="hover:text-slate-600 underline">Privacy Policy</Link>
                  <span>·</span>
                  <Link to="/terms" className="hover:text-slate-600 underline">Terms of Use</Link>
                  <span>·</span>
                  <Link to="/contact" className="hover:text-slate-600 underline">Contact Us</Link>
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  )
}
