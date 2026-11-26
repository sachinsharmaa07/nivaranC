import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useMessaging } from '../../components/messaging/useMessaging';
import ConversationList from '../../components/messaging/ConversationList';
import ChatThread from '../../components/messaging/ChatThread';
import NewConversationModal from '../../components/messaging/NewConversationModal';
import CitizenNavbar from '../../components/CitizenNavbar';

const CitizenMessages = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryConversationId = searchParams.get('id');
  const queryReportId = searchParams.get('reportId');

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
    createConversation,
    closeConversation,
    reopenConversation
  } = useMessaging({ type: 'citizen_admin' });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all'); // all, open, closed

  // Handle URL query parameters for direct navigation
  useEffect(() => {
    if (queryConversationId && conversations.length > 0 && activeConversation?._id !== queryConversationId) {
      const found = conversations.find((c) => c._id === queryConversationId);
      if (found) {
        setActiveConversation(found);
      }
    }
  }, [queryConversationId, conversations, activeConversation?._id, setActiveConversation]);

  // Handle pre-filling report modal if reportId is passed
  useEffect(() => {
    if (queryReportId) {
      setIsModalOpen(true);
    }
  }, [queryReportId]);

  const handleSelectConversation = (conv) => {
    setActiveConversation(conv);
    setSearchParams({ id: conv._id });
  };

  const handleBackToList = () => {
    setActiveConversation(null);
    setSearchParams({});
  };

  const filteredConversations = conversations.filter((c) => {
    if (filterStatus === 'all') return true;
    return c.status === filterStatus;
  });

  return (
    <div className="min-h-screen bg-[#FFFDF9]">
      <CitizenNavbar />

      <div className="pt-24 pb-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-amber-100 gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 font-serif">City Office Messages</h1>
              <p className="text-sm text-gray-600 mt-1">
                Communicate directly with your municipality officials regarding civic issues and inquiries.
              </p>
            </div>
            <button
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center justify-center px-4 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-amber-600 hover:bg-amber-700 transition"
            >
              <svg className="w-5 h-5 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Contact City Office
            </button>
          </div>

          {/* Filter bar for threads */}
          <div className="flex items-center gap-2 mt-4 mb-4">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Status:</span>
            {['all', 'open', 'closed'].map((status) => (
              <button
                key={status}
                onClick={() => setFilterStatus(status)}
                className={`px-3 py-1 rounded-full text-xs font-medium capitalize transition ${
                  filterStatus === status
                    ? 'bg-amber-100 text-amber-800 font-semibold'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          {/* Main Content: Split layout */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 bg-white border border-amber-100/60 rounded-xl shadow-sm overflow-hidden min-h-[640px]">
            {/* Thread List Pane */}
            <div
              className={`md:col-span-4 border-r border-amber-100/60 bg-amber-50/10 flex flex-col ${
                activeConversation ? 'hidden md:flex' : 'flex'
              }`}
            >
              <div className="p-4 border-b border-amber-100/60 flex items-center justify-between">
                <span className="text-sm font-semibold text-gray-800">Your Conversations</span>
                <span className="text-xs text-gray-500">{filteredConversations.length} threads</span>
              </div>
              <ConversationList
                conversations={filteredConversations}
                activeId={activeConversation?._id}
                onSelect={handleSelectConversation}
                loading={loadingConversations}
                emptyMessage="No conversations found with your city office."
                theme="citizen"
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
                  theme="citizen"
                />
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-gray-400">
                  <svg className="w-16 h-16 mb-4 text-amber-200" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                    />
                  </svg>
                  <h3 className="text-base font-semibold text-gray-700">Select a thread</h3>
                  <p className="text-sm text-gray-500 max-w-sm mt-1">
                    Choose an existing conversation from the list or start a new inquiry with your city administration.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Start New Conversation Modal */}
      <NewConversationModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          if (queryReportId) {
            searchParams.delete('reportId');
            setSearchParams(searchParams);
          }
        }}
        onSubmit={async (data) => {
          const newConv = await createConversation(data);
          setIsModalOpen(false);
          if (queryReportId) {
            searchParams.delete('reportId');
            setSearchParams(searchParams);
          }
          if (newConv) {
            setActiveConversation(newConv);
            setSearchParams({ id: newConv._id });
          }
        }}
        prefillReportId={queryReportId}
        theme="citizen"
      />
    </div>
  );
};

export default CitizenMessages;
