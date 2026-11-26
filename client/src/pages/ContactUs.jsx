import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Mail,
  Phone,
  MapPin,
  Clock,
  Send,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Building2,
  FileText,
  ShieldCheck,
  ArrowRight,
  MessageSquare,
  Sparkles,
  Headphones,
  Landmark,
  Scale
} from 'lucide-react'
import api from '../utils/api'
import PublicNavbar from '../components/PublicNavbar'
import { useAuth } from '../context/AuthContext'
import { getRoleDashboard, getRoleDisplayName } from '../utils/roleUtils'

const INQUIRY_CATEGORIES = [
  { value: 'general', label: 'General Civic Question' },
  { value: 'grievance_help', label: 'Grievance / Ticket Assistance' },
  { value: 'ulb_partnership', label: 'Municipal Onboarding & ULB Liaison' },
  { value: 'rti_inquiry', label: 'Right to Service (RTS) Statutory Query' },
  { value: 'technical_issue', label: 'Portal Bug / Technical Support' },
  { value: 'press_media', label: 'Press & Institutional Inquiries' },
]

export default function Contact() {
  const { user, isAuthenticated } = useAuth()
  const [scrolled, setScrolled] = useState(false)

  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    subject: '',
    category: 'general',
    message: '',
    municipality: user?.municipality?._id || user?.municipality || '',
  })

  const [municipalities, setMunicipalities] = useState([])
  const [submitting, setSubmitting] = useState(false)
  const [successData, setSuccessData] = useState(null)
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // Auto-fill user details if logged in
  useEffect(() => {
    if (user) {
      setFormData((prev) => ({
        ...prev,
        name: prev.name || user.name || '',
        email: prev.email || user.email || '',
        phone: prev.phone || user.phone || '',
        municipality: prev.municipality || user.municipality?._id || user.municipality || '',
      }))
    }
  }, [user])

  // Fetch municipalities list for optional dropdown
  useEffect(() => {
    api
      .get('/api/municipalities')
      .then((res) => {
        setMunicipalities(res.data?.municipalities || [])
      })
      .catch(() => {})
  }, [])

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setSubmitting(true)

    try {
      const res = await api.post('/api/contact', formData)
      setSuccessData({
        ticketNumber: res.data?.ticketNumber,
        message: res.data?.message || 'Your inquiry has been successfully transmitted to the Super Administration.',
      })
      setFormData({
        name: user?.name || '',
        email: user?.email || '',
        phone: user?.phone || '',
        subject: '',
        category: 'general',
        message: '',
        municipality: '',
      })
    } catch (err) {
      setErrorMsg(err.response?.data?.message || err.message || 'Failed to transmit message. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const userPortalPath = user ? getRoleDashboard(user.role) : '/citizen'

  return (
    <div className="min-h-screen font-body text-slate-800 bg-[#F5F3EF] selection:bg-[#E65100]/20 selection:text-[#E65100]">
      <PublicNavbar />

      {/* ── HEADER INTRO ── */}
      <section className="relative pt-36 pb-12 sm:pt-44 sm:pb-16 overflow-hidden border-b border-slate-200/80">
        <div className="absolute inset-0 pointer-events-none opacity-40 bg-[radial-gradient(#CBD5E1_1px,transparent_1px)] [background-size:24px_24px]" />
        <div className="absolute -top-32 right-10 w-96 h-96 rounded-full bg-orange-100/60 blur-3xl pointer-events-none" />

        <div className="relative mx-auto max-w-4xl px-5 sm:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-orange-50 border border-orange-200/80 text-xs font-bold uppercase tracking-widest text-[#E65100] mb-4 shadow-sm"
          >
            <Headphones size={13} className="text-[#E65100]" />
            <span>Public Liaison & Inquiries</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="font-display text-4xl sm:text-5xl font-black text-slate-900 tracking-tight leading-tight"
          >
            Connect directly with the{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#E65100] via-[#FF7A00] to-amber-600">
              Nivaran Super Administration.
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mt-4 max-w-xl mx-auto text-sm sm:text-base text-slate-600 leading-relaxed"
          >
            Whether you are a citizen needing grievance guidance, an Urban Local Body exploring onboarding, or a journalist reviewing statutory transparency records, our nodal desk responds directly.
          </motion.p>
        </div>
      </section>

      {/* ── MAIN CONTENT (FORM + INFO DESK) ── */}
      <section className="py-16 sm:py-24 px-5 sm:px-8 max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-12 gap-10 sm:gap-12 items-start">

          {/* ── LEFT: CONTACT DETAILS & FAQ PILLS ── */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-3xl border border-slate-200/90 p-7 shadow-sm space-y-6">
              <div className="pb-4 border-b border-slate-100">
                <span className="text-xs font-mono font-bold text-[#E65100] uppercase tracking-wider">
                  Nodal Headquarters
                </span>
                <h3 className="font-display text-xl font-bold text-slate-900 mt-1">
                  Apex Municipal Governance Center
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Department of Local Government, Punjab Civil Secretariat
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-orange-50 text-[#E65100] flex items-center justify-center shrink-0">
                    <MapPin size={17} />
                  </div>
                  <div className="text-xs sm:text-sm">
                    <p className="font-bold text-slate-900">Secretariat Address</p>
                    <p className="text-slate-500 leading-relaxed mt-0.5">
                      Sector 9, Chandigarh, 160009 <br />
                      Punjab Civil Secretariat II
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                    <Mail size={17} />
                  </div>
                  <div className="text-xs sm:text-sm">
                    <p className="font-bold text-slate-900">Direct Inbound Email</p>
                    <a
                      href="mailto:contact@nivaran.punjab.gov.in"
                      className="text-[#E65100] font-medium hover:underline block mt-0.5"
                    >
                      contact@nivaran.punjab.gov.in
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <Phone size={17} />
                  </div>
                  <div className="text-xs sm:text-sm">
                    <p className="font-bold text-slate-900">RTS Commission Helpline</p>
                    <p className="text-slate-500 font-mono mt-0.5">1800-180-2011 (Toll-Free, 9 AM - 6 PM)</p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                    <Clock size={17} />
                  </div>
                  <div className="text-xs sm:text-sm">
                    <p className="font-bold text-slate-900">Response Window</p>
                    <p className="text-slate-500 mt-0.5">
                      Queries acknowledged within 4 hours; official statutory answers dispatched within 24 hours.
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span className="flex items-center gap-1.5 font-bold text-emerald-700">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  SuperAdmin Desk Live
                </span>
                <span className="font-mono text-[11px] text-slate-400">RTS Punjab 2011</span>
              </div>
            </div>

            {/* Quick guidance box */}
            <div className="rounded-2xl border border-slate-200/80 bg-white/70 backdrop-blur-sm p-6 shadow-sm space-y-3">
              <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <HelpCircle size={16} className="text-[#E65100]" />
                <span>Looking to report a civic issue?</span>
              </h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                If you have a road hazard, broken street light, water contamination, or sewer spill, file an actionable geo-verified report directly on our portal rather than an inquiry here.
              </p>
              <Link
                to={isAuthenticated() ? '/citizen/report' : '/register'}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E65100] hover:underline pt-1"
              >
                <span>{isAuthenticated() ? 'File a Geo-Report' : 'Register Citizen Account'}</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          </div>

          {/* ── RIGHT: INTERACTIVE CONTACT FORM ── */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl bg-white border border-slate-200/90 p-7 sm:p-9 shadow-sm">
              <div className="pb-5 mb-6 border-b border-slate-100">
                <span className="text-xs font-mono font-bold text-[#E65100] uppercase tracking-wider">
                  Secure Electronic Dispatch
                </span>
                <h2 className="font-display text-2xl font-black text-slate-900 mt-0.5">
                  Transmit an Official Inquiry
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Transmitted directly to the Super Admin console with email response tracking.
                </p>
              </div>

              {/* Success Notification Banner */}
              <AnimatePresence>
                {successData && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="mb-6 p-5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                      <h4 className="font-bold text-sm">Transmission Confirmed</h4>
                    </div>
                    <p className="text-xs text-emerald-700 leading-relaxed">
                      {successData.message}
                    </p>
                    {successData.ticketNumber && (
                      <p className="text-[11px] font-mono text-emerald-600 bg-emerald-100/70 px-2.5 py-1 rounded-lg inline-block">
                        Inquiry Reference ID: {successData.ticketNumber}
                      </p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Error Notification Banner */}
              <AnimatePresence>
                {errorMsg && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 flex items-start gap-2.5 text-xs"
                  >
                    <AlertCircle size={16} className="text-red-500 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Your Full Name *
                    </label>
                    <input
                      type="text"
                      name="name"
                      required
                      value={formData.name}
                      onChange={handleChange}
                      placeholder="e.g. Jaspreet Kaur"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-sm focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Email Address * <span className="text-[10px] text-slate-400 font-normal">(For SuperAdmin Reply)</span>
                    </label>
                    <input
                      type="email"
                      name="email"
                      required
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="jaspreet@domain.com"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-sm focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Phone Number <span className="text-[10px] text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="tel"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="+91 98765 43210"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-sm focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Inquiry Category *
                    </label>
                    <select
                      name="category"
                      value={formData.category}
                      onChange={handleChange}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-sm focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition cursor-pointer"
                    >
                      {INQUIRY_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Subject Line *
                    </label>
                    <input
                      type="text"
                      name="subject"
                      required
                      maxLength={180}
                      value={formData.subject}
                      onChange={handleChange}
                      placeholder="e.g. Query regarding Phagwara ward boundary resolution"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-sm focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Associated Municipality <span className="text-[10px] text-slate-400 font-normal">(If applicable)</span>
                  </label>
                  <select
                    name="municipality"
                    value={formData.municipality}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-sm focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition cursor-pointer"
                  >
                    <option value="">— Select Municipality (Optional) —</option>
                    {municipalities.map((m) => (
                      <option key={m._id} value={m._id}>
                        {m.name} ({m.state})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Detailed Message / Question *
                    </label>
                    <span className="text-[11px] text-slate-400">{formData.message.length} / 5000 chars</span>
                  </div>
                  <textarea
                    name="message"
                    required
                    rows={5}
                    minLength={10}
                    maxLength={5000}
                    value={formData.message}
                    onChange={handleChange}
                    placeholder="Provide full context, including ticket numbers or municipal department references if applicable..."
                    className="w-full p-4 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-sm focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition leading-relaxed"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3.5 px-6 rounded-xl font-bold text-sm text-white flex items-center justify-center gap-2 transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 shadow-md"
                    style={{ background: 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)' }}
                  >
                    {submitting ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Transmitting to Super Admin…</span>
                      </>
                    ) : (
                      <>
                        <Send size={15} />
                        <span>Transmit Message to SuperAdmin</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="text-[11px] text-slate-400 text-center pt-2">
                  Transmissions are cryptographically signed and archived under the Nivaran Government Transparency Protocol.
                </p>
              </form>
            </div>
          </div>

        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="border-t border-slate-200 bg-slate-900 px-5 py-12 text-slate-400 sm:px-8 lg:px-10">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E65100] font-display font-black text-white">
              ਨ
            </div>
            <div>
              <span className="font-display text-lg font-bold text-white tracking-tight">
                Nivaran<span className="text-[#FF7A00]">.</span>
              </span>
              <p className="text-[11px] text-slate-400">
                National Civic Issue Reporting & Resolution Platform · Punjab RTS Act 2011
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-xs font-semibold">
            <Link to="/" className="hover:text-white transition">Home</Link>
            <Link to="/about" className="hover:text-white transition">About & Vision</Link>
            <Link to="/contact" className="text-amber-400 font-bold hover:text-white transition">Contact Us</Link>
            <Link to="/transparency" className="hover:text-white transition">Public Ledger</Link>
            <Link to="/login" className="hover:text-white transition">Sign In</Link>
          </div>

          <p className="text-xs text-slate-500 font-mono">
            Punjab RTS Act 2011 · Section 7 Compliant · © {new Date().getFullYear()} Nivaran
          </p>
        </div>
      </footer>
    </div>
  )
}
