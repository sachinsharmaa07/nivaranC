import { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowRight, LogOut } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { getRoleDashboard, getRoleDisplayName } from '../utils/roleUtils'

export default function PublicNavbar({ rightExtra = null }) {
  const { user, isAuthenticated, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  const isUserLoggedIn = Boolean(user && isAuthenticated)
  const userPortalPath = user ? getRoleDashboard(user.role) : '/citizen'
  const userRoleLabel = user ? getRoleDisplayName(user.role) : 'Citizen Portal'

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 20)
    }
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Close mobile menu on route change
  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  const isCurrent = (path) => location.pathname === path

  return (
    <>
      {/* ── Top Sovereign Tricolor Accent Ribbon ───────────── */}
      <div className="fixed top-0 left-0 right-0 z-[90] h-[3.5px] grid grid-cols-3">
        <div className="bg-[#E65100]" />
        <div className="bg-white/90" />
        <div className="bg-[#00875A]" />
      </div>

      {/* ── Sovereign National Civic Header ────────────────── */}
      <header
        className={`fixed inset-x-0 top-[3.5px] z-50 transition-all duration-300 ${
          scrolled
            ? 'landing-nav-glass-scrolled py-3 shadow-[0_15px_40px_rgba(0,0,0,0.6)]'
            : 'landing-nav-glass py-4.5'
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-10">

          {/* Sovereign Brand Mark */}
          <Link to="/" className="flex items-center gap-3.5 group" aria-label="Nivaran National Portal">
            {/* Ashoka Chakra Motif Emblem */}
            <div className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E65100] via-[#FF7A00] to-[#E65100] font-display text-2xl font-black text-white shadow-[0_0_25px_rgba(230,81,0,0.5)] group-hover:scale-105 transition-transform border border-amber-300/40">
              <span>ਨ</span>
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500 border border-[#060911]" />
              </span>
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-2xl font-black tracking-tight text-white">
                  Nivaran<span className="text-[#FF7A00]">.</span>
                </span>
                <span className="rounded-md border border-orange-400/40 bg-orange-500/15 px-2 py-0.5 text-[9px] font-bold text-amber-300 uppercase tracking-widest font-mono">
                  ਨਿਵਾਰਣ • निवारण
                </span>
              </div>
              <p className="text-[10px] uppercase tracking-wider text-slate-300 font-semibold flex items-center gap-1.5">
                <span>National Civic Issue Resolution Platform</span>
                <span className="text-orange-400">·</span>
                <span className="text-emerald-400">RTS Act</span>
              </p>
            </div>
          </Link>

          {/* Navigation Links */}
          <nav className="hidden items-center gap-1 rounded-full glass-pill p-1.5 md:flex border border-white/15">
            <Link
              to="/#how-it-works"
              className="rounded-full px-4 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/15 hover:text-white"
            >
              How It Works
            </Link>
            <Link
              to="/#evidence"
              className="rounded-full px-4 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/15 hover:text-white"
            >
              Ground Proof
            </Link>
            <Link
              to="/#chapters"
              className="rounded-full px-4 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/15 hover:text-white"
            >
              Civic Atelier
            </Link>
            <Link
              to="/#pathways"
              className="rounded-full px-4 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/15 hover:text-white"
            >
              ULB Portals
            </Link>
            <Link
              to="/about"
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                isCurrent('/about')
                  ? 'bg-white/20 text-white font-bold shadow-sm'
                  : 'text-slate-200 hover:bg-white/15 hover:text-white'
              }`}
            >
              About
            </Link>
            <Link
              to="/contact"
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                isCurrent('/contact')
                  ? 'bg-white/20 text-white font-bold shadow-sm'
                  : 'text-slate-200 hover:bg-white/15 hover:text-white'
              }`}
            >
              Contact
            </Link>
            <Link
              to="/transparency"
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition flex items-center gap-1.5 ${
                isCurrent('/transparency')
                  ? 'bg-amber-500/25 text-amber-200 border border-amber-400/40'
                  : 'text-amber-300 hover:bg-amber-500/20 hover:text-amber-100'
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              Public Ledger
            </Link>
          </nav>

          {/* Quick Actions & CTAs */}
          <div className="flex items-center gap-3">
            {rightExtra}

            {isUserLoggedIn ? (
              <div className="flex items-center gap-2 sm:gap-3">
                <Link
                  to={userPortalPath}
                  className="group relative inline-flex items-center gap-2 overflow-hidden rounded-full bg-gradient-to-r from-[#E65100] via-[#FF7A00] to-[#E65100] px-4 sm:px-5 py-2 text-xs font-bold text-white shadow-[0_0_25px_rgba(230,81,0,0.4)] transition hover:scale-105 hover:shadow-[0_0_35px_rgba(230,81,0,0.6)] active:scale-95 border border-amber-300/40"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Go to {userRoleLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </Link>

                <button
                  onClick={() => {
                    logout()
                    navigate('/')
                  }}
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-rose-400 hover:bg-rose-500/10 border border-white/10 transition"
                  title="Sign Out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Logout</span>
                </button>
              </div>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden sm:inline-flex rounded-full px-4 py-2 text-xs font-bold text-slate-200 transition hover:text-white hover:bg-white/10"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="group relative inline-flex items-center gap-2 overflow-hidden rounded-full bg-gradient-to-r from-[#E65100] via-[#FF7A00] to-[#E65100] px-5 py-2.5 text-xs font-bold text-white shadow-[0_0_25px_rgba(230,81,0,0.4)] transition hover:scale-105 hover:shadow-[0_0_35px_rgba(230,81,0,0.6)] active:scale-95 border border-amber-300/40"
                >
                  <span>Report Issue</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </Link>
              </>
            )}

            <button
              type="button"
              aria-label="Toggle navigation menu"
              onClick={() => setMenuOpen(!menuOpen)}
              className="flex h-10 w-10 flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/20 bg-white/5 md:hidden"
            >
              <span className={`h-0.5 w-4 bg-white transition ${menuOpen ? 'translate-y-1.5 rotate-45' : ''}`} />
              <span className={`h-0.5 w-4 bg-white transition ${menuOpen ? 'opacity-0' : ''}`} />
              <span className={`h-0.5 w-4 bg-white transition ${menuOpen ? '-translate-y-1.5 -rotate-45' : ''}`} />
            </button>
          </div>

        </div>

        {/* Mobile menu dropdown */}
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-t border-white/10 bg-[#060911]/95 backdrop-blur-2xl md:hidden px-6 py-4 space-y-3"
            >
              <Link
                to="/#how-it-works"
                onClick={() => setMenuOpen(false)}
                className="block text-sm font-semibold text-slate-200 py-2 border-b border-white/10"
              >
                How It Works
              </Link>
              <Link
                to="/#evidence"
                onClick={() => setMenuOpen(false)}
                className="block text-sm font-semibold text-slate-200 py-2 border-b border-white/10"
              >
                Resolution Ground Proof
              </Link>
              <Link
                to="/#chapters"
                onClick={() => setMenuOpen(false)}
                className="block text-sm font-semibold text-slate-200 py-2 border-b border-white/10"
              >
                Civic Atelier
              </Link>
              <Link
                to="/#pathways"
                onClick={() => setMenuOpen(false)}
                className="block text-sm font-semibold text-slate-200 py-2 border-b border-white/10"
              >
                Municipal & Citizen Portals
              </Link>
              <Link
                to="/about"
                onClick={() => setMenuOpen(false)}
                className={`block text-sm font-semibold py-2 border-b border-white/10 ${
                  isCurrent('/about') ? 'text-amber-300 font-bold' : 'text-slate-200'
                }`}
              >
                About Nivaran
              </Link>
              <Link
                to="/contact"
                onClick={() => setMenuOpen(false)}
                className={`block text-sm font-semibold py-2 border-b border-white/10 ${
                  isCurrent('/contact') ? 'text-amber-300 font-bold' : 'text-slate-200'
                }`}
              >
                Contact & Inquiries
              </Link>
              <Link
                to="/transparency"
                onClick={() => setMenuOpen(false)}
                className={`block text-sm font-semibold py-2 border-b border-white/10 ${
                  isCurrent('/transparency') ? 'text-amber-300 font-bold' : 'text-amber-300/80'
                }`}
              >
                Public Transparency Ledger
              </Link>
              <div className="pt-2 flex items-center justify-between">
                {isUserLoggedIn ? (
                  <>
                    <button
                      onClick={() => {
                        logout()
                        setMenuOpen(false)
                        navigate('/')
                      }}
                      className="text-xs font-bold uppercase tracking-wider text-rose-400"
                    >
                      Sign Out
                    </button>
                    <Link
                      to={userPortalPath}
                      onClick={() => setMenuOpen(false)}
                      className="rounded-full bg-[#E65100] px-4 py-2 text-xs font-bold text-white shadow-lg shadow-orange-500/30"
                    >
                      My Dashboard →
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={() => setMenuOpen(false)}
                      className="text-xs font-bold uppercase tracking-wider text-slate-300"
                    >
                      Sign In
                    </Link>
                    <Link
                      to="/register"
                      onClick={() => setMenuOpen(false)}
                      className="rounded-full bg-[#E65100] px-4 py-2 text-xs font-bold text-white"
                    >
                      Join Nivaran
                    </Link>
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
    </>
  )
}
