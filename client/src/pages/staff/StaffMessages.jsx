import React, { useEffect } from 'react';
import { useMessaging } from '../../components/messaging/useMessaging';
import ChatThread from '../../components/messaging/ChatThread';
import StaffNavbar from '../../components/StaffNavbar';

const StaffMessages = () => {
  const {
    conversations,
    loadingConversations,
    activeConversation,
    setActiveConversation,
    messages,
    loadingMessages,
    hasMoreMessages,
    loadMoreMessages,
    sendMessage,
    closeConversation,
    reopenConversation
  } = useMessaging({ type: 'admin_staff' });

  // For staff, there is only one direct conversation with their municipal admin team
  useEffect(() => {
    if (conversations.length > 0 && !activeConversation) {
      setActiveConversation(conversations[0]);
    }
  }, [conversations, activeConversation, setActiveConversation]);

  return (
    <div className="min-h-screen bg-[#F0FDF4]">
      <StaffNavbar />

      <div className="py-6 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto">
          {/* Header */}
          <div className="pb-6 border-b border-emerald-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-[#00875A] font-sans">Staff Communication Portal</h1>
              <p className="text-sm text-emerald-700/80 mt-1">
                Direct line to your municipal administrative desk. Receive broadcasts, instructions, and report field inquiries.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
                <span className="w-2 h-2 rounded-full bg-emerald-500 mr-1.5 animate-pulse"></span>
                Admin Desk Connected
              </span>
            </div>
          </div>

          {/* Content Area */}
          <div className="mt-6 bg-white border border-emerald-100 rounded-xl shadow-sm overflow-hidden min-h-[640px] flex flex-col">
            {loadingConversations ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8">
                <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mb-4" />
                <p className="text-sm text-emerald-700">Connecting to municipal admin desk...</p>
              </div>
            ) : activeConversation ? (
              <ChatThread
                conversation={activeConversation}
                messages={messages}
                loadingMessages={loadingMessages}
                hasMoreMessages={hasMoreMessages}
                onLoadMore={loadMoreMessages}
                onSendMessage={sendMessage}
                onCloseConversation={closeConversation}
                onReopenConversation={reopenConversation}
                theme="staff"
              />
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
                <svg className="w-16 h-16 mb-4 text-emerald-200" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
                <h3 className="text-base font-semibold text-slate-700">No active thread found</h3>
                <p className="text-sm text-slate-500 max-w-sm mt-1">
                  Your direct communication thread with the administration office will appear here once initialized.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default StaffMessages;
