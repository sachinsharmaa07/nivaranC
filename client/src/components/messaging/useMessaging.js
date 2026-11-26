import { useState, useEffect, useCallback, useRef } from 'react'
import api from '../../utils/api'
import { useSocket } from '../../context/SocketContext'
import { useAuth } from '../../context/AuthContext'

/**
 * client/src/components/messaging/useMessaging.js
 *
 * Unified hook managing:
 * - Conversation listing with pagination & filtering
 * - Active thread message history with cursor pagination (?before=<id>)
 * - Sending messages & optimistic updates
 * - Live real-time socket events (message:new, conversation:updated)
 * - Live unread badge count updates
 */
export function useMessaging(options = {}) {
  // Support either { type } or { initialType }
  const initialType = options.type || options.initialType || null
  const initialConvId = options.initialConvId || null

  const { user } = useAuth()
  const socketContext = useSocket()
  const socket = socketContext?.socket || null

  const [conversations, setConversations] = useState([])
  const [activeConversation, setActiveConversation] = useState(null)
  const [messages, setMessages] = useState([])
  const [nextCursor, setNextCursor] = useState(null)
  const [unreadTotal, setUnreadTotal] = useState(0)
  const [unreadByType, setUnreadByType] = useState({})

  const [loadingConversations, setLoadingConversations] = useState(false)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null)

  const activeConvRef = useRef(activeConversation)
  useEffect(() => {
    activeConvRef.current = activeConversation
  }, [activeConversation])

  // 1. Fetch unread counts
  const fetchUnreadCount = useCallback(async () => {
    try {
      const res = await api.get('/api/messages/unread-count')
      if (res.data) {
        setUnreadTotal(res.data.unreadCount || res.data.total || 0)
        setUnreadByType(res.data.byType || {})
      }
    } catch (err) {
      // silent fallback
    }
  }, [])

  // 2. Fetch conversation list
  const fetchConversations = useCallback(async (overrideOpts = {}) => {
    try {
      setLoadingConversations(true)
      setError(null)
      const params = {}
      const targetType = overrideOpts.type !== undefined ? overrideOpts.type : initialType
      if (targetType) params.type = targetType
      if (overrideOpts.status) params.status = overrideOpts.status
      if (overrideOpts.unread) params.unread = 'true'

      const res = await api.get('/api/messages/conversations', { params })
      if (res.data) {
        setConversations(res.data.conversations || [])
        if (typeof res.data.unreadTotal === 'number') {
          setUnreadTotal(res.data.unreadTotal)
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load conversations')
    } finally {
      setLoadingConversations(false)
    }
  }, [initialType])

  // 3. Fetch conversation messages
  const loadThread = useCallback(async (convId) => {
    if (!convId) return
    try {
      setLoadingMessages(true)
      setError(null)

      // Parallel: get conversation metadata and initial messages
      const [metaRes, msgRes] = await Promise.all([
        api.get(`/api/messages/conversations/${convId}`),
        api.get(`/api/messages/conversations/${convId}/messages`, { params: { limit: 30 } }),
      ])

      const conv = metaRes.data?.conversation
      setActiveConversation((prev) => {
        if (!conv) return prev
        if (prev && prev._id === conv._id) {
          return {
            ...prev,
            ...conv,
            participantLabel: conv.participantLabel || prev.participantLabel,
            participantName: conv.participantName || prev.participantName,
          }
        }
        return conv
      })
      setMessages(msgRes.data?.messages || [])
      setNextCursor(msgRes.data?.nextCursor || null)

      // Mark as read immediately on open
      await api.post(`/api/messages/conversations/${convId}/read`).catch(() => {})

      // Update local unread counters only if needed to avoid unnecessary array reference changes
      setConversations((prev) => {
        const target = prev.find((c) => c._id === convId)
        if (!target || target.unreadCount === 0) return prev
        return prev.map((c) => (c._id === convId ? { ...c, unreadCount: 0 } : c))
      })
      fetchUnreadCount()
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to open conversation')
    } finally {
      setLoadingMessages(false)
    }
  }, [fetchUnreadCount])

  // Change active conversation and load thread
  const selectConversation = useCallback((conv) => {
    if (!conv) {
      setActiveConversation(null)
      setMessages([])
      return
    }
    setActiveConversation(conv)
    loadThread(conv._id)
  }, [loadThread])

  // 4. Load older messages via cursor pagination
  const loadMoreMessages = useCallback(async () => {
    if (!activeConversation || !nextCursor || loadingMore) return
    try {
      setLoadingMore(true)
      const res = await api.get(`/api/messages/conversations/${activeConversation._id}/messages`, {
        params: { limit: 30, before: nextCursor },
      })
      if (res.data) {
        const older = res.data.messages || []
        setMessages((prev) => [...prev, ...older])
        setNextCursor(res.data.nextCursor || null)
      }
    } catch (err) {
      console.error('Failed to load more messages:', err)
    } finally {
      setLoadingMore(false)
    }
  }, [activeConversation, nextCursor, loadingMore])

  // 5. Send message
  const sendMessage = useCallback(async (body, reportId = null) => {
    if (!activeConversation) return null
    try {
      setSending(true)
      setError(null)
      const res = await api.post(`/api/messages/conversations/${activeConversation._id}/messages`, {
        body,
        reportId,
      })

      if (res.data?.data) {
        const newMsg = res.data.data
        // Append to local message stream
        setMessages((prev) => [newMsg, ...prev])

        // Update list summary preview
        setConversations((prev) =>
          prev.map((c) =>
            c._id === activeConversation._id
              ? {
                  ...c,
                  lastMessageAt: new Date(),
                  lastMessagePreview: body.substring(0, 140),
                  messageCount: (c.messageCount || 0) + 1,
                }
              : c
          )
        )
      }
      return res.data
    } catch (err) {
      const errMsg = err.response?.data?.message || err.message || 'Failed to send message'
      setError(errMsg)
      throw err
    } finally {
      setSending(false)
    }
  }, [activeConversation])

  // 6. Create conversation
  const createConversation = useCallback(async (data) => {
    try {
      setError(null)
      const res = await api.post('/api/messages/conversations', data)
      const created = res.data?.conversation
      if (created) {
        fetchConversations()
        selectConversation(created)
      }
      return created
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to create conversation')
      throw err
    }
  }, [fetchConversations, selectConversation])

  // 7. Close / Reopen conversation
  const closeConversation = useCallback(async () => {
    if (!activeConversation) return
    try {
      const res = await api.patch(`/api/messages/conversations/${activeConversation._id}`, {
        status: 'closed'
      })
      if (res.data?.conversation) {
        setActiveConversation(res.data.conversation)
        fetchConversations()
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to close conversation')
      throw err
    }
  }, [activeConversation, fetchConversations])

  const reopenConversation = useCallback(async () => {
    if (!activeConversation) return
    try {
      const res = await api.patch(`/api/messages/conversations/${activeConversation._id}`, {
        status: 'open'
      })
      if (res.data?.conversation) {
        setActiveConversation(res.data.conversation)
        fetchConversations()
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to reopen conversation')
      throw err
    }
  }, [activeConversation, fetchConversations])

  // 8. Broadcast to Staff
  const broadcastToStaff = useCallback(async ({ subject = 'Staff Announcement', body, departmentId }) => {
    try {
      const res = await api.post('/api/messages/broadcast/staff', {
        subject,
        body,
        departmentId
      })
      return res.data
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to dispatch broadcast')
      throw err
    }
  }, [])

  // 9. Broadcast to Cities
  const broadcastToCities = useCallback(async ({ subject = 'Central Leadership Notice', body, municipalities }) => {
    try {
      const res = await api.post('/api/messages/broadcast/cities', {
        subject,
        body,
        municipalityIds: municipalities
      })
      return res.data
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to dispatch broadcast')
      throw err
    }
  }, [])

  // 10. Real-time WebSocket Listeners
  useEffect(() => {
    if (!socket) return

    const handleNewMessage = (payload) => {
      const { conversationId, preview, createdAt, unreadDelta, isOwnMessage } = payload

      // If active conversation matches, append message and mark read
      if (activeConvRef.current && activeConvRef.current._id === conversationId) {
        if (!isOwnMessage) {
          // Fetch latest message
          api.get(`/api/messages/conversations/${conversationId}/messages`, { params: { limit: 1 } })
            .then((res) => {
              if (res.data?.messages?.[0]) {
                const latest = res.data.messages[0]
                setMessages((prev) => {
                  if (prev.some((m) => m._id === latest._id)) return prev
                  return [latest, ...prev]
                })
              }
            })
            .catch(() => {})

          // Auto mark as read
          api.post(`/api/messages/conversations/${conversationId}/read`).catch(() => {})
        }
      }

      // Update list preview and unread counters
      setConversations((prev) => {
        let exists = false
        const updated = prev.map((c) => {
          if (c._id === conversationId) {
            exists = true
            const isViewing = activeConvRef.current && activeConvRef.current._id === conversationId
            return {
              ...c,
              lastMessageAt: createdAt || new Date(),
              lastMessagePreview: preview,
              unreadCount: isViewing || isOwnMessage ? 0 : (c.unreadCount || 0) + (unreadDelta || 1),
            }
          }
          return c
        })

        // Sort by newest activity
        updated.sort((a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt))
        return updated
      })

      fetchUnreadCount()
    }

    const handleConversationUpdated = ({ conversationId, status }) => {
      setActiveConversation((prev) => (prev && prev._id === conversationId ? { ...prev, status } : prev))
      setConversations((prev) =>
        prev.map((c) => (c._id === conversationId ? { ...c, status } : c))
      )
    }

    socket.on('message:new', handleNewMessage)
    socket.on('conversation:updated', handleConversationUpdated)

    return () => {
      socket.off('message:new', handleNewMessage)
      socket.off('conversation:updated', handleConversationUpdated)
    }
  }, [socket, fetchUnreadCount])

  // Initial load
  useEffect(() => {
    fetchUnreadCount()
    fetchConversations()
    if (initialConvId) {
      loadThread(initialConvId)
    }
  }, [fetchUnreadCount, fetchConversations, initialConvId, loadThread])

  return {
    conversations,
    loadingConversations,
    activeConversation,
    setActiveConversation: selectConversation,
    messages,
    loadingMessages,
    hasMoreMessages: Boolean(nextCursor),
    loadMoreMessages,
    sendMessage,
    createConversation,
    closeConversation,
    reopenConversation,
    broadcastToStaff,
    broadcastToCities,
    fetchConversations,
    loadThread,
    fetchUnreadCount,
    unreadTotal,
    unreadByType,
    sending,
    error,
    // Aliases for compatibility
    loadingList: loadingConversations,
    loadingThread: loadingMessages,
    loadingMore,
    hasMore: Boolean(nextCursor),
  }
}

export default useMessaging
