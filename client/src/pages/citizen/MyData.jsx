import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  User, Phone, Mail, Download, Trash2, ShieldCheck,
  AlertTriangle, CheckCircle2, KeyRound, Save
} from 'lucide-react'
import api from '../../utils/api'
import { useAuth } from '../../context/AuthContext'
import CitizenNavbar from '../../components/CitizenNavbar'
import { LoadingState, ErrorState } from '../../components/FeedbackStates'

export default function MyData() {
  const { updateUser, logout } = useAuth()
  const navigate = useNavigate()

  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  // Rectification state
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [homeAddressText, setHomeAddressText] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileMsg, setProfileMsg] = useState('')
  const [profileErr, setProfileErr] = useState('')

  // Email change (OTP protected)
  const [newEmail, setNewEmail] = useState('')
  const [emailOtp, setEmailOtp] = useState('')
  const [emailOtpSent, setEmailOtpSent] = useState(false)
  const [emailBusy, setEmailBusy] = useState(false)
  const [emailMsg, setEmailMsg] = useState('')
  const [emailErr, setEmailErr] = useState('')

  // Data export
  const [exporting, setExporting] = useState(false)
  const [exportMsg, setExportMsg] = useState('')
  const [exportErr, setExportErr] = useState('')

  // Account deletion
  const [deleteOtp, setDeleteOtp] = useState('')
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [deleteOtpSent, setDeleteOtpSent] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteErr, setDeleteErr] = useState('')

  const loadProfile = () => {
    setLoading(true)
    setLoadError('')
    api
      .get('/api/me')
      .then((res) => {
        const u = res.data?.user
        setProfile(u)
        setName(u?.name || '')
        setPhone(u?.phone || '')
        setHomeAddressText(u?.homeAddress?.text || '')
      })
      .catch((err) => setLoadError(err.message || 'Failed to load profile details'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadProfile()
  }, [])

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    setProfileMsg('')
    setProfileErr('')
    setSavingProfile(true)
    try {
      const payload = {
        name: name.trim(),
        phone: phone.trim(),
        homeAddress: {
          ...(profile?.homeAddress || {}),
          text: homeAddressText.trim(),
        },
      }
      const res = await api.patch('/api/me', payload)
      if (res.data?.user) {
        setProfile(res.data.user)
        updateUser({
          name: res.data.user.name,
          phone: res.data.user.phone,
          homeAddress: res.data.user.homeAddress,
        })
      }
      setProfileMsg('Profile details updated.')
    } catch (err) {
      setProfileErr(err.message || 'Failed to save changes')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleSendEmailOtp = async () => {
    setEmailErr('')
    setEmailMsg('')
    if (!newEmail.trim()) return setEmailErr('Enter your new email address first.')
    setEmailBusy(true)
    try {
      await api.post('/api/me/otp', {
        purpose: 'change_email',
        newEmail: newEmail.trim().toLowerCase(),
      })
      setEmailOtpSent(true)
      setEmailMsg('6-digit confirmation OTP sent to the new email address.')
    } catch (err) {
      setEmailErr(err.message || 'Could not send email-change OTP')
    } finally {
      setEmailBusy(false)
    }
  }

  const handleConfirmEmailChange = async (e) => {
    e.preventDefault()
    setEmailErr('')
    setEmailMsg('')
    if (!emailOtp.trim()) return setEmailErr('Enter the 6-digit OTP sent to your new email.')
    setEmailBusy(true)
    try {
      const res = await api.patch('/api/me', {
        email: newEmail.trim().toLowerCase(),
        otp: emailOtp.trim(),
      })
      if (res.data?.user) {
        setProfile(res.data.user)
        updateUser({ email: res.data.user.email })
      }
      setEmailOtpSent(false)
      setNewEmail('')
      setEmailOtp('')
      setEmailMsg('Email address updated successfully.')
    } catch (err) {
      setEmailErr(err.message || 'Email update failed')
    } finally {
      setEmailBusy(false)
    }
  }

  const handleExport = async () => {
    setExportMsg('')
    setExportErr('')
    setExporting(true)
    try {
      const res = await api.get('/api/me/export')
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `nivaran-my-data-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      setExportMsg('Your personal data export has been downloaded.')
    } catch (err) {
      setExportErr(err.message || 'Failed to export personal data')
    } finally {
      setExporting(false)
    }
  }

  const handleSendDeleteOtp = async () => {
    setDeleteErr('')
    setDeleting(true)
    try {
      await api.post('/api/me/otp', { purpose: 'delete_account' })
      setDeleteOtpSent(true)
    } catch (err) {
      setDeleteErr(err.message || 'Failed to send confirmation OTP')
    } finally {
      setDeleting(false)
    }
  }

  const handleDeleteAccount = async (e) => {
    e.preventDefault()
    setDeleteErr('')
    if (!deleteOtp.trim()) return setDeleteErr('Enter your 6-digit confirmation OTP.')
    if (deleteConfirm.trim() !== 'DELETE') return setDeleteErr('Type DELETE exactly in the confirmation box.')
    setDeleting(true)
    try {
      await api.delete('/api/me', {
        data: {
          otp: deleteOtp.trim(),
          confirm: 'DELETE',
        },
      })
      logout()
      navigate('/', { replace: true })
    } catch (err) {
      setDeleteErr(err.message || 'Unable to delete account')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-slate-800 pb-16">
      <CitizenNavbar />

      <main className="pt-24 px-4 sm:px-6 max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="font-display font-black text-2xl sm:text-3xl text-[#0B2545]">
            My Data & Privacy Rights
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Review your consent record, correct profile details, download your personal data JSON, or anonymise your account.
          </p>
        </div>

        {loading && <LoadingState message="Loading your account data…" />}
        <ErrorState message={loadError} onRetry={loadProfile} />

        {!loading && !loadError && profile && (
          <div className="space-y-6">
            {/* Consent Summary */}
            <section className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 shadow-sm space-y-3">
              <div className="flex items-center gap-2.5">
                <ShieldCheck size={18} className="text-[#00875A]" />
                <h2 className="font-display font-bold text-base text-slate-900">Consent & Age Eligibility</h2>
              </div>
              <div className="grid sm:grid-cols-3 gap-3 text-xs bg-slate-50 rounded-2xl p-4 border border-slate-200">
                <div>
                  <span className="text-slate-500 block">Privacy & Terms Version</span>
                  <span className="font-mono font-bold text-slate-800">
                    v{profile.consent?.privacyVersion || '—'} / v{profile.consent?.termsVersion || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Accepted On</span>
                  <span className="font-semibold text-slate-800">
                    {profile.consent?.acceptedAt
                      ? new Date(profile.consent.acceptedAt).toLocaleDateString()
                      : 'Not recorded'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">18+ Confirmed</span>
                  <span className="font-bold text-[#00875A]">
                    {profile.ageConfirmed ? 'Yes' : 'No'}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-4 text-xs font-semibold text-[#E65100]">
                <Link to="/privacy" className="hover:underline">Privacy Policy</Link>
                <Link to="/terms" className="hover:underline">Terms of Use</Link>
                <Link to="/grievance" className="hover:underline">Grievance Officer</Link>
              </div>
            </section>

            {/* Profile Correction */}
            <section className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2.5">
                <User size={18} className="text-[#0B2545]" />
                <h2 className="font-display font-bold text-base text-slate-900">Correct Profile Details</h2>
              </div>

              {profileErr && <ErrorState message={profileErr} />}
              {profileMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2 font-medium">
                  <CheckCircle2 size={14} /> <span>{profileMsg}</span>
                </div>
              )}

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      maxLength={80}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#E65100]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Phone (+91XXXXXXXXXX)</label>
                    <div className="relative">
                      <Phone size={14} className="absolute left-3 top-3 text-slate-400" />
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+919876543210"
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#E65100]"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Home Address Note</label>
                  <input
                    type="text"
                    value={homeAddressText}
                    onChange={(e) => setHomeAddressText(e.target.value)}
                    maxLength={500}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#E65100]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B2545] hover:bg-[#173966] text-white text-xs font-bold disabled:opacity-50"
                >
                  <Save size={14} />
                  <span>{savingProfile ? 'Saving…' : 'Save Profile Changes'}</span>
                </button>
              </form>

              {/* OTP-verified email update */}
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <Mail size={14} className="text-[#E65100]" />
                  <span>Change Registered Email (Current: <span className="font-mono">{profile.email}</span>)</span>
                </div>

                {emailErr && <ErrorState message={emailErr} />}
                {emailMsg && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
                    {emailMsg}
                  </div>
                )}

                <form onSubmit={handleConfirmEmailChange} className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="new-email@example.com"
                    className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                  {!emailOtpSent ? (
                    <button
                      type="button"
                      onClick={handleSendEmailOtp}
                      disabled={emailBusy}
                      className="px-4 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-bold"
                    >
                      {emailBusy ? 'Sending…' : 'Send Email OTP'}
                    </button>
                  ) : (
                    <>
                      <input
                        type="text"
                        value={emailOtp}
                        onChange={(e) => setEmailOtp(e.target.value)}
                        placeholder="6-digit OTP"
                        maxLength={6}
                        className="w-32 px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                      />
                      <button
                        type="submit"
                        disabled={emailBusy}
                        className="px-4 py-2 rounded-xl bg-[#E65100] text-white text-xs font-bold"
                      >
                        {emailBusy ? 'Updating…' : 'Verify & Change'}
                      </button>
                    </>
                  )}
                </form>
              </div>
            </section>

            {/* Download My Data */}
            <section className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 shadow-sm space-y-3">
              <div className="flex items-center gap-2.5">
                <Download size={18} className="text-[#0284C7]" />
                <h2 className="font-display font-bold text-base text-slate-900">Download My Data</h2>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Download a JSON archive containing your profile, consent timestamps, submitted reports, status history, photo links, comments you wrote, and audit events about your account (limit: 3 downloads per day).
              </p>
              {exportErr && <ErrorState message={exportErr} />}
              {exportMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
                  {exportMsg}
                </div>
              )}
              <button
                type="button"
                onClick={handleExport}
                disabled={exporting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold disabled:opacity-50"
              >
                <Download size={14} />
                <span>{exporting ? 'Preparing JSON…' : 'Download my data'}</span>
              </button>
            </section>

            {/* Delete / Anonymise Account */}
            <section className="rounded-3xl bg-rose-50/60 border border-rose-200 p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2.5">
                <Trash2 size={18} className="text-rose-700" />
                <h2 className="font-display font-bold text-base text-rose-950">Delete My Account</h2>
              </div>

              <div className="rounded-2xl bg-white/80 border border-rose-200 p-4 text-xs text-rose-900 space-y-1.5 leading-relaxed">
                <p className="font-bold flex items-center gap-1.5">
                  <AlertTriangle size={14} className="text-rose-600" /> Permanent Account Erasure & Record Preservation
                </p>
                <p>
                  Deleting your account permanently removes your name, email, phone number, home address, login credentials, and uploaded report photos, and disconnects active sessions. <strong>Open civic reports stay intact and routed for the city</strong>, displayed under <em>&ldquo;Deleted user&rdquo;</em> with phone/email patterns scrubbed from free text.
                </p>
              </div>

              {deleteErr && <ErrorState message={deleteErr} />}

              {!deleteOtpSent ? (
                <button
                  type="button"
                  onClick={handleSendDeleteOtp}
                  disabled={deleting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold disabled:opacity-50"
                >
                  <KeyRound size={14} />
                  <span>{deleting ? 'Sending OTP…' : 'Step 1: Send Deletion Verification OTP'}</span>
                </button>
              ) : (
                <form onSubmit={handleDeleteAccount} className="space-y-3 max-w-md">
                  <p className="text-xs font-semibold text-rose-900">
                    An OTP was dispatched to your registered email. Enter it below and type <code className="bg-white px-1.5 py-0.5 rounded border border-rose-200">DELETE</code> to confirm.
                  </p>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={deleteOtp}
                      onChange={(e) => setDeleteOtp(e.target.value)}
                      placeholder="6-digit OTP"
                      maxLength={6}
                      required
                      className="px-3.5 py-2.5 rounded-xl border border-rose-300 bg-white text-sm font-mono"
                    />
                    <input
                      type="text"
                      value={deleteConfirm}
                      onChange={(e) => setDeleteConfirm(e.target.value)}
                      placeholder="Type DELETE"
                      required
                      className="px-3.5 py-2.5 rounded-xl border border-rose-300 bg-white text-sm font-mono"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={deleting}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold disabled:opacity-50"
                  >
                    <Trash2 size={14} />
                    <span>{deleting ? 'Anonymising Account…' : 'Delete my account permanently'}</span>
                  </button>
                </form>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  )
}
