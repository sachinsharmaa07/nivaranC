import React from 'react'
import { ConversationItem } from './ConversationItem'
import { MessageSquare, Inbox } from 'lucide-react'

export function ConversationList({
  conversations = [],
  activeId,
  selectedId,
  onSelect,
  loading = false,
  emptyMessage,
  emptyTitle = 'No conversations',
  emptyDescription = 'Start a new inquiry or check other tabs.',
  theme = 'citizen',
}) {
  const currentSelectedId = selectedId || activeId
  const spinnerBorder =
    theme === 'admin'
      ? 'border-[#0B2545]'
      : theme === 'staff'
      ? 'border-[#00875A]'
      : theme === 'superadmin'
      ? 'border-indigo-500'
      : 'border-[#E65100]'

  if (loading && conversations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-slate-400 min-h-[300px]">
        <div className={`w-6 h-6 border-2 ${spinnerBorder} border-t-transparent rounded-full animate-spin mb-2`} />
        <p className="text-xs">Loading conversations…</p>
      </div>
    )
  }

  if (conversations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center text-slate-400 min-h-[300px] space-y-2">
        <Inbox className="w-8 h-8 text-slate-300" />
        <p className="text-xs font-semibold text-slate-700">{emptyMessage || emptyTitle}</p>
        <p className="text-[11px] text-slate-400 max-w-xs">{emptyDescription}</p>
      </div>
    )
  }

  return (
    <div className="divide-y divide-slate-100 overflow-y-auto">
      {conversations.map((conv) => (
        <ConversationItem
          key={conv._id}
          conversation={conv}
          isSelected={currentSelectedId === conv._id}
          onClick={() => onSelect(conv)}
          theme={theme}
        />
      ))}
    </div>
  )
}

export default ConversationList
