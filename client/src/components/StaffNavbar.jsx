import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  HardHat, LogOut, Radio, ChevronDown, User
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import NotificationBell from './NotificationBell'
import UserAvatar from './UserAvatar'

export default function StaffNavbar({ activeCount = 0 }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [profileOpen, setProfileOpen] = useState(false)

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  return (
    <header className="sticky top-0 z-40 w-full transition-all duration-300">
      {/* Dynamic Glow Strip on Top */}
      <div className="h-1 w-full bg-gradient-to-r from-[#0284C7] via-[#00875A] to-[#E65100]" />

      {/* Main Bar */}
      <div
        className="w-full px-4 sm:px-6 py-3"
        style={{
          background: 'rgba(255, 255, 255, 0.82)',
          backdropFilter: 'blur(25px) saturate(190%)',
          WebkitBackdropFilter: 'blur(25px) saturate(190%)',
          borderBottom: '1px solid rgba(2, 132, 199, 0.12)',
          boxShadow: '0 8px 32px rgba(11, 37, 69, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.9)',
        }}
      >
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
          
          {/* Left: Brand Identity & Live Status */}
          <Link to="/" title="Return to Nivaran Public Portal" className="flex items-center gap-2.5 group">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center text-white font-black shadow-md transition-transform group-hover:scale-105 active:scale-95"
              style={{
                background: 'linear-gradient(135deg, #0284C7 0%, #0369A1 100%)',
                boxShadow: '0 4px 16px rgba(2, 132, 199, 0.35)',
              }}
            >
              <HardHat size={20} className="drop-shadow-sm" />
            </div>

            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="font-display font-black text-[#0B2545] text-base tracking-tight">
                  Nivaran
                </span>
                <span
                  className="px-2 py-0.5 rounded-full text-[9px] font-mono font-black uppercase tracking-wider text-[#0284C7] bg-[#0284C7]/10 border border-[#0284C7]/20 flex items-center gap-1"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0284C7] animate-pulse" />
                  FIELD OPS
                </span>
              </div>
              <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-gray-500 font-medium">
                <span className="truncate max-w-[120px] sm:max-w-[170px] text-[#0B2545] font-bold">
                  {user?.name || 'Officer'}
                </span>
                {user?.department?.name && (
                  <>
                    <span className="text-gray-300">•</span>
                    <span className="truncate max-w-[100px] text-gray-400">
                      {user.department.name}
                    </span>
                  </>
                )}
              </div>
            </div>
          </Link>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            
            {/* Live Operational Beacon */}
            <div
              className="hidden xs:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold font-mono"
              style={{
                background: 'rgba(0, 135, 90, 0.08)',
                border: '1px solid rgba(0, 135, 90, 0.2)',
                color: '#00875A',
              }}
            >
              <Radio size={11} className="animate-pulse" />
              <span>DISPATCH ONLINE</span>
            </div>

            {/* Notification Center */}
            <div className="relative">
              <NotificationBell />
            </div>

            {/* Profile / Logout Menu Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen(!profileOpen)}
                className="flex items-center gap-1.5 p-1.5 sm:px-2.5 sm:py-1.5 rounded-2xl border transition-all active:scale-95"
                style={{
                  background: profileOpen ? 'rgba(2, 132, 199, 0.1)' : 'rgba(11, 37, 69, 0.04)',
                  borderColor: profileOpen ? 'rgba(2, 132, 199, 0.3)' : 'rgba(11, 37, 69, 0.08)',
                }}
              >
                <UserAvatar
                  src={user?.profilePhoto}
                  name={user?.name || 'Officer'}
                  size={26}
                  className="flex-shrink-0"
                />
                <ChevronDown size={13} className={`text-gray-500 transition-transform duration-200 ${profileOpen ? 'rotate-180' : ''}`} />
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 8 }}
                    transition={{ duration: 0.15, ease: 'easeOut' }}
                    className="absolute right-0 mt-2 w-56 rounded-2xl p-2.5 shadow-2xl z-50 overflow-hidden"
                    style={{
                      background: 'rgba(255, 255, 255, 0.95)',
                      backdropFilter: 'blur(30px) saturate(200%)',
                      border: '1px solid rgba(255, 255, 255, 0.9)',
                      boxShadow: '0 20px 50px rgba(11, 37, 69, 0.15)',
                    }}
                  >
                    <div className="px-3 py-2 border-b border-gray-100 mb-1 flex items-center gap-2.5">
                      <UserAvatar
                        src={user?.profilePhoto}
                        name={user?.name || 'Officer'}
                        size={34}
                        className="flex-shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Authenticated Staff</p>
                        <p className="text-xs font-bold text-[#0B2545] truncate">{user?.name}</p>
                        <p className="text-[10px] text-[#0284C7] font-mono font-semibold">{user?.employeeId || 'ID: Active Duty'}</p>
                      </div>
                    </div>

                    <Link
                      to="/profile"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 w-full px-3 py-2 text-xs font-semibold text-gray-700 rounded-xl hover:bg-gray-50 transition"
                    >
                      <User size={14} className="text-[#0B2545]" />
                      <span>My Profile</span>
                    </Link>

                    <Link
                      to="/staff"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 w-full px-3 py-2 text-xs font-semibold text-gray-700 rounded-xl hover:bg-gray-50 transition"
                    >
                      <HardHat size={14} className="text-[#0284C7]" />
                      <span>My Assigned Queue</span>
                    </Link>

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex items-center gap-2.5 w-full px-3 py-2 text-xs font-bold text-red-600 rounded-xl hover:bg-red-50 transition mt-1"
                    >
                      <LogOut size={14} />
                      <span>Sign Out from Duty</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

          </div>

        </div>
      </div>
    </header>
  )
}