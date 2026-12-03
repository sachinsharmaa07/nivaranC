import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import CitizenNavbar from '../components/CitizenNavbar'
import AdminNavbar from '../components/AdminNavbar'
import StaffNavbar from '../components/StaffNavbar'
import UserAvatar from '../components/UserAvatar'
import api from '../utils/api'

function EyeIcon({ open }) {
  return open ? (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
    </svg>
  ) : (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
    </svg>
  )
}

function NavbarForRole({ role }) {
  if (role === 'citizen') return <CitizenNavbar />
  if (role === 'staff') return <StaffNavbar />
  return <AdminNavbar />
}

const PORTAL_THEMES = {
  citizen: {
    label: 'Citizen Portal',
    gradient: 'from-[#0B2545] via-[#163861] to-[#1E4976]',
    accentPill: 'bg-[#E65100] text-white border-[#E65100]',
    pageBg: 'bg-[#FAF8F5]',
  },
  staff: {
    label: 'Field Staff Portal',
    gradient: 'from-[#0284C7] via-[#0EA5E9] to-[#38BDF8]',
    accentPill: 'bg-white/20 text-white border-white/30',
    pageBg: 'bg-[#F0F9FF]',
  },
  admin: {
    label: 'Municipal Admin Portal',
    gradient: 'from-[#0B2545] via-[#1C3557] to-[#284B78]',
    accentPill: 'bg-white/15 text-white border-white/20',
    pageBg: 'bg-[#F8FAFC]',
  },
}

function roleBadgeClass(role) {
  const map = {
    citizen: 'bg-jan-kalyan-green/10 text-jan-kalyan-green border border-jan-kalyan-green/30',
    staff: 'bg-blue-50 text-blue-700 border border-blue-200',
    admin: 'bg-sovereign-indigo/10 text-sovereign-indigo border border-sovereign-indigo/30',
    superadmin: 'bg-kesariya/10 text-kesariya border border-kesariya/30',
  }
  return map[role] || 'bg-gray-100 text-gray-600 border border-gray-200'
}

function applicationStatusBadge(status) {
  const map = {
    pending: 'bg-yellow-50 text-yellow-700 border border-yellow-200',
    approved: 'bg-jan-kalyan-green/10 text-jan-kalyan-green border border-jan-kalyan-green/30',
    rejected: 'bg-terracotta-alert/10 text-terracotta-alert border border-terracotta-alert/30',
  }
  return map[status] || 'bg-gray-100 text-gray-600'
}

function formatDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })
}

function Spinner() {
  return (
    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin inline-block" />
  )
}

