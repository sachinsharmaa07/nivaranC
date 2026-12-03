import { useState, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Crown,
  Building2,
  Users2,
  MapPin,
  FileText,
  Clock,
  ShieldCheck,
  ChevronRight,
  LogOut,
  Bell,
  Menu,
  X,
  Sparkles,
  Layers,
  ArrowUpRight,
  Activity,
  Globe2,
  Lock,
  Landmark,
  Compass,
  FileCheck2,
  ChevronLeft,
  Newspaper,
  MessageSquare
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import NotificationBell from '../../components/NotificationBell'
import UserAvatar from '../../components/UserAvatar'
import UnreadBadge from '../../components/messaging/UnreadBadge'

const NAV_GROUPS = [
  {
    group: 'Federal Oversight',
    items: [
      { to: '/superadmin', icon: Landmark, label: 'Apex Command', desc: 'National grid & telemetry' },
      { to: '/superadmin/municipalities', icon: Building2, label: 'Urban Local Bodies', desc: 'Jurisdictions & ULB roster' },
      { to: '/superadmin/admins', icon: Users2, label: 'City Administrators', desc: 'Accreditation & credentials' },
    ]
  },
  {
    group: 'Territorial Growth',
    items: [
      { to: '/superadmin/city-requests', icon: Globe2, label: 'Expansion Waitlist', desc: 'Citizen demand & rollout' },
      { to: '/superadmin/civic-updates', icon: Newspaper, label: 'Civic Atelier & Updates', desc: 'Landing carousel bulletins' },
      { to: '/superadmin/contacts', icon: MessageSquare, label: 'Citizen Inquiries', desc: 'Inbound queries & replies' },
    ]
  },
  {
    group: 'Statutory Ledger',
    items: [
      { to: '/superadmin/audit-log', icon: FileCheck2, label: 'Compliance Audit', desc: 'Cryptographic action trail' },
    ]
  }
]

export default function SuperAdminLayout({ children, title, subtitle }) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [currentTime, setCurrentTime] = useState('')

  // Auto close mobile drawer on route transition
  useEffect(() => {
    setMobileMenuOpen(false)
  }, [location.pathname])

  // Live IST Clock
  useEffect(() => {
    const updateTime = () => {
      const now = new Date()
      setCurrentTime(
        now.toLocaleTimeString('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true
        })
      )
    }
    updateTime()
    const timer = setInterval(updateTime, 1000)
    return () => clearInterval(timer)
  }, [])

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  // Find active group and item name for breadcrumb
  let activeItemName = 'Overview'
  for (const grp of NAV_GROUPS) {
    for (const item of grp.items) {
      if (item.to === '/superadmin' ? location.pathname === '/superadmin' : location.pathname.startsWith(item.to)) {
        activeItemName = item.label
        break
      }
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex text-slate-800 font-sans selection:bg-[#B8860B]/20 selection:text-[#1C3557]">

      {/* ──────────────────────────────────────────────────────────
          INNOVATIVE FLOATING GLASS SIDEBAR
          Unique curved design with glass morphism and micro-interactions
      ────────────────────────────────────────────────────────── */}
      <aside
        className={`hidden lg:flex flex-col sticky top-0 h-screen z-30 transition-all duration-300 ease-out ${
          sidebarCollapsed ? 'w-20' : 'w-72'
        }`}
        style={{
          marginLeft: '8px',
          marginTop: '8px',
          marginBottom: '8px',
          borderRadius: '20px',
          background: 'rgba(255, 255, 255, 0.95)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid rgba(255, 255, 255, 0.8)',
          boxShadow: '0 8px 32px rgba(28, 53, 87, 0.08), 0 2px 8px rgba(28, 53, 87, 0.04)'
        }}
      >
        {/* Brand Section */}
        <div className="p-5 pb-3">
          <Link to="/" title="Return to Nivaran Public Portal" className="flex items-center justify-center">
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-md"
              style={{
                background: 'linear-gradient(135deg, #1C3557 0%, #2D5078 100%)'
              }}
            >
              <Crown className="w-6 h-6 text-white" />
            </motion.div>
          </Link>
        </div>

        {/* Navigation Items */}
        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1 scrollbar-thin">
          {NAV_GROUPS.map((grp, gIdx) => (
            <div key={gIdx} className="space-y-1">
              {!sidebarCollapsed && (
                <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono mb-2">
                  {grp.group}
                </div>
              )}
              <div className="space-y-1">
                {grp.items.map(({ to, icon: Icon, label, desc }) => {
                  const active = to === '/superadmin'
                    ? location.pathname === '/superadmin'
                    : location.pathname.startsWith(to)

                  return (
                    <Link
                      key={to}
                      to={to}
                      title={sidebarCollapsed ? label : undefined}
                      className="block"
                    >
                      <motion.div
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        className={`group relative flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-200 ${
                          active
                            ? 'text-white'
                            : 'text-slate-600 hover:text-[#1C3557]'
                        }`}
                        style={{
                          background: active
                            ? 'linear-gradient(135deg, #1C3557 0%, #2D5078 100%)'
                            : 'transparent',
                          boxShadow: active
                            ? '0 4px 12px rgba(28, 53, 87, 0.2)'
                            : 'none'
                        }}
                      >
                        {/* Icon */}
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                          active
                            ? 'bg-white/20'
                            : 'bg-slate-100 group-hover:bg-[#1C3557]/10'
                        }`}>
                          <Icon
                            className={`w-5 h-5 transition-colors ${
                              active ? 'text-[#FFD700]' : 'text-slate-500 group-hover:text-[#1C3557]'
                            }`}
                          />
                        </div>

                        {/* Active indicator dot */}
                        {active && (
                          <div className="absolute right-2 w-2 h-2 rounded-full bg-[#FFD700]" />
                        )}

                        {/* Text labels (hidden when collapsed) */}
                        {!sidebarCollapsed && (
                          <div className="min-w-0 flex-1">
                            <div className={`font-semibold text-xs flex items-center justify-between ${active ? 'text-white' : 'text-slate-800'}`}>
                              <span>{label}</span>
                              {to === '/superadmin/messages' && <UnreadBadge theme="superadmin" />}
                            </div>
                            <div className={`text-[10px] truncate ${active ? 'text-white/70' : 'text-slate-400'}`}>
                              {desc}
                            </div>
                          </div>
                        )}
                      </motion.div>
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
        </div>

        {/* User Identity — Super Admin has no editable profile */}
        <div className="p-3 border-t border-slate-100">
          <div className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between'} gap-3`}>
            <div className="flex items-center gap-3 min-w-0 rounded-xl p-1 -m-1">
              <div className="relative flex-shrink-0">
                <UserAvatar
                  src={user?.profilePhoto}
                  name={user?.name || 'Super Admin'}
                  size={40}
                  className="shadow-sm"
                />
                <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 rounded-full border-2 border-white" />
              </div>
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate leading-tight">
                    {user?.name || 'Super Admin'}
                  </p>
                  <p className="text-[10px] font-medium uppercase font-mono tracking-wider" style={{ color: '#B8860B' }}>
                    Apex Master
                  </p>
                </div>
              )}
            </div>

            {!sidebarCollapsed && (
              <button
                onClick={handleLogout}
                className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Collapse Toggle Button */}
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-12 rounded-full shadow-lg flex items-center justify-center transition-all z-40"
          style={{
            background: 'linear-gradient(135deg, #1C3557 0%, #B8860B 100%)'
          }}
          title={sidebarCollapsed ? 'Expand Navigation' : 'Collapse Navigation'}
        >
          <motion.div
            animate={{ rotate: sidebarCollapsed ? 180 : 0 }}
            transition={{ duration: 0.3 }}
          >
            <ChevronLeft className="w-4 h-4 text-white" />
          </motion.div>
        </motion.button>
      </aside>

      {/* ──────────────────────────────────────────────────────────
          RIGHT MAIN STAGE (TOP UTILITY BAR + CONTENT AREA)
      ────────────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">

        {/* Top Executive Utility Bar */}
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 shadow-sm h-16 flex items-center justify-between px-4 sm:px-6 lg:px-8">

          {/* Left: Mobile Toggle + Breadcrumb */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              aria-label="Open Apex Menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Sovereign Breadcrumbs */}
            <div className="flex items-center gap-2 text-xs">
              <div className="hidden sm:flex items-center gap-1.5 text-slate-400 font-medium">
                <Landmark className="w-3.5 h-3.5 text-slate-400" />
                <span>Nivaran Federation</span>
                <ChevronRight className="w-3 h-3 text-slate-300" />
              </div>
              <span className="font-bold text-[#1C3557] font-display text-sm tracking-tight">
                {title || activeItemName}
              </span>
              {subtitle && (
                <span className="hidden md:inline text-xs text-slate-400 font-normal">
                  — {subtitle}
                </span>
              )}
            </div>
          </div>

          {/* Right: Live IST Clock + Telemetry + Notification + Quick Profile */}
          <div className="flex items-center gap-3.5">
            {/* Live IST Synchronized Clock */}
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-700">
              <Clock className="w-3.5 h-3.5 text-[#B8860B]" />
              <span className="font-semibold">{currentTime || '12:00:00 PM'}</span>
              <span className="text-[10px] text-slate-400 font-sans">IST</span>
            </div>

            {/* Statutory Federation Health Chip */}
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>National Grid Synced</span>
            </div>

            {/* Mobile User Tag */}
            <div className="lg:hidden flex items-center gap-2 pl-2 border-l border-slate-200">
              <UserAvatar
                src={user?.profilePhoto}
                name={user?.name || 'Super Admin'}
                size={28}
              />
            </div>
          </div>
        </header>

        {/* Main Stage Canvas with Soft Executive Backdrop */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>

        {/* Executive Footer Strip */}
        <footer className="border-t border-slate-200 bg-white py-4 px-6 text-center text-xs text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-700">Nivaran National Civic Infrastructure</span>
            <span>•</span>
            <span>Ministry of Housing and Urban Affairs Model</span>
          </div>
          <div className="font-mono text-[11px] text-slate-400">
            Node ID: APEX-SEC-01 · Protocol v2.4 (Statutory Compliant)
          </div>
        </footer>

      </div>

      {/* ──────────────────────────────────────────────────────────
          MOBILE SLIDE-OUT DRAWER
      ────────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm"
              onClick={() => setMobileMenuOpen(false)}
            />

            <motion.div
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="relative w-80 max-w-[85vw] h-full bg-white shadow-2xl flex flex-col z-10"
            >
              {/* Drawer Header */}
              <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                <Link to="/" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#1C3557] text-white flex items-center justify-center font-bold">
                    <Crown className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-display font-black text-base text-[#1C3557]">Nivaran Apex</div>
                    <p className="text-[10px] text-slate-500 uppercase font-mono">National Console</p>
                  </div>
                </Link>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Drawer Navigation */}
              <div className="flex-1 overflow-y-auto p-4 space-y-6">
                {NAV_GROUPS.map((grp, gIdx) => (
                  <div key={gIdx} className="space-y-1.5">
                    <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">
                      {grp.group}
                    </div>
                    <div className="space-y-1">
                      {grp.items.map(({ to, icon: Icon, label, desc }) => {
                        const active = to === '/superadmin'
                          ? location.pathname === '/superadmin'
                          : location.pathname.startsWith(to)

                        return (
                          <Link
                            key={to}
                            to={to}
                            onClick={() => setMobileMenuOpen(false)}
                            className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                              active
                                ? 'bg-[#1C3557] text-white'
                                : 'text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <Icon className={`w-4 h-4 ${active ? 'text-[#FFD700]' : 'text-slate-400'}`} />
                            <div>
                              <div>{label}</div>
                              <div className={`text-[10px] font-normal ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                                {desc}
                              </div>
                            </div>
                          </Link>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Drawer Footer User Identity */}
              <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
                <div className="flex items-center gap-2.5 min-w-0">
                  <UserAvatar
                    src={user?.profilePhoto}
                    name={user?.name || 'Super Admin'}
                    size={32}
                    className="flex-shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      {user?.name || 'Super Admin'}
                    </p>
                    <p className="text-[10px] text-[#B8860B] font-mono">APEX MASTER</p>
                  </div>
                </div>
                <button
                  onClick={handleLogout}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                  title="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  )
}