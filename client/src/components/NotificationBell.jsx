import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, CheckCheck, Trash2, Inbox } from 'lucide-react'
import { useSocket } from '../context/SocketContext'
import { useAuth } from '../context/AuthContext'

function NotificationBell() {
  const { notifications, unreadCount, markAllAsRead, clearNotifications } = useSocket()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef(null)

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleToggle = () => {
    if (!isOpen && unreadCount > 0) {
      markAllAsRead()
    }
    setIsOpen(!isOpen)
  }

  const handleNotificationClick = (item) => {
    setIsOpen(false)
    const reportId = item.data?.reportId || item.data?.id
    if (!reportId) return

    if (user?.role === 'admin') {
      navigate(`/admin/tickets/${reportId}`)
    } else if (user?.role === 'staff') {
      navigate(`/staff/tickets/${reportId}`)
    } else {
      navigate(`/citizen/reports/${reportId}`)
    }
  }

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Icon Button */}
      <button
        type="button"
        onClick={handleToggle}
        className="relative p-2 rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 transition-colors focus:outline-none"
        title="Live Report Updates"
        aria-label="Live Report Updates"
      >
        <Bell size={18} strokeWidth={2} />

        {/* Unread badge */}
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 bg-rose-600 text-white text-[10px] font-bold font-mono min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center border border-white shadow-sm">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute right-0 mt-2.5 w-80 sm:w-96 bg-white/95 backdrop-blur-xl rounded-2xl shadow-[0_20px_50px_rgba(15,23,42,0.14)] border border-slate-200/90 z-50 overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell size={14} className="text-slate-700" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Live Updates
              </h4>
            </div>
            {notifications.length > 0 && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 transition"
                  title="Mark all as read"
                >
                  <CheckCheck size={12} />
                  Read
                </button>
                <button
                  type="button"
                  onClick={clearNotifications}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-rose-600 transition"
                  title="Clear all"
                >
                  <Trash2 size={12} />
                  Clear
                </button>
              </div>
            )}
          </div>

          {/* List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {notifications.length === 0 ? (
              <div className="py-10 px-4 text-center text-slate-400">
                <Inbox size={24} className="mx-auto mb-2 text-slate-300" />
                <p className="text-xs font-medium text-slate-600">All caught up</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  No new report updates in this session.
                </p>
              </div>
            ) : (
              notifications.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => handleNotificationClick(item)}
                  className="w-full text-left p-3.5 hover:bg-slate-50 cursor-pointer transition-colors text-xs space-y-1 block"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 truncate">{item.title}</span>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">
                      {new Date(item.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-slate-600 leading-relaxed line-clamp-2">{item.message}</p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default NotificationBell
