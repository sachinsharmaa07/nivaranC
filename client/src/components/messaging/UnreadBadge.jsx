import React from 'react';
import { useSocket } from '../../context/SocketContext';

/**
 * UnreadBadge — pure display component.
 *
 * Reads from the shared SocketContext.msgUnreadCount (single fetch on connect,
 * kept in sync via socket events). Pass propCount to override (e.g. ConversationItem
 * which already has per-conversation count). Never makes its own API calls.
 */
export default function UnreadBadge({ count: propCount, theme = 'citizen', className = '' }) {
  const socketCtx = useSocket();
  // Use explicit prop if provided, otherwise fall back to shared context count
  const count = propCount !== undefined ? propCount : (socketCtx?.msgUnreadCount ?? 0);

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