export default function Profile() {
  const { user: authUser, login, updateUser } = useAuth()

  const [profile, setProfile] = useState(null)
  const [fetchLoading, setFetchLoading] = useState(true)
  const [fetchError, setFetchError] = useState('')

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [homeAddressText, setHomeAddressText] = useState('')
  const [infoSaving, setInfoSaving] = useState(false)
  const [infoSuccess, setInfoSuccess] = useState('')
  const [infoError, setInfoError] = useState('')

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [pwSaving, setPwSaving] = useState(false)
  const [pwSuccess, setPwSuccess] = useState('')
  const [pwError, setPwError] = useState('')

  // Profile photo state
  const [photoUploading, setPhotoUploading] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const [photoPreview, setPhotoPreview] = useState(null)
  const fileInputRef = useRef(null)

  useEffect(() => {
    const fetchProfile = async () => {
      setFetchLoading(true)
      setFetchError('')
      try {
        const res = await api.get('/api/users/me')
        setProfile(res.data)
        setName(res.data.name || '')
        setPhone(res.data.phone || '')
        setHomeAddressText(res.data.homeAddress?.text || '')
        setPhotoPreview(res.data.profilePhoto || null)
      } catch (err) {
        setFetchError(err.message || 'Failed to load profile')
      } finally {
        setFetchLoading(false)
      }
    }
    fetchProfile()
  }, [])

  const handleInfoSubmit = async (e) => {
    e.preventDefault()
    setInfoError('')
    setInfoSuccess('')

    if (!name.trim() || name.trim().length < 2) {
      setInfoError('Name must be at least 2 characters')
      return
    }

    if (phone && phone.trim() !== '' && !/^\+91[0-9]{10}$/.test(phone.trim())) {
      setInfoError('Invalid phone format. Use +91XXXXXXXXXX')
      return
    }

    setInfoSaving(true)
    try {
      const payload = { name: name.trim(), phone: phone.trim() }
      if (authUser?.role === 'citizen') {
        payload.homeAddress = { text: homeAddressText.trim(), lat: profile?.homeAddress?.lat || null, lng: profile?.homeAddress?.lng || null }
      }
      const res = await api.patch('/api/users/me', payload)
      setProfile((prev) => ({ ...prev, ...res.data.user }))
      setInfoSuccess('Profile updated successfully')

      const token = localStorage.getItem('token')
      const updatedUserData = {
        ...authUser,
        name: res.data.user.name,
        phone: res.data.user.phone,
      }
      if (updateUser) {
        updateUser(updatedUserData)
      } else {
        login(token, updatedUserData)
      }
    } catch (err) {
      setInfoError(err.message || 'Failed to update profile')
    } finally {
      setInfoSaving(false)
    }
  }

  const handlePasswordSubmit = async (e) => {
    e.preventDefault()
    setPwError('')
    setPwSuccess('')

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPwError('All password fields are required')
      return
    }

    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters')
      return
    }

    if (newPassword !== confirmPassword) {
      setPwError('New password and confirm password do not match')
      return
    }

    setPwSaving(true)
    try {
      const res = await api.post('/api/users/me/change-password', {
        currentPassword,
        newPassword,
      })
      setPwSuccess('Password changed successfully. Your session has been refreshed.')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')

      const token = res.data.token
      const storedUser = JSON.parse(localStorage.getItem('user') || '{}')
      login(token, storedUser)
    } catch (err) {
      setPwError(err.message || 'Failed to change password')
    } finally {
      setPwSaving(false)
    }
  }

  const handlePhotoFileChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    setPhotoError('')

    // Client-side validation
    if (!['image/jpeg', 'image/jpg', 'image/png'].includes(file.type)) {
      setPhotoError('Only JPEG and PNG images are allowed')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError('Image must be smaller than 5MB')
      return
    }

    // Show local preview immediately
    const localUrl = URL.createObjectURL(file)
    setPhotoPreview(localUrl)

    // Upload
    setPhotoUploading(true)
    try {
      const formData = new FormData()
      formData.append('photo', file)
      const res = await api.post('/api/users/me/photo', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      const uploadedUrl = res.data.profilePhoto
      setPhotoPreview(uploadedUrl)
      setProfile((prev) => ({ ...prev, profilePhoto: uploadedUrl }))

      // Persist to auth context so navbar also updates
      if (updateUser) {
        updateUser({ ...authUser, profilePhoto: uploadedUrl })
      }
    } catch (err) {
      setPhotoError(err.message || 'Failed to upload photo')
      setPhotoPreview(profile?.profilePhoto || null)
    } finally {
      setPhotoUploading(false)
      // Reset input so same file can be reselected
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handlePhotoRemove = async () => {
    setPhotoError('')
    setPhotoUploading(true)
    try {
      await api.delete('/api/users/me/photo')
      setPhotoPreview(null)
      setProfile((prev) => ({ ...prev, profilePhoto: null }))
      if (updateUser) {
        updateUser({ ...authUser, profilePhoto: null })
      }
    } catch (err) {
      setPhotoError(err.message || 'Failed to remove photo')
    } finally {
      setPhotoUploading(false)
    }
  }

  const role = authUser?.role || 'citizen'
  const theme = PORTAL_THEMES[role] || PORTAL_THEMES.citizen

  if (fetchLoading) {
    return (
      <div className="page-shell">
        <NavbarForRole role={role} />
        <div className="min-h-[60vh] flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-4 border-sovereign-indigo border-t-transparent rounded-full animate-spin" />
            <p className="text-gray-500 text-sm">Loading profile…</p>
          </div>
        </div>
      </div>
    )
  }

  if (fetchError) {
    return (
      <div className="page-shell">
        <NavbarForRole role={role} />
        <div className="page-content">
          <div className="alert-error">{fetchError}</div>
        </div>
      </div>
    )
  }

  return (
    <div className={`min-h-screen flex flex-col ${theme.pageBg}`}>
      <NavbarForRole role={role} />

      <main className="page-content space-y-6">
        {/* Portal-Themed Profile Banner */}
        <div className={`rounded-3xl bg-gradient-to-r ${theme.gradient} text-white p-6 sm:p-8 shadow-lg relative overflow-hidden`}>
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[10px] font-mono uppercase tracking-widest mb-2">
                {theme.label}
              </span>
              <h1 className="font-display font-black text-2xl sm:text-3xl tracking-tight">
                {profile?.name || authUser?.name || 'My Profile'}
              </h1>
              <p className="text-white/80 text-xs sm:text-sm mt-1">
                {profile?.email}
                {profile?.municipality?.name ? ` · ${profile.municipality.name}` : ''}
                {profile?.department?.name ? ` · ${profile.department.name}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-center">
              <span className="px-3 py-1.5 rounded-xl bg-white/15 border border-white/20 text-xs font-bold uppercase tracking-wider">
                {role}
              </span>
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 flex flex-col gap-6">

            {/* Section A: Personal Information */}
            <div className="card-nivaran p-6">
              {/* Avatar + photo upload */}
              <div className="flex items-start gap-5 mb-6">
                <div className="relative group flex-shrink-0">
                    <UserAvatar
                    src={photoPreview || profile?.profilePhoto || authUser?.profilePhoto}
                    name={profile?.name || authUser?.name || 'User'}
                    size={72}
                  />
                      {/* Overlay on hover */}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={photoUploading}
                    className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center cursor-pointer"
                    title="Change photo"
                  >
                    {photoUploading ? (
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    )}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/jpg,image/png"
                    className="hidden"
                    onChange={handlePhotoFileChange}
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <h2 className="font-display font-bold text-sovereign-indigo text-lg leading-tight truncate">{profile?.name}</h2>
                  <p className="text-gray-500 text-sm truncate">{profile?.email}</p>
                  <div className="flex items-center gap-2 mt-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={photoUploading}
                      className="text-xs text-sovereign-indigo hover:underline disabled:opacity-50"
                    >
                      {photoUploading ? 'Uploading…' : 'Change photo'}
                    </button>
                    {photoPreview && !photoUploading && (
                      <>
                        <span className="text-gray-300">·</span>
                        <button
                          type="button"
                          onClick={handlePhotoRemove}
                          className="text-xs text-terracotta-alert hover:underline"
                        >
                          Remove
                        </button>
                      </>
                    )}
                  </div>
                  {photoError && (
                    <p className="text-xs text-terracotta-alert mt-1">{photoError}</p>
                  )}
                  <p className="text-[11px] text-gray-400 mt-1">JPG or PNG · max 5 MB</p>
                </div>
              </div>

              <form onSubmit={handleInfoSubmit} className="flex flex-col gap-4">
                <div>
                  <label htmlFor="profile-name" className="label-nivaran">Full Name</label>
                  <input
                    id="profile-name"
                    type="text"
                    className="input-nivaran"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    disabled={infoSaving}
                  />
                </div>

                <div>
                  <label htmlFor="profile-email" className="label-nivaran">Email Address</label>
                  <input
                    id="profile-email"
                    type="email"
                    className="input-nivaran bg-gray-50 cursor-not-allowed"
                    value={profile?.email || ''}
                    readOnly
                    disabled
                  />
                  <p className="text-xs text-gray-400 mt-1">Email cannot be changed</p>
                </div>

                <div>
                  <label htmlFor="profile-phone" className="label-nivaran">Phone Number</label>
                  <input
                    id="profile-phone"
                    type="tel"
                    className="input-nivaran"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91XXXXXXXXXX"
                    autoComplete="tel"
                    disabled={infoSaving}
                  />
                  <p className="text-xs text-gray-400 mt-1">Format: +91 followed by 10 digits</p>
                </div>

                {role === 'citizen' && (
                  <div>
                    <label htmlFor="profile-address" className="label-nivaran">Home Address</label>
                    <input
                      id="profile-address"
                      type="text"
                      className="input-nivaran"
                      value={homeAddressText}
                      onChange={(e) => setHomeAddressText(e.target.value)}
                      placeholder="Your home address"
                      autoComplete="street-address"
                      disabled={infoSaving}
                    />
                  </div>
                )}

                {infoError && <div className="alert-error">{infoError}</div>}
                {infoSuccess && <div className="alert-success">{infoSuccess}</div>}

                <div>
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={infoSaving}
                  >
                    {infoSaving ? <Spinner /> : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>

            {/* Section C: Password & Security */}
            <div className="card-nivaran p-6">
              <h2 className="font-display font-bold text-sovereign-indigo text-base mb-4">Password &amp; Security</h2>

              <form onSubmit={handlePasswordSubmit} className="flex flex-col gap-4">
                <div>
                  <label htmlFor="current-password" className="label-nivaran">Current Password</label>
                  <div className="relative">
                    <input
                      id="current-password"
                      type={showCurrent ? 'text' : 'password'}
                      className="input-nivaran pr-10"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      autoComplete="current-password"
                      disabled={pwSaving}
                    />
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition"
                      onClick={() => setShowCurrent((v) => !v)}
                      tabIndex={-1}
                    >
                      <EyeIcon open={showCurrent} />
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="new-password" className="label-nivaran">New Password</label>
                  <div className="relative">
                    <input
                      id="new-password"
                      type={showNew ? 'text' : 'password'}
                      className="input-nivaran pr-10"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      autoComplete="new-password"
                      disabled={pwSaving}
                    />
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition"
                      onClick={() => setShowNew((v) => !v)}
                      tabIndex={-1}
                    >
                      <EyeIcon open={showNew} />
                    </button>
                  </div>
                  <p className="text-xs text-gray-400 mt-1">Minimum 8 characters</p>
                </div>

                <div>
                  <label htmlFor="confirm-password" className="label-nivaran">Confirm New Password</label>
                  <div className="relative">
                    <input
                      id="confirm-password"
                      type={showConfirm ? 'text' : 'password'}
                      className="input-nivaran pr-10"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      disabled={pwSaving}
                    />
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition"
                      onClick={() => setShowConfirm((v) => !v)}
                      tabIndex={-1}
                    >
                      <EyeIcon open={showConfirm} />
                    </button>
                  </div>
                  {confirmPassword && newPassword !== confirmPassword && (
                    <p className="text-xs text-terracotta-alert mt-1">Passwords do not match</p>
                  )}
                </div>

                {pwError && <div className="alert-error">{pwError}</div>}
                {pwSuccess && <div className="alert-success">{pwSuccess}</div>}

                <div>
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={pwSaving || (confirmPassword.length > 0 && newPassword !== confirmPassword)}
                  >
                    {pwSaving ? <Spinner /> : 'Change Password'}
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Section B: Account Details (sidebar) */}
          <div className="flex flex-col gap-4">
            <div className="card-nivaran p-5">
              <h2 className="font-display font-bold text-sovereign-indigo text-base mb-4">Account Details</h2>

              <dl className="flex flex-col gap-3 text-sm">
                <div>
                  <dt className="text-gray-400 text-xs uppercase tracking-wider font-semibold mb-0.5">Role</dt>
                  <dd>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full capitalize ${roleBadgeClass(role)}`}>
                      {role}
                    </span>
                    {profile?.isPrimaryAdmin && (
                      <span className="ml-2 text-xs font-semibold px-2 py-0.5 rounded-full bg-kesariya/10 text-kesariya border border-kesariya/30">
                        Primary Admin
                      </span>
                    )}
                    {role === 'superadmin' && (
                      <span className="ml-2 text-xs font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                        Global
                      </span>
                    )}
                  </dd>
                </div>

                {profile?.municipality && (
                  <div>
                    <dt className="text-gray-400 text-xs uppercase tracking-wider font-semibold mb-0.5">Municipality</dt>
                    <dd className="text-gray-700 font-medium">
                      {profile.municipality?.name || '—'}
                    </dd>
                  </div>
                )}

                {(profile?.city || profile?.state) && (
                  <div>
                    <dt className="text-gray-400 text-xs uppercase tracking-wider font-semibold mb-0.5">Location</dt>
                    <dd className="text-gray-700">
                      {[profile.city, profile.state].filter(Boolean).join(', ')}
                    </dd>
                  </div>
                )}

                {role === 'staff' && profile?.department && (
                  <div>
                    <dt className="text-gray-400 text-xs uppercase tracking-wider font-semibold mb-0.5">Department</dt>
                    <dd className="text-gray-700 font-medium">
                      {profile.department?.name || '—'}
                    </dd>
                  </div>
                )}

                {role === 'staff' && profile?.designation && (
                  <div>
                    <dt className="text-gray-400 text-xs uppercase tracking-wider font-semibold mb-0.5">Designation</dt>
                    <dd className="text-gray-700">{profile.designation}</dd>
                  </div>
                )}

                {role === 'staff' && profile?.employeeId && (
                  <div>
                    <dt className="text-gray-400 text-xs uppercase tracking-wider font-semibold mb-0.5">Employee ID</dt>
                    <dd className="text-gray-700 font-mono text-xs">{profile.employeeId}</dd>
                  </div>
                )}

                {role === 'staff' && profile?.applicationStatus && (
                  <div>
                    <dt className="text-gray-400 text-xs uppercase tracking-wider font-semibold mb-0.5">Application Status</dt>
                    <dd>
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full capitalize ${applicationStatusBadge(profile.applicationStatus)}`}>
                        {profile.applicationStatus}
                      </span>
                    </dd>
                  </div>
                )}

                <div>
                  <dt className="text-gray-400 text-xs uppercase tracking-wider font-semibold mb-0.5">Member Since</dt>
                  <dd className="text-gray-700 text-xs">{formatDate(profile?.createdAt)}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
