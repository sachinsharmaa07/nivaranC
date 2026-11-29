import { useState, useEffect, useRef } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import NotificationBell from './NotificationBell'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Home, FileText, FolderOpen, MapPin, LogOut,
  ChevronDown, User, Menu, X, Shield
} from 'lucide-react'

const NAV_ITEMS = [
  { label: 'Home', labelHi: 'ਡੈਸ਼ਬੋਰਡ', path: '/citizen', end: true, icon: Home },
  { label: 'Report Issue', labelHi: 'ਰਿਪੋਰਟ', path: '/citizen/report', icon: FileText },
  { label: 'My Reports', labelHi: 'ਸ਼ਿਕਾਇਤਾਂ', path: '/citizen/reports', icon: FolderOpen },
  { label: 'Nearby Map', labelHi: 'ਨੇੜੇ', path: '/citizen/nearby', icon: MapPin },
]

function CitizenNavbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const userMenuRef = useRef(null)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 15)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  const initials = user?.name
    ? user.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
    : 'U'

  return (
    <>
      {/* Sovereign micro-ribbon at top */}
      <div className="fixed top-0 left-0 right-0 z-50 flex h-[3px] pointer-events-none">
        <div className="flex-1 bg-[#E65100]" />
        <div className="flex-1 bg-white" />
        <div className="flex-1 bg-[#00875A]" />
      </div>

      {/* Floating Pill Island Container in Light Theme */}
      <header className="fixed top-3.5 inset-x-0 z-40 flex justify-center px-3 sm:px-6 pointer-events-none">
        <div
          className={`pointer-events-auto flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-4 py-2 rounded-full transition-all duration-300 ${
            scrolled
              ? 'bg-white/95 backdrop-blur-2xl border border-slate-200/90 shadow-[0_16px_40px_rgba(15,23,42,0.12)]'
              : 'bg-white/85 backdrop-blur-xl border border-white/90 shadow-[0_10px_30px_rgba(15,23,42,0.07)]'
          }`}
          style={{
            maxWidth: '1040px',
            width: '100%',
          }}
        >
          {/* Brand Emblem */}
          <NavLink
            to="/"
            title="Return to Nivaran Homepage"
            className="flex items-center gap-2.5 group flex-shrink-0 pl-1"
          >
            <div className="relative flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#E65100] via-[#FF7A00] to-[#E65100] text-white font-bold text-sm shadow-md group-hover:scale-105 transition-transform border border-amber-300/40">
              <span className="font-display" style={{ fontFamily: 'serif' }}>ਨ</span>
              <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600 border border-white" />
              </span>
            </div>
            <div className="leading-none hidden sm:block">
              <span className="font-display font-extrabold text-[#0B2545] text-sm tracking-tight block">
                Nivaran<span className="text-orange-500">.</span>
              </span>
              <span className="text-[8px] text-[#E65100] font-mono font-bold tracking-widest uppercase block">
                CITIZEN
              </span>
            </div>
          </NavLink>

          {/* Center Navigation Pill Capsule (Light Theme Pill-in-pill style matching reference) */}
          <nav className="hidden md:flex items-center gap-1 bg-slate-100/90 p-1 rounded-full border border-slate-200/80 backdrop-blur-sm shadow-inner">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.end}
                className={({ isActive }) =>
                  `relative px-4 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all duration-200 flex items-center gap-1.5 ${
                    isActive
                      ? 'text-white bg-slate-900 shadow-[0_2px_8px_rgba(15,23,42,0.25)] font-bold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                  }`
                }
              >
                <span>{item.label}</span>
                {item.hasUnread && <UnreadBadge theme="citizen" />}
              </NavLink>
            ))}
          </nav>

          {/* Right Action Icons & User Capsule */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Notification Bell */}
            <div className="flex items-center text-slate-700">
              <NotificationBell />
            </div>

            {/* Vertical hairline divider */}
            <div className="h-5 w-px bg-slate-200 mx-0.5" />

            {/* User Profile Capsule / Dropdown */}
            <div className="relative" ref={userMenuRef}>
              <button
                onClick={() => setUserMenuOpen(v => !v)}
                className="flex items-center gap-2 p-1 sm:pr-2.5 rounded-full transition-all duration-200 hover:bg-slate-100 border border-transparent hover:border-slate-200"
                aria-label="User Account Menu"
              >
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[11px] font-bold flex-shrink-0 shadow-sm"
                  style={{ background: 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)' }}
                >
                  {initials}
                </div>
                <span className="hidden sm:inline text-xs font-semibold text-slate-800 max-w-[80px] truncate">
                  {user?.name?.split(' ')[0] || 'Citizen'}
                </span>
                <ChevronDown
                  size={12}
                  className={`hidden sm:block text-slate-400 transition-transform duration-200 ${
                    userMenuOpen ? 'rotate-180 text-slate-800' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {userMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.95 }}
                    transition={{ type: 'spring', stiffness: 450, damping: 30 }}
                    className="absolute right-0 top-full mt-2.5 w-60 rounded-2xl overflow-hidden z-50 bg-white/95 backdrop-blur-2xl border border-slate-200/90 shadow-[0_20px_50px_rgba(15,23,42,0.14)] text-slate-800"
                  >
                    {/* Profile header */}
                    <div className="px-4 py-3.5 border-b border-slate-100 bg-slate-50/80">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-xs shadow-sm"
                          style={{ background: 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)' }}
                        >
                          {initials}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">{user?.name || 'Citizen'}</p>
                          <p className="text-[10px] text-slate-500 truncate mt-0.5">{user?.email || ''}</p>
                        </div>
                      </div>
                      {user?.municipality?.name && (
                        <div className="mt-2.5 flex items-center gap-1.5 px-2 py-1 rounded-lg bg-orange-50 border border-orange-200/60">
                          <MapPin size={10} className="text-orange-600 flex-shrink-0" />
                          <span className="text-[10px] text-orange-800 font-semibold truncate">{user.municipality.name}</span>
                        </div>
                      )}
                    </div>

                    {/* Menu items */}
                    <div className="p-1.5 space-y-0.5">
                      <button
                        onClick={() => { setUserMenuOpen(false); navigate('/citizen') }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors font-medium text-left"
                      >
                        <User size={13} className="text-slate-400" />
                        Citizen Profile
                      </button>
                      <button
                        onClick={() => { setUserMenuOpen(false); navigate('/citizen/data') }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors font-medium text-left"
                      >
                        <Shield size={13} className="text-[#E65100]" />
                        My Data &amp; Privacy
                      </button>
                      <button
                        onClick={() => { setUserMenuOpen(false); navigate('/transparency') }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors font-medium text-left"
                      >
                        <Shield size={13} className="text-slate-400" />
                        Public Transparency Ledger
                      </button>
                      <button
                        onClick={() => { setUserMenuOpen(false); navigate('/') }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-orange-600 hover:text-orange-700 hover:bg-orange-50 transition-colors font-semibold text-left"
                      >
                        <Home size={13} />
                        Nivaran Main Page
                      </button>
                    </div>

                    <div className="p-1.5 border-t border-slate-100">
                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors text-left"
                      >
                        <LogOut size={13} />
                        Sign Out
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Mobile hamburger */}
            <button
              onClick={() => setMobileOpen(v => !v)}
              className="md:hidden p-1.5 rounded-full text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              aria-label="Toggle navigation"
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Mobile slide-down menu */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0, y: -10 }}
              animate={{ height: 'auto', opacity: 1, y: 0 }}
              exit={{ height: 0, opacity: 0, y: -10 }}
              transition={{ type: 'spring', stiffness: 350, damping: 30 }}
              className="pointer-events-auto absolute top-full mt-2 inset-x-4 max-w-sm mx-auto overflow-hidden rounded-2xl bg-white/95 backdrop-blur-2xl border border-slate-200/90 shadow-2xl p-3 space-y-1 md:hidden"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                        isActive
                          ? 'text-white bg-slate-900 shadow-sm'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <div className="flex items-center gap-2.5">
                          <Icon size={14} className={isActive ? 'text-white' : 'text-slate-400'} />
                          <span>{item.label}</span>
                        </div>
                        <span className={`text-[10px] ${isActive ? 'text-slate-300' : 'text-slate-400'}`}>
                          {item.labelHi}
                        </span>
                      </>
                    )}
                  </NavLink>
                )
              })}
              <div className="pt-2 border-t border-slate-100 space-y-1">
                <NavLink
                  to="/citizen/data"
                  onClick={() => setMobileOpen(false)}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  <Shield size={14} className="text-[#E65100]" />
                  My Data &amp; Privacy
                </NavLink>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
                >
                  <LogOut size={14} />
                  Sign Out
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Spacer: enough room so page content below doesn't hide behind the floating pill */}
      <div className="h-16" />
    </>
  )
}

export default CitizenNavbar
