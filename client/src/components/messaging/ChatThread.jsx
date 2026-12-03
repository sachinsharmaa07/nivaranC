import React, { useRef, useEffect } from 'react'
import { MessageBubble } from './MessageBubble'
import { Composer } from './Composer'
import { ArrowLeft, Lock, RefreshCw, AlertCircle, FileText } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

export function ChatThread({
  conversation,
  messages = [],
  currentUserId,
  onSendMessage,
  onBack,
  onCloseConversation,
  onReopenConversation,
  loading,
  loadingMessages,
  loadingMore,
  onLoadMore,
  hasMore,
  hasMoreMessages,
  sending,
  error,
  theme = 'citizen',
}) {
  const { user } = useAuth()
  const activeUserId = currentUserId || user?.id || user?._id
  const bottomRef = useRef(null)

  const isLoading = loading || loadingMessages
  const hasMorePages = hasMore || hasMoreMessages

  // Auto-scroll to bottom on fresh messages
  useEffect(() => {
    if (messages.length <= 30) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages.length])

  if (!conversation) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
        <p className="text-sm font-semibold text-slate-600">Select a conversation</p>
        <p className="text-xs text-slate-400">Pick an active thread to view messages.</p>
      </div>
    )
  }

  const isClosed = conversation.status === 'closed'
  const isSuperAdminTheme = theme === 'superadmin'

  const headerBg = isSuperAdminTheme ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
  const textTitle = isSuperAdminTheme ? 'text-white' : 'text-slate-900'
  const textSub = isSuperAdminTheme ? 'text-slate-400' : 'text-slate-500'
  const containerBg = isSuperAdminTheme ? 'bg-slate-950' : 'bg-slate-50/50'

  return (
    <div className={`flex-1 flex flex-col h-full ${containerBg} overflow-hidden`}>
      {/* Header */}
      <div className={`p-3.5 ${headerBg} border-b flex items-center justify-between gap-3 shadow-sm`}>
        <div className="flex items-center gap-2 min-w-0">
          {onBack && (
            <button
              onClick={onBack}
              className="md:hidden p-1.5 text-slate-400 hover:text-slate-200 rounded-lg hover:bg-slate-800"
            >
              <ArrowLeft size={16} />
            </button>
          )}

          <div className="min-w-0">
            <h3 className={`text-xs sm:text-sm font-bold ${textTitle} truncate`}>
              {conversation.subject || 'Conversation Thread'}
            </h3>
            <p className={`text-[10px] ${textSub} truncate`}>
              {conversation.participantLabel || conversation.participantName || 'Desk'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isClosed ? (
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                <Lock size={10} /> Closed
              </span>
              {onReopenConversation && (
                <button
                  onClick={onReopenConversation}
                  className="text-xs font-semibold text-[#E65100] hover:underline px-2 py-1"
                >
                  Reopen
                </button>
              )}
            </div>
          ) : (
            onCloseConversation && (
              <button
                onClick={onCloseConversation}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 px-2 py-1 rounded hover:bg-slate-100"
              >
                Close Thread
              </button>
            )
          )}
        </div>
      </div>

      {/* Linked Report Bar */}
      {conversation.report && (
        <div className="bg-amber-50/80 border-b border-amber-200/60 px-4 py-2 flex items-center justify-between text-xs text-amber-900">
          <div className="flex items-center gap-2 truncate">
            <FileText size={13} className="text-[#E65100] shrink-0" />
            <span className="truncate font-medium">
              Linked to: <strong>{conversation.report.title || conversation.report.ticketId || 'Civic Report'}</strong>
            </span>
          </div>
          <span className="text-[10px] uppercase font-mono font-bold px-2 py-0.5 rounded bg-white/80 border border-amber-200 shrink-0">
            {conversation.report.status || 'Active'}
          </span>
        </div>
      )}

      {/* Error banner */}
      {error && (
        <div className="bg-rose-50 border-b border-rose-200 px-3 py-1.5 text-xs text-rose-700 flex items-center gap-1.5">
          <AlertCircle size={13} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Messages Stream */}
      <div className="flex-1 overflow-y-auto p-4 flex flex-col-reverse" aria-live="polite">
        <div ref={bottomRef} />

        {isLoading && messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 text-slate-400">
            <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mb-2" />
            <p className="text-xs">Loading messages…</p>
          </div>
        ) : (
          messages.map((m) => {
            const isOwn =
              m.sender === activeUserId ||
              m.sender?._id === activeUserId ||
              m.senderId === activeUserId ||
              m.isOwnMessage;

            return (
              <MessageBubble
                key={m._id}
                message={m}
                isOwn={isOwn}
                theme={theme}
              />
            );
          })
        )}

        {hasMorePages && (
          <div className="text-center my-3">
            <button
              onClick={onLoadMore}
              disabled={loadingMore}
              className="text-xs font-semibold text-indigo-500 hover:underline inline-flex items-center gap-1 disabled:opacity-50"
            >
              {loadingMore && <RefreshCw size={11} className="animate-spin" />}
              <span>Load older messages</span>
            </button>
          </div>
        )}
      </div>

      {/* Composer */}
      <Composer onSend={onSendMessage} disabled={isClosed} theme={theme} />
    </div>
  )
}

export default ChatThread
