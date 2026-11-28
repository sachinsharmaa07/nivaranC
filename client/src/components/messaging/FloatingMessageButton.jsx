import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { MessageSquare } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import api from '../../utils/api';

const ROLE_CONFIG = {
  citizen: {
    path: '/messages',
    bg: 'bg-gradient-to-br from-[#E65100] to-[#FF7A00] hover:from-[#d44a00] hover:to-[#e66e00]',
    ring: 'ring-amber-400/40',
    label: 'City Office Messages',
  },
  admin: {
    path: '/admin/messages',
    bg: 'bg-gradient-to-br from-[#0B2545] to-[#1C3557] hover:from-[#13345e] hover:to-[#244570]',
    ring: 'ring-blue-400/30',
    label: 'Municipal Message Center',
  },
  staff: {
    path: '/staff/messages',
    bg: 'bg-gradient-to-br from-[#00875A] to-[#00a870] hover:from-[#00734c] hover:to-[#008f5f]',
    ring: 'ring-emerald-400/40',
    label: 'Admin Desk Messages',
  },
  superadmin: {
    path: '/superadmin/messages',
    bg: 'bg-gradient-to-br from-indigo-600 to-slate-800 hover:from-indigo-500 hover:to-slate-700',
    ring: 'ring-indigo-400/40',
    label: 'Municipal Oversight Desk',
  },
};

export default function FloatingMessageButton() {
  const { user, isAuthenticated } = useAuth();
  const socketContext = useSocket();
  const socket = socketContext?.socket || null;
  const navigate = useNavigate();
  const location = useLocation();
  const [unreadCount, setUnreadCount] = useState(0);

  const role = user?.role;
  const config = role ? ROLE_CONFIG[role] : null;

  useEffect(() => {
    if (!isAuthenticated() || !config) return;

    let isMounted = true;
    const fetchUnread = async () => {
      try {
        const res = await api.get('/api/messages/unread-count');
        if (isMounted) {
          setUnreadCount(res.data?.unreadCount || res.data?.total || 0);
        }
      } catch {
        // silent fail
      }
    };

    fetchUnread();

    if (socket) {
      socket.on('message:new', fetchUnread);
      socket.on('messages:read', fetchUnread);
      return () => {
        isMounted = false;
        socket.off('message:new', fetchUnread);
        socket.off('messages:read', fetchUnread);
      };
    }

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, config, socket, location.pathname]);

  if (!isAuthenticated() || !config) return null;

  // Hide when already on the messaging page so it doesn't overlap the chat composer
  if (location.pathname.startsWith(config.path)) return null;

  return (
    <button
      type="button"
      onClick={() => navigate(config.path)}
      title={config.label}
      aria-label={`${config.label}${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
      className={`fixed bottom-6 right-6 z-50 group flex items-center justify-center w-14 h-14 rounded-full text-white shadow-[0_10px_30px_rgba(0,0,0,0.22)] ring-4 ${config.ring} ${config.bg} transition-all duration-200 hover:scale-105 active:scale-95`}
    >
      <MessageSquare size={22} className="transition-transform group-hover:scale-110" />

      {unreadCount > 0 && (
        <span className="absolute -top-1 -right-1 flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full bg-rose-600 text-white text-[11px] font-bold font-mono border-2 border-white shadow-md">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-60" />
          <span className="relative">{unreadCount > 99 ? '99+' : unreadCount}</span>
        </span>
      )}
    </button>
  );
}
