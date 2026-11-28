import { NavLink, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import NotificationBell from './NotificationBell'
import UserAvatar from './UserAvatar'
import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Building2, BarChart3, Map, Ticket, AlertTriangle,
  Users2, Network, LogOut, ChevronDown, Radio,
  Shield, ExternalLink, Menu, X, ChevronRight, Sparkles, User
} from 'lucide-react'
import api from '../utils/api'

const NAV_ITEMS = [
  { name: 'Dashboard',   path: '/admin',              end: true,  icon: Building2 },
  { name: 'Analytics',   path: '/admin/analytics',                icon: BarChart3 },
  { name: 'Live Map',    path: '/admin/map',                      icon: Map },
  { name: 'Tickets',     path: '/admin/tickets',                  icon: Ticket },
  { name: 'Disputes',    path: '/admin/disputes',                 icon: AlertTriangle },
  { name: 'Staff',       path: '/admin/staff',                    icon: Users2 },
  { name: 'Departments', path: '/admin/departments',              icon: Network },
]

export default function AdminNavbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  
  const [pendingCount, setPendingCount] = useState(0)
  const [profileOpen, setProfileOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const [isVisible, setIsVisible] = useState(true)

  const lastScrollY = useRef(0)
  const profileRef = useRef(null)

  // Smart scroll behavior: hides on scroll down (mobile/tablet), always accessible on scroll up
  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY
      setIsScrolled(currentScrollY > 10)

      if (currentScrollY > 150 && currentScrollY > lastScrollY.current + 10) {
        setIsVisible(false)
        setProfileOpen(false)
      } else if (currentScrollY < lastScrollY.current - 5 || currentScrollY <= 40) {
        setIsVisible(true)
      }

      lastScrollY.current = currentScrollY
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // Close profile dropdown on outside click
  useEffect(() => {
    const handler = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // Close menus on route change
  useEffect(() => {
    setMobileMenuOpen(false)
    setProfileOpen(false)
  }, [location.pathname])

  // Prevent background body scroll when mobile drawer is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }
    return () => {
      document.body.style.overflow = 'unset'
    }
  }, [mobileMenuOpen])

  useEffect(() => {
    const fetchPendingCount = async () => {
      try {
        const res = await api.get('/api/staff/applications?status=pending&limit=1')
        setPendingCount(res.data.total || 0)
      } catch (err) {
        // silent
      }
    }
    fetchPendingCount()
  }, [location.pathname])

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  return (
    <>
      {/* ── TOP ANCHOR / FIXED FLOATING SHELL ── */}
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isVisible ? 'translate-y-0 opacity-100' : '-translate-y-28 opacity-0 pointer-events-none'
        } ${isScrolled ? 'pt-2 sm:pt-2.5' : 'pt-2 sm:pt-3'}`}
      >
        <div className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-6">
          {/* ── FLOATING PILL CAPSULE ── */}
          <div
            className={`relative w-full rounded-2xl sm:rounded-full transition-all duration-300 ${
              isScrolled
                ? 'shadow-[0_16px_40px_-10px_rgba(28,53,87,0.18),0_0_0_1px_rgba(28,53,87,0.08)]'
                : 'shadow-[0_10px_30px_-8px_rgba(28,53,87,0.1),0_0_0_1px_rgba(28,53,87,0.06)]'
            }`}
            style={{
              background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.94) 0%, rgba(248, 250, 252, 0.96) 100%)',
              backdropFilter: 'blur(20px) saturate(190%)',
              WebkitBackdropFilter: 'blur(20px) saturate(190%)',
            }}
          >
            {/* Tricolor hairline accent integrated along the top curve */}
            <div className="absolute top-0 left-6 right-6 h-[2px] rounded-full bg-gradient-to-r from-[#1C3557]/40 via-[#B8860B]/70 to-[#06785B]/50 pointer-events-none" />

            <div className="px-3 sm:px-4 h-14 flex items-center justify-between gap-2">
              
              {/* ── BRAND PILL ── */}
              <NavLink
                to="/"
                title="Return to Nivaran Public Portal"
                className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0 group select-none min-w-0"
              >
                <div
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shadow-[0_4px_12px_rgba(28,53,87,0.25)] flex-shrink-0 transition-transform duration-200 group-hover:scale-105"
                  style={{ background: 'linear-gradient(135deg, #1C3557 0%, #2D5078 100%)' }}
                >
                  <Building2 size={16} className="text-[#FFDF78]" />
                </div>
                <div className="leading-tight min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display font-black text-[#1C3557] text-base tracking-tight group-hover:text-[#1D6FA4] transition-colors truncate">
                      Nivaran
                    </span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-mono font-black uppercase tracking-wider text-[#1C3557] bg-[#1C3557]/08 border border-[#1C3557]/15 flex-shrink-0">
                      <Shield size={8} className="text-[#B8860B]" />
                      Admin
                    </span>
                  </div>
                  <p className="hidden md:block text-[9px] text-slate-400 font-semibold tracking-wide truncate">
                    Command & Governance
                  </p>
                </div>
              </NavLink>

              {/* ── FLOATING PILL SEGMENTED NAV (Desktop ≥ 1200px) ── */}
              <nav className="hidden xl:flex items-center gap-1 p-1 rounded-full bg-slate-100/90 border border-slate-200/90 shadow-[inset_0_1px_3px_rgba(0,0,0,0.07)]">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon
                  const isStaff = item.name === 'Staff'
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.end}
                      className={({ isActive }) =>
                        `relative flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all duration-200 ${
                          isActive
                            ? 'bg-[#1C3557] text-white shadow-[0_3px_10px_rgba(28,53,87,0.35)]'
                            : 'text-slate-600 hover:text-[#1C3557] hover:bg-white/80'
                        }`
                      }
                    >
                      <Icon size={13} className="flex-shrink-0" />
                      <span>{item.name}</span>
                      {isStaff && pendingCount > 0 && (
                        <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-[#B8860B] text-white text-[9px] font-black shadow-sm">
                          {pendingCount > 9 ? '9+' : pendingCount}
                        </span>
                      )}
                    </NavLink>
                  )
                })}
              </nav>

              {/* ── COMPACT NAV FOR MEDIUM SCREENS (1024px - 1199px) ── */}
              <nav className="hidden lg:flex xl:hidden items-center gap-1 p-1 rounded-full bg-slate-100/90 border border-slate-200/90 shadow-[inset_0_1px_3px_rgba(0,0,0,0.07)]">
                {NAV_ITEMS.slice(0, 5).map((item) => {
                  const Icon = item.icon
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.end}
                      className={({ isActive }) =>
                        `relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-bold transition-all duration-200 ${
                          isActive
                            ? 'bg-[#1C3557] text-white shadow-[0_3px_10px_rgba(28,53,87,0.35)]'
                            : 'text-slate-600 hover:text-[#1C3557] hover:bg-white/80'
                        }`
                      }
                    >
                      <Icon size={13} className="flex-shrink-0" />
                      <span>{item.name}</span>
                    </NavLink>
                  )
                })}
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="px-2.5 py-1.5 rounded-full text-xs font-bold text-slate-600 hover:text-[#1C3557] hover:bg-white/80 transition-colors"
                >
                  More…
                </button>
              </nav>

              {/* ── RIGHT CONTROLS / HUD ── */}
              <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
                {/* RTS Live Telemetry Badge */}
                <div
                  className="hidden 2xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black font-mono tracking-wider shadow-sm"
                  style={{
                    background: 'rgba(6, 120, 91, 0.08)',
                    border: '1px solid rgba(6, 120, 91, 0.22)',
                    color: '#06785B',
                  }}
                >
                  <Radio size={10} className="animate-pulse" />
                  <span>RTS ACTIVE</span>
                </div>

                {/* Notification Bell with glass highlight */}
                <div className="rounded-full hover:bg-slate-100 transition-colors p-1">
                  <NotificationBell />
                </div>

                {/* Profile Avatar Pill */}
                <div className="relative" ref={profileRef}>
                  <button
                    type="button"
                    onClick={() => setProfileOpen(!profileOpen)}
                    className="flex items-center gap-1.5 sm:gap-2 pl-1 pr-1.5 sm:pr-2.5 py-1 rounded-full bg-slate-100/90 hover:bg-slate-200/80 border border-slate-200/70 transition-all duration-150 active:scale-95"
                  >
                    <UserAvatar
                      src={user?.profilePhoto}
                      name={user?.name || 'Admin'}
                      size={28}
                      className="flex-shrink-0 shadow-sm"
                    />
                    <div className="hidden sm:block text-left min-w-0 pr-0.5">
                      <p className="text-xs font-bold text-[#1C3557] leading-none truncate max-w-[80px]">
                        {user?.name?.split(' ')[0] || 'Admin'}
                      </p>
                    </div>
                    <ChevronDown
                      size={12}
                      className={`text-slate-500 transition-transform duration-200 ${
                        profileOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {/* Profile Glass Popover */}
                  <AnimatePresence>
                    {profileOpen && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.94, y: 8 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.94, y: 8 }}
                        transition={{ duration: 0.15, ease: 'easeOut' }}
                        className="absolute right-0 top-full mt-2 w-64 rounded-2xl overflow-hidden z-50"
                        style={{
                          background: 'rgba(255, 255, 255, 0.96)',
                          backdropFilter: 'blur(25px)',
                          WebkitBackdropFilter: 'blur(25px)',
                          border: '1px solid rgba(28, 53, 87, 0.12)',
                          boxShadow: '0 20px 45px -10px rgba(28, 53, 87, 0.22)',
                        }}
                      >
                        <div className="p-3.5 border-b border-slate-100 bg-gradient-to-br from-[#1C3557]/05 to-transparent flex items-center gap-3">
                          <UserAvatar
                            src={user?.profilePhoto}
                            name={user?.name || 'Admin'}
                            size={38}
                            className="flex-shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 mb-0.5 text-[10px] font-black uppercase tracking-wider text-[#B8860B]">
                              <Sparkles size={10} />
                              <span>Municipal Officer</span>
                            </div>
                            <p className="text-sm font-bold text-[#1C3557] truncate">{user?.name}</p>
                            <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
                          </div>
                        </div>

                        <div className="p-1.5 space-y-0.5">
                          <NavLink
                            to="/profile"
                            onClick={() => setProfileOpen(false)}
                            className="flex items-center gap-2.5 w-full px-3 py-2 text-xs font-semibold text-slate-700 rounded-xl hover:bg-[#1C3557]/08 hover:text-[#1C3557] transition"
                          >
                            <User size={14} className="text-[#1C3557]" />
                            <span>My Profile</span>
                            <ChevronRight size={11} className="ml-auto text-slate-300" />
                          </NavLink>
                          <NavLink
                            to="/admin/map"
                            onClick={() => setProfileOpen(false)}
                            className="flex items-center gap-2.5 w-full px-3 py-2 text-xs font-semibold text-slate-700 rounded-xl hover:bg-[#1C3557]/08 hover:text-[#1C3557] transition"
                          >
                            <span>Live GIS Cockpit</span>
                            <ChevronRight size={11} className="ml-auto text-slate-300" />
                          </NavLink>
                          <NavLink
                            to="/transparency"
                            onClick={() => setProfileOpen(false)}
                            className="flex items-center gap-2.5 w-full px-3 py-2 text-xs font-semibold text-slate-700 rounded-xl hover:bg-emerald-50 hover:text-emerald-800 transition"
                          >
                            <ExternalLink size={14} className="text-emerald-600" />
                            <span>Public Transparency</span>
                            <ChevronRight size={11} className="ml-auto text-slate-300" />
                          </NavLink>
                        </div>

                        <div className="p-1.5 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={handleLogout}
                            className="flex items-center gap-2.5 w-full px-3 py-2 text-xs font-bold text-rose-600 rounded-xl hover:bg-rose-50 transition"
                          >
                            <LogOut size={13} />
                            <span>Sign Out Console</span>
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Mobile / Tablet Menu Button (< 1200px) */}
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                  aria-label="Toggle Navigation Menu"
                  className="xl:hidden flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-[#1C3557] transition-all active:scale-95"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {mobileMenuOpen ? (
                      <motion.span
                        key="x"
                        initial={{ rotate: -90, opacity: 0 }}
                        animate={{ rotate: 0, opacity: 1 }}
                        exit={{ rotate: 90, opacity: 0 }}
                        transition={{ duration: 0.15 }}
                      >
                        <X size={18} />
                      </motion.span>
                    ) : (
                      <motion.span
                        key="menu"
                        initial={{ rotate: 90, opacity: 0 }}
                        animate={{ rotate: 0, opacity: 1 }}
                        exit={{ rotate: -90, opacity: 0 }}
                        transition={{ duration: 0.15 }}
                      >
                        <Menu size={18} />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </button>
              </div>

            </div>
          </div>
        </div>
      </header>

      {/* Spacer to preserve content layout beneath fixed floating pill navbar */}
      <div className="h-20 sm:h-22 w-full pointer-events-none" />

      {/* ── ADAPTIVE FULL DRAWER MODAL (Mobile & Tablet) ── */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 xl:hidden">
            {/* Backdrop blur */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 bg-slate-900/50 backdrop-blur-md"
              onClick={() => setMobileMenuOpen(false)}
            />

            {/* Sliding Container */}
            <div className="relative h-full flex flex-col justify-end sm:justify-center p-3 sm:p-6 pointer-events-none">
              <motion.div
                initial={{ opacity: 0, y: 40, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 30, scale: 0.96 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="w-full max-w-md mx-auto rounded-3xl overflow-hidden pointer-events-auto shadow-[0_25px_60px_-15px_rgba(28,53,87,0.35)]"
                style={{
                  background: 'rgba(255, 255, 255, 0.96)',
                  backdropFilter: 'blur(30px) saturate(190%)',
                  WebkitBackdropFilter: 'blur(30px) saturate(190%)',
                  border: '1px solid rgba(28, 53, 87, 0.12)',
                }}
              >
                {/* Header Profile Strip */}
                <div
                  className="p-4 sm:p-5 flex items-center justify-between"
                  style={{ background: 'linear-gradient(135deg, #1C3557 0%, #2D5078 100%)' }}
                >
                  <NavLink
                    to="/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 group"
                  >
                    <UserAvatar
                      src={user?.profilePhoto}
                      name={user?.name || 'Admin'}
                      size={40}
                    />
                    <div>
                      <p className="text-sm font-bold text-white leading-tight group-hover:underline">
                        {user?.name}
                      </p>
                      <p className="text-[10px] text-white/70 font-medium">Municipal Administrator · View Profile</p>
                    </div>
                  </NavLink>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#06785B]/90 border border-white/20 text-[9px] font-black text-white font-mono">
                      <Radio size={8} className="animate-pulse text-amber-300" />
                      LIVE
                    </div>
                    <button
                      type="button"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
                    >
                      <X size={15} />
                    </button>
                  </div>
                </div>

                {/* All Navigation Links */}
                <div className="p-3.5 max-h-[60vh] overflow-y-auto space-y-1">
                  <p className="px-2 pb-1 text-[10px] font-black tracking-wider uppercase text-slate-400">
                    Municipal Modules
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {NAV_ITEMS.map((item) => {
                      const Icon = item.icon
                      const isStaff = item.name === 'Staff'
                      const isActive = item.end
                        ? location.pathname === item.path
                        : location.pathname.startsWith(item.path)

                      return (
                        <NavLink
                          key={item.path}
                          to={item.path}
                          end={item.end}
                          onClick={() => setMobileMenuOpen(false)}
                          className={`relative flex items-center gap-2.5 px-3.5 py-3 rounded-2xl text-xs font-bold transition-all duration-150 active:scale-95 ${
                            isActive
                              ? 'bg-[#1C3557] text-white shadow-[0_4px_12px_rgba(28,53,87,0.25)]'
                              : 'bg-slate-100/80 text-slate-700 hover:bg-slate-200/80'
                          }`}
                        >
                          <Icon size={16} className={isActive ? 'text-[#FFDF78]' : 'text-slate-500'} />
                          <span className="truncate">{item.name}</span>
                          {isStaff && pendingCount > 0 && (
                            <span className="ml-auto w-5 h-5 rounded-full bg-[#B8860B] text-white text-[9px] font-black flex items-center justify-center shadow-sm">
                              {pendingCount > 9 ? '9+' : pendingCount}
                            </span>
                          )}
                        </NavLink>
                      )
                    })}
                  </div>
                </div>

                {/* Footer Controls */}
                <div className="px-4 py-3 bg-slate-50/90 border-t border-slate-100 flex items-center justify-between">
                  <NavLink
                    to="/transparency"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#1C3557] transition"
                  >
                    <ExternalLink size={13} className="text-emerald-600" />
                    <span>Public View</span>
                  </NavLink>

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false)
                      handleLogout()
                    }}
                    className="flex items-center gap-1.5 text-xs font-bold text-rose-600 hover:text-rose-700 transition"
                  >
                    <LogOut size={13} />
                    <span>Sign Out</span>
                  </button>
                </div>
              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* ── ADAPTIVE MOBILE BOTTOM DOCK (Smart quick access for phones < 768px) ── */}
      <nav
        className={`fixed bottom-3 left-3 right-3 max-w-sm mx-auto z-40 md:hidden transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isVisible ? 'translate-y-0 opacity-100' : 'translate-y-16 opacity-0 pointer-events-none'
        }`}
      >
        <div
          className="rounded-full px-2 py-1.5 flex items-center justify-around shadow-[0_12px_32px_-6px_rgba(28,53,87,0.28),0_0_0_1px_rgba(28,53,87,0.08)]"
          style={{
            background: 'rgba(255, 255, 255, 0.92)',
            backdropFilter: 'blur(20px) saturate(180%)',
            WebkitBackdropFilter: 'blur(20px) saturate(180%)',
          }}
        >
          {NAV_ITEMS.slice(0, 4).map((item) => {
            const Icon = item.icon
            const isActive = item.end
              ? location.pathname === item.path
              : location.pathname.startsWith(item.path)

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.end}
                className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-full text-[10px] font-bold transition-all duration-200 ${
                  isActive
                    ? 'text-white bg-[#1C3557] shadow-sm'
                    : 'text-slate-500 hover:text-[#1C3557]'
                }`}
              >
                <Icon size={15} />
                <span className="leading-none">{item.name}</span>
              </NavLink>
            )
          })}

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-full text-[10px] font-bold text-slate-500 hover:text-[#1C3557]"
          >
            <Menu size={15} />
            <span className="leading-none">More</span>
          </button>
        </div>
      </nav>
    </>
  )
}