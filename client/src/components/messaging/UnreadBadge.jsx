import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useSocket } from '../../context/SocketContext';

export default function UnreadBadge({ count: propCount, theme = 'citizen', className = '' }) {
  const [count, setCount] = useState(propCount !== undefined ? propCount : 0);
  const { socket } = useSocket();

  useEffect(() => {
    if (propCount !== undefined) {
      setCount(propCount);
      return;
    }

    let isMounted = true;
    const fetchUnread = async () => {
      try {
        const res = await api.get('/api/messages/unread-count');
        if (isMounted) {
          setCount(res.data.unreadCount || 0);
        }
      } catch (err) {
        // silent fail
      }
    };

    fetchUnread();

    if (socket) {
      const handleNewMessage = () => {
        fetchUnread();
      };
      const handleReadSync = () => {
        fetchUnread();
      };

      socket.on('message:new', handleNewMessage);
      socket.on('messages:read', handleReadSync);

      return () => {
        isMounted = false;
        socket.off('message:new', handleNewMessage);
        socket.off('messages:read', handleReadSync);
      };
    }

    return () => {
      isMounted = false;
    };
  }, [propCount, socket]);

  if (!count || count <= 0) return null;

  const badgeBg =
    theme === 'admin'
      ? 'bg-[#B8860B]'
      : theme === 'staff'
      ? 'bg-[#00875A]'
      : theme === 'superadmin'
      ? 'bg-indigo-600'
      : 'bg-[#E65100]';

  return (
    <span
      className={`inline-flex items-center justify-center font-bold font-mono rounded-full text-white ${badgeBg} px-1.5 py-0.2 text-[10px] min-w-[18px] h-[18px] leading-none shadow-sm ${className}`}
      aria-label={`${count} unread messages`}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

export { UnreadBadge };
