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
  Newspaper
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import NotificationBell from '../../components/NotificationBell'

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
    <div className="min-h-screen bg-[#F4F6F9] flex text-slate-800 font-sans selection:bg-[#B8860B]/20 selection:text-[#1C3557]">
      
      {/* ──────────────────────────────────────────────────────────
          DESKTOP EXECUTIVE COMMAND SIDEBAR (LEFT RAIL)
          Distinctive vertical institutional layout — unlike any other portal
      ────────────────────────────────────────────────────────── */}
      <aside
        className={`hidden lg:flex flex-col bg-white border-r border-slate-200/90 shadow-[4px_0_24px_-4px_rgba(15,23,42,0.04)] sticky top-0 h-screen z-30 transition-all duration-300 ${
          sidebarCollapsed ? 'w-20' : 'w-72'
        }`}
      >
        {/* Top Gold Sovereign Accent Pinstripe */}
        <div className="h-1 w-full bg-gradient-to-r from-[#B8860B] via-[#D97706] to-[#0F172A]" />

        {/* Brand & Emblem Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-3">
          <Link to="/" title="Return to Nivaran Public Portal" className="flex items-center gap-3 overflow-hidden group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#334155] text-[#F59E0B] flex items-center justify-center shadow-md shadow-slate-900/10 flex-shrink-0 group-hover:scale-105 transition-transform border border-amber-500/20">
              <Crown className="w-5 h-5" />
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display font-black text-lg text-[#0F172A] tracking-tight">
                    Nivaran
                  </span>
                  <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-black uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-200">
                    Apex
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 font-medium tracking-wide uppercase truncate">
                  National Federation
                </p>
              </div>
            )}
          </Link>

          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            title={sidebarCollapsed ? 'Expand Navigation' : 'Collapse Navigation'}
          >
            <ChevronLeft className={`w-4 h-4 transition-transform duration-200 ${sidebarCollapsed ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {/* Navigation Item Groups */}
        <div className="flex-1 overflow-y-auto px-3.5 py-5 space-y-6 scrollbar-thin">
          {NAV_GROUPS.map((grp, gIdx) => (
            <div key={gIdx} className="space-y-1.5">
              {!sidebarCollapsed && (
                <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">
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
                      className={`group flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium text-xs transition-all duration-200 relative ${
                        active
                          ? 'bg-[#0F172A] text-white shadow-md shadow-slate-900/15'
                          : 'text-slate-600 hover:text-[#0F172A] hover:bg-slate-50'
                      }`}
                    >
                      {/* Active Indicator Bar */}
                      {active && (
                        <motion.div
                          layoutId="activeRail"
                          className="absolute -left-3.5 top-2 bottom-2 w-1.5 rounded-r-md bg-[#B8860B]"
                          transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                        />
                      )}

                      <Icon
                        className={`w-4 h-4 flex-shrink-0 transition-colors ${
                          active ? 'text-[#F59E0B]' : 'text-slate-400 group-hover:text-slate-700'
                        }`}
                      />

                      {!sidebarCollapsed && (
                        <div className="min-w-0 flex-1">
                          <div className={`font-semibold ${active ? 'text-white' : 'text-slate-800'}`}>
                            {label}
                          </div>
                          <div className={`text-[10px] truncate ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                            {desc}
                          </div>
                        </div>
                      )}
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Federation Telemetry Card */}
        {!sidebarCollapsed && (
          <div className="p-3.5 m-3 rounded-2xl bg-gradient-to-br from-slate-50 to-slate-100/80 border border-slate-200/90 shadow-2xs">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Apex Node Online
              </span>
              <span className="font-mono text-[10px] text-emerald-700 bg-emerald-100/60 px-1.5 py-0.5 rounded">
                SECURE
              </span>
            </div>
            <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">
              Cryptographic integrity active across all municipal jurisdictions.
            </p>
          </div>
        )}

        {/* User Identity & Logout Deck */}
        <div className="p-3 border-t border-slate-100 bg-slate-50/50">
          <div className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between'} gap-2`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#0F172A] text-white flex items-center justify-center text-xs font-bold font-mono shadow-xs flex-shrink-0 border border-amber-500/30">
                {user?.name?.charAt(0)?.toUpperCase() || 'S'}
              </div>
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate leading-tight">
                    {user?.name || 'Super Admin'}
                  </p>
                  <p className="text-[10px] text-amber-700 font-medium uppercase font-mono tracking-wider">
                    Apex Master
                  </p>
                </div>
              )}
            </div>

            <button
              onClick={handleLogout}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
              title="Sign Out of Apex Console"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* ──────────────────────────────────────────────────────────
          RIGHT MAIN STAGE (TOP UTILITY BAR + CONTENT AREA)
      ────────────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        
        {/* Top Executive Utility Bar */}
        <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-xl border-b border-slate-200/80 shadow-2xs h-16 flex items-center justify-between px-4 sm:px-6 lg:px-8">
          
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
              <span className="font-bold text-[#0F172A] font-display text-sm tracking-tight">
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
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 font-mono text-xs text-slate-700 shadow-2xs">
              <Clock className="w-3.5 h-3.5 text-[#B8860B]" />
              <span className="font-semibold">{currentTime || '12:00:00 PM'}</span>
              <span className="text-[10px] text-slate-400 font-sans">IST</span>
            </div>

            {/* Statutory Federation Health Chip */}
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-xs font-semibold shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>National Grid Synced</span>
            </div>

            {/* Notification Bell */}
            <div className="p-1 rounded-xl hover:bg-slate-100 transition-colors">
              <NotificationBell />
            </div>

            {/* Mobile User Tag */}
            <div className="lg:hidden flex items-center gap-2 pl-2 border-l border-slate-200">
              <div className="w-7 h-7 rounded-lg bg-[#0F172A] text-white flex items-center justify-center text-xs font-bold font-mono">
                {user?.name?.charAt(0) || 'S'}
              </div>
            </div>
          </div>
        </header>

        {/* Main Stage Canvas with Soft Executive Backdrop */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>

        {/* Executive Footer Strip */}
        <footer className="border-t border-slate-200/80 bg-white/70 py-4 px-6 text-center text-xs text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-2">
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
                  <div className="w-9 h-9 rounded-xl bg-[#0F172A] text-[#F59E0B] flex items-center justify-center font-bold">
                    <Crown className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-display font-black text-base text-[#0F172A]">Nivaran Apex</div>
                    <p className="text-[10px] text-slate-400 uppercase font-mono">National Console</p>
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
                                ? 'bg-[#0F172A] text-white'
                                : 'text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <Icon className={`w-4 h-4 ${active ? 'text-[#F59E0B]' : 'text-slate-400'}`} />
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

              {/* Drawer Footer User Profile */}
              <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#0F172A] text-white flex items-center justify-center font-bold text-xs">
                    {user?.name?.charAt(0) || 'S'}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900">{user?.name || 'Super Admin'}</p>
                    <p className="text-[10px] text-amber-700 font-mono">APEX MASTER</p>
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
