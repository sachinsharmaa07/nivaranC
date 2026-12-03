import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Globe, Clock, Users, CheckCircle2, AlertCircle,
  ArrowRight, MapPin, RefreshCw, Zap, Building2
} from 'lucide-react'
import api from '../../utils/api'
import { useAuth } from '../../context/AuthContext'
import CitizenNavbar from '../../components/CitizenNavbar'

const STATUS_CONFIG = {
  open: {
    label: 'Citizen Demand',
    description: 'Collecting signatures. When we hit the threshold, our team reaches out to your Urban Local Body.',
    color: '#0284C7',
    bg: '#EFF6FF',
    border: '#BFDBFE',
    icon: Users,
  },
  planned: {
    label: 'Rollout Scheduled',
    description: 'Your city has been approved! Our team is working with the municipal body to onboard your city.',
    color: '#D97706',
    bg: '#FFFBEB',
    border: '#FDE68A',
    icon: Clock,
  },
  added: {
    label: 'Live on Nivaran 🎉',
    description: 'Your city is now live! You can switch to it and start using all civic services.',
    color: '#059669',
    bg: '#ECFDF5',
    border: '#A7F3D0',
    icon: CheckCircle2,
  },
  dismissed: {
    label: 'Request Closed',
    description: 'This request was reviewed and closed. You can try requesting another city or choose a live city.',
    color: '#64748B',
    bg: '#F8FAFC',
    border: '#E2E8F0',
    icon: AlertCircle,
  },
}

export default function ExpansionWaitlist() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    // Redirect active citizens to dashboard
    if (user?.jurisdictionStatus === 'active' && user?.municipality) {
      navigate('/citizen', { replace: true })
      return
    }
    fetchStatus()
  }, [user, navigate])

  const fetchStatus = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get('/api/city-requests/my-status')
      setData(res.data)
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load your request status.')
    } finally {
      setLoading(false)
    }
  }

  const cfg = data ? (STATUS_CONFIG[data.cityRequest?.status] || STATUS_CONFIG.open) : null
  const StatusIcon = cfg?.icon || Globe

  return (
    <div className="min-h-screen font-body" style={{ background: '#F5F3EF' }}>
      <CitizenNavbar />

      <div className="max-w-xl mx-auto px-4 py-10">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-4"
            style={{ background: 'rgba(230,81,0,0.1)' }}>
            <Globe size={28} style={{ color: '#E65100' }} />
          </div>
          <h2 className="text-2xl font-black text-slate-800">Your City Request</h2>
          <p className="mt-2 text-slate-500 text-sm">
            We're tracking citizen demand for your city. Here's the latest status.
          </p>
        </motion.div>

        {loading && (
          <div className="flex flex-col items-center gap-3 py-16">
            <div className="w-8 h-8 border-4 border-orange-400 border-t-transparent rounded-full animate-spin" />
            <p className="text-slate-400 text-sm">Loading your request…</p>
          </div>
        )}

        {!loading && error && (
          <div className="bg-white rounded-2xl border border-red-100 p-6 text-center">
            <AlertCircle size={28} className="mx-auto mb-3 text-red-400" />
            <p className="text-slate-600 text-sm">{error}</p>
            <button onClick={fetchStatus}
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors">
              <RefreshCw size={14} /> Retry
            </button>
          </div>
        )}

        {!loading && !error && !data?.cityRequest && (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
            <Building2 size={32} className="mx-auto mb-3 text-slate-300" />
            <p className="text-slate-600 font-medium">No city request found on your account.</p>
            <p className="text-slate-400 text-sm mt-1">
              Head to jurisdiction setup to pick or request your city.
            </p>
            <button onClick={() => navigate('/jurisdiction-setup')}
              className="mt-5 inline-flex items-center gap-2 text-sm font-bold px-5 py-2.5 rounded-xl text-white transition-all hover:scale-[1.02]"
              style={{ background: 'linear-gradient(135deg,#E65100,#FF7A00)' }}>
              <MapPin size={15} /> Set Up Location
            </button>
          </div>
        )}

        {!loading && !error && data?.cityRequest && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
            {/* City name card */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm mb-4">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}>
                  <StatusIcon size={22} style={{ color: cfg.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-black text-slate-800 text-lg leading-tight">
                    {data.cityRequest.displayName || data.cityRequest.name}
                  </h3>
                  <p className="text-sm text-slate-500">{data.cityRequest.state}</p>
                  <span className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-full text-xs font-bold"
                    style={{ background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}` }}>
                    <span className="w-1.5 h-1.5 rounded-full" style={{ background: cfg.color }} />
                    {cfg.label}
                  </span>
                </div>
              </div>

              <p className="mt-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-4">
                {cfg.description}
              </p>
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="bg-white rounded-xl border border-slate-200 p-4 text-center">
                <p className="text-2xl font-black text-slate-800">{data.cityRequest.requestCount || 1}</p>
                <p className="text-xs text-slate-500 mt-0.5 flex items-center justify-center gap-1">
                  <Users size={11} /> Citizens Requesting
                </p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-4 text-center">
                <p className="text-2xl font-black" style={{ color: '#E65100' }}>
                  {data.cityRequest.status === 'added' ? '✓' : data.cityRequest.status === 'planned' ? '~90' : '180+'}
                </p>
                <p className="text-xs text-slate-500 mt-0.5 flex items-center justify-center gap-1">
                  <Clock size={11} />
                  {data.cityRequest.status === 'added' ? 'Now Live!' : data.cityRequest.status === 'planned' ? 'Days to Launch' : 'Days Est.'}
                </p>
              </div>
            </div>

            {/* CTA if city went live */}
            {data.cityRequest.status === 'added' && (
              <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}
                className="rounded-2xl p-5 mb-4 text-center"
                style={{ background: 'linear-gradient(135deg,rgba(5,150,105,0.08),rgba(5,150,105,0.15))', border: '1px solid #A7F3D0' }}>
                <Zap size={22} className="mx-auto mb-2" style={{ color: '#059669' }} />
                <p className="font-bold text-slate-800">Your city just went live!</p>
                <p className="text-sm text-slate-500 mt-1">Head to jurisdiction setup to activate your account.</p>
                <button onClick={() => navigate('/jurisdiction-setup')}
                  className="mt-4 inline-flex items-center gap-2 text-sm font-bold px-5 py-2.5 rounded-xl text-white transition-all hover:scale-[1.02]"
                  style={{ background: 'linear-gradient(135deg,#059669,#10b981)' }}>
                  <CheckCircle2 size={15} /> Activate Now
                </button>
              </motion.div>
            )}

            {/* Switch city link */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-700">Want to use a different city?</p>
                <p className="text-xs text-slate-400 mt-0.5">Pick a live municipality to access civic services now.</p>
              </div>
              <button onClick={() => navigate('/jurisdiction-setup')}
                className="flex items-center gap-1 text-sm font-bold px-3 py-2 rounded-lg transition-colors hover:bg-slate-50 flex-shrink-0"
                style={{ color: '#E65100' }}>
                Switch <ArrowRight size={14} />
              </button>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  )
}
