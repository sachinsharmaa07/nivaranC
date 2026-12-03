import { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react'
import { io } from 'socket.io-client'
import { useAuth } from './AuthContext'
import api from '../utils/api'

const SocketContext = createContext(null)

export const SocketProvider = ({ children }) => {
  const { user, isAuthenticated } = useAuth()
  const [socket, setSocket] = useState(null)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  // Shared message unread count — single source of truth for all badge components
  const [msgUnreadCount, setMsgUnreadCount] = useState(0)
  const socketRef = useRef(null)

  // One shared fetch used by FloatingMessageButton, UnreadBadge, etc.
  const refreshMsgUnread = useCallback(async () => {
    if (!isAuthenticated()) return
    try {
      const res = await api.get('/api/messages/unread-count')
      if (res.data) {
        setMsgUnreadCount(res.data.unreadCount ?? res.data.total ?? 0)
      }
    } catch {
      // silent — 401/403 means logged out or no consent yet, leave at 0
    }
  }, [isAuthenticated])

  useEffect(() => {
    const token = localStorage.getItem('token')

    if (isAuthenticated() && user && token) {
      // Connect to backend Socket.io with JWT in auth payload
      const socketUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000'
      const newSocket = io(socketUrl, {
        auth: { token },
        transports: ['websocket', 'polling'],
      })

      newSocket.on('connect', () => {
        console.log('[Socket] Connected to server with auth token for user:', user.id || user._id)
        // Refresh message badge on (re)connect
        refreshMsgUnread()
      })

      newSocket.on('connect_error', (err) => {
        console.warn('[Socket] Connection error:', err.message)
      })

      // Keep message badge in sync via socket events (no polling needed)
      newSocket.on('message:new', refreshMsgUnread)
      newSocket.on('messages:read', refreshMsgUnread)

      // Generic notification handler
      const handleIncomingNotification = (type, data) => {
        const notifItem = {
          id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          type,
          data,
          title:
            type === 'status_update'
              ? `Status Update: ${data.ticketId}`
              : type === 'new_assignment'
              ? `New Ticket Assigned: ${data.ticketId}`
              : type === 'ticket_escalated'
              ? `🚨 SLA Escalation: ${data.ticketId}`
              : type === 'new_comment'
              ? `New Note on ${data.ticketId}`
              : 'Notification',
          message: data.message || 'You have a new update.',
          timestamp: new Date(),
          read: false,
        }

        setNotifications((prev) => [notifItem, ...prev.slice(0, 49)]) // keep last 50
        setUnreadCount((c) => c + 1)
      }

      newSocket.on('status_update', (data) => {
        handleIncomingNotification('status_update', data)
      })

      newSocket.on('new_assignment', (data) => {
        handleIncomingNotification('new_assignment', data)
      })

      newSocket.on('ticket_escalated', (data) => {
        handleIncomingNotification('ticket_escalated', data)
      })

      newSocket.on('new_comment', (data) => {
        handleIncomingNotification('new_comment', data)
      })

      socketRef.current = newSocket
      setSocket(newSocket)

      // Initial fetch on mount
      refreshMsgUnread()

      return () => {
        console.log('[Socket] Disconnecting socket on cleanup/logout')
        newSocket.off('message:new', refreshMsgUnread)
        newSocket.off('messages:read', refreshMsgUnread)
        newSocket.disconnect()
        socketRef.current = null
        setSocket(null)
      }
    } else {
      // User logged out or unauthenticated
      if (socketRef.current) {
        console.log('[Socket] Disconnecting socket on user logout')
        socketRef.current.disconnect()
        socketRef.current = null
        setSocket(null)
      }
      setNotifications([])
      setUnreadCount(0)
      setMsgUnreadCount(0)
    }
  }, [user, refreshMsgUnread])

  const markAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
    setUnreadCount(0)
  }

  const clearNotifications = () => {
    setNotifications([])
    setUnreadCount(0)
  }

  return (
    <SocketContext.Provider
      value={{
        socket,
        notifications,
        unreadCount,
        markAllAsRead,
        clearNotifications,
        // Shared message unread count — consume this instead of fetching independently
        msgUnreadCount,
        refreshMsgUnread,
      }}
    >
      {children}
    </SocketContext.Provider>
  )
}

export const useSocket = () => {
  const context = useContext(SocketContext)
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider')
  }
  return context
}
