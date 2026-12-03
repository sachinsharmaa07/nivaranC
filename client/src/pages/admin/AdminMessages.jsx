import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../utils/api';
import { useMessaging } from '../../components/messaging/useMessaging';
import ConversationList from '../../components/messaging/ConversationList';
import ChatThread from '../../components/messaging/ChatThread';
import BroadcastModal from '../../components/messaging/BroadcastModal';
import AdminNavbar from '../../components/AdminNavbar';

const AdminMessages = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryConversationId = searchParams.get('id');
  const activeTabParam = searchParams.get('tab') || 'citizens';

  const [activeTab, setActiveTab] = useState(activeTabParam); // citizens, staff, superadmin
  const [filterStatus, setFilterStatus] = useState('all'); // all, open, closed
  const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState(false);
  
  // Citizen block modal state
  const [blockingCitizen, setBlockingCitizen] = useState(null);
  const [blockDurationHours, setBlockDurationHours] = useState(24);
  const [blockReason, setBlockReason] = useState('');
  const [blockingLoading, setBlockingLoading] = useState(false);

  // Map active tab to conversation type for the hook
  const conversationType =
    activeTab === 'citizens'
      ? 'citizen_admin'
      : activeTab === 'staff'
      ? 'admin_staff'
      : 'superadmin_cityadmin';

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
    reopenConversation,
    broadcastToStaff,
    fetchConversations
  } = useMessaging({ type: conversationType });

  // Update URL on tab change
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setActiveConversation(null);
    setSearchParams({ tab });
  };

  // Re-fetch conversations when switching tabs
  useEffect(() => {
    fetchConversations({ type: conversationType });
  }, [conversationType, fetchConversations]);

  // Handle direct conversation linking via query parameter
  useEffect(() => {
    if (queryConversationId && conversations.length > 0 && activeConversation?._id !== queryConversationId) {
      const found = conversations.find((c) => c._id === queryConversationId);
      if (found) {
        setActiveConversation(found);
      }
    }
  }, [queryConversationId, conversations, activeConversation?._id, setActiveConversation]);

  const handleSelectConversation = (conv) => {
    setActiveConversation(conv);
    setSearchParams({ tab: activeTab, id: conv._id });
  };

  const handleBackToList = () => {
    setActiveConversation(null);
    setSearchParams({ tab: activeTab });
  };

  const handleBlockSubmit = async (e) => {
    e.preventDefault();
    if (!blockingCitizen || !blockReason.trim()) return;

    setBlockingLoading(true);
    try {
      await api.patch(`/api/messages/citizens/${blockingCitizen._id}/block`, {
        durationHours: blockDurationHours,
        reason: blockReason.trim()
      });
      alert(`Citizen messaging suspended for ${blockDurationHours} hours.`);
      setBlockingCitizen(null);
      setBlockReason('');
      fetchConversations();
    } catch (err) {
      console.error('Error blocking citizen:', err);
      alert(err.response?.data?.message || 'Failed to suspend citizen messaging.');
    } finally {
      setBlockingLoading(false);
    }
  };

  const filteredConversations = conversations.filter((c) => {
    if (filterStatus === 'all') return true;
    return c.status === filterStatus;
  });

  return (
    <div className="min-h-screen bg-[#EDF1F7]">
      <AdminNavbar />

      <div className="pt-24 pb-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-200 gap-4">
            <div>
              <h1 className="text-2xl font-bold text-[#0B2545] font-sans">Municipal Message Center</h1>
              <p className="text-sm text-slate-500 mt-1">
                Shared inbox for municipal administration: citizen inquiries, staff communication, and state leadership.
              </p>
            </div>
            {activeTab === 'staff' && (
              <button
                onClick={() => setIsBroadcastModalOpen(true)}
                className="inline-flex items-center justify-center px-4 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-[#0B2545] hover:bg-[#134074] transition"
              >
                <svg className="w-5 h-5 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
                </svg>
                Broadcast to Staff
              </button>
            )}
          </div>

          {/* Tab Navigation */}
          <div className="flex border-b border-slate-200 mt-4">
            {[
              { id: 'citizens', label: 'Citizen Inquiries' },
              { id: 'staff', label: 'Field Staff' },
              { id: 'superadmin', label: 'Super Admin Leadership' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id)}
                className={`py-3 px-6 text-sm font-medium border-b-2 transition -mb-px flex items-center gap-2 ${
                  activeTab === tab.id
                    ? 'border-[#0B2545] text-[#0B2545] font-semibold'
                    : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Filter bar for threads */}
          <div className="flex items-center justify-between mt-4 mb-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Status:</span>
              {['all', 'open', 'closed'].map((status) => (
                <button
                  key={status}
                  onClick={() => setFilterStatus(status)}
                  className={`px-3 py-1 rounded-full text-xs font-medium capitalize transition ${
                    filterStatus === status
                      ? 'bg-slate-200 text-slate-800 font-semibold'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>

            {activeConversation && activeConversation.type === 'citizen_admin' && activeConversation.citizen && (
              <button
                onClick={() => setBlockingCitizen(activeConversation.citizen)}
                className="text-xs text-rose-600 hover:text-rose-800 font-medium underline"
              >
                Suspend Citizen Messaging
              </button>
            )}
          </div>

          {/* Main Content: Split layout */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden min-h-[640px]">
            {/* Thread List Pane */}
            <div
              className={`md:col-span-4 border-r border-slate-200 bg-slate-50/50 flex flex-col ${
                activeConversation ? 'hidden md:flex' : 'flex'
              }`}
            >
              <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-800 capitalize">
                  {activeTab} Threads
                </span>
                <span className="text-xs text-slate-500">{filteredConversations.length} total</span>
              </div>
              <ConversationList
                conversations={filteredConversations}
                activeId={activeConversation?._id}
                onSelect={handleSelectConversation}
                loading={loadingConversations}
                emptyMessage={`No ${activeTab} conversations found.`}
                theme="admin"
              />
            </div>

            {/* Chat Thread Pane */}
            <div
              className={`md:col-span-8 flex flex-col ${
                !activeConversation ? 'hidden md:flex' : 'flex'
              }`}
            >
              {activeConversation ? (
                <ChatThread
                  conversation={activeConversation}
                  messages={messages}
                  loadingMessages={loadingMessages}
                  hasMoreMessages={hasMoreMessages}
                  onLoadMore={loadMoreMessages}
                  onSendMessage={sendMessage}
                  onCloseConversation={closeConversation}
                  onReopenConversation={reopenConversation}
                  onBack={handleBackToList}
                  theme="admin"
                />
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
                  <svg className="w-16 h-16 mb-4 text-slate-200" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                    />
                  </svg>
                  <h3 className="text-base font-semibold text-slate-700">Select a conversation</h3>
                  <p className="text-sm text-slate-500 max-w-sm mt-1">
                    Choose a thread from the list on the left to review messages, post updates, or change resolution status.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Broadcast to Staff Modal */}
      <BroadcastModal
        isOpen={isBroadcastModalOpen}
        onClose={() => setIsBroadcastModalOpen(false)}
        onSubmit={async ({ body, department }) => {
          await broadcastToStaff({ body, departmentId: department });
          setIsBroadcastModalOpen(false);
          fetchConversations({ type: conversationType });
        }}
        type="staff"
        theme="admin"
      />

      {/* Citizen Block Modal */}
      {blockingCitizen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-2">Suspend Citizen Messaging</h3>
            <p className="text-sm text-slate-500 mb-4">
              Temporarily restrict <strong>{blockingCitizen.name || 'this citizen'}</strong> from creating new threads or posting messages.
            </p>

            <form onSubmit={handleBlockSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Suspension Duration
                </label>
                <select
                  value={blockDurationHours}
                  onChange={(e) => setBlockDurationHours(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-slate-900"
                >
                  <option value={24}>24 Hours (1 Day)</option>
                  <option value={72}>72 Hours (3 Days)</option>
                  <option value={168}>168 Hours (7 Days)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Reason for Suspension (Required)
                </label>
                <textarea
                  required
                  rows={3}
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  placeholder="e.g., Harassment, continuous spamming, abusive language..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setBlockingCitizen(null)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={blockingLoading || !blockReason.trim()}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium shadow-sm transition"
                >
                  {blockingLoading ? 'Applying...' : 'Confirm Suspension'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminMessages;
