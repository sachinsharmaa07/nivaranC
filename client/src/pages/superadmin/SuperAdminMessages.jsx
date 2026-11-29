import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Building2, Megaphone, Plus, X, Send, AlertCircle } from 'lucide-react';
import api from '../../utils/api';
import { useMessaging } from '../../components/messaging/useMessaging';
import ConversationList from '../../components/messaging/ConversationList';
import ChatThread from '../../components/messaging/ChatThread';
import BroadcastModal from '../../components/messaging/BroadcastModal';
import SuperAdminLayout from './SuperAdminLayout';

const SuperAdminMessages = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryConversationId = searchParams.get('id');

  const [filterStatus, setFilterStatus] = useState('all');
  const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState(false);
  const [isNewCityModalOpen, setIsNewCityModalOpen] = useState(false);

  // Municipalities list for starting new city threads & broadcasts
  const [municipalities, setMunicipalities] = useState([]);
  const [selectedMuniId, setSelectedMuniId] = useState('');
  const [initialMessage, setInitialMessage] = useState('');
  const [creatingThread, setCreatingThread] = useState(false);
  const [createError, setCreateError] = useState('');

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
    reopenConversation,
    broadcastToCities,
    fetchConversations
  } = useMessaging({ type: 'superadmin_cityadmin' });

  useEffect(() => {
    const fetchMunicipalities = async () => {
      try {
        const res = await api.get('/api/municipalities');
        const list = res.data?.municipalities || res.data || [];
        setMunicipalities(Array.isArray(list) ? list : []);
      } catch (err) {
        console.error('Failed to load municipalities:', err);
      }
    };
    fetchMunicipalities();
  }, []);

  // Handle direct navigation via id param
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
    setSearchParams({ id: conv._id });
  };

  const handleBackToList = () => {
    setActiveConversation(null);
    setSearchParams({});
  };

  const handleStartCityThread = async (e) => {
    e.preventDefault();
    if (!selectedMuniId || !initialMessage.trim()) return;

    setCreatingThread(true);
    setCreateError('');
    try {
      const conv = await createConversation({
        type: 'superadmin_cityadmin',
        municipalityId: selectedMuniId,
        body: initialMessage.trim(),
      });
      setIsNewCityModalOpen(false);
      setSelectedMuniId('');
      setInitialMessage('');
      if (conv) {
        setActiveConversation(conv);
        setSearchParams({ id: conv._id });
      }
    } catch (err) {
      setCreateError(err.response?.data?.message || err.message || 'Failed to start city conversation');
    } finally {
      setCreatingThread(false);
    }
  };

  const filteredConversations = conversations.filter((c) => {
    if (filterStatus === 'all') return true;
    return c.status === filterStatus;
  });

  return (
    <SuperAdminLayout
      title="Municipal Oversight Desk"
      subtitle="Direct bilateral communication and nationwide broadcasts to municipal administrations"
    >
      <div className="space-y-4">
        {/* Header Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200 gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#1C3557] tracking-tight">
              Oversight Dispatch &amp; Channels
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Connect directly with city administrators across onboarded Urban Local Bodies.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setIsNewCityModalOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-[#1C3557] bg-white border border-slate-200 hover:bg-slate-50 shadow-sm transition"
            >
              <Plus size={15} />
              Message a City
            </button>
            <button
              onClick={() => setIsBroadcastModalOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#1C3557] hover:bg-[#132640] shadow-sm transition"
            >
              <Megaphone size={14} className="text-[#FFD700]" />
              Broadcast to Cities
            </button>
          </div>
        </div>

        {/* Filter bar */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Status:</span>
          {['all', 'open', 'closed'].map((status) => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={`px-3 py-1 rounded-full text-xs font-semibold capitalize transition ${
                filterStatus === status
                  ? 'bg-[#1C3557] text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        {/* Main Content: Split layout */}
        <div className="grid grid-cols-1 md:grid-cols-12 bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden min-h-[620px]">
          {/* Thread List Pane */}
          <div
            className={`md:col-span-4 border-r border-slate-200 bg-slate-50/60 flex flex-col ${
              activeConversation ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="p-4 border-b border-slate-200 bg-white flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#1C3557]">
                Municipalities
              </span>
              <span className="text-[11px] font-mono text-slate-500">
                {filteredConversations.length} {filteredConversations.length === 1 ? 'city' : 'cities'}
              </span>
            </div>
            <ConversationList
              conversations={filteredConversations}
              activeId={activeConversation?._id}
              onSelect={handleSelectConversation}
              loading={loadingConversations}
              emptyMessage="No municipal oversight conversations yet."
              emptyDescription="Click 'Message a City' above to start a direct line with any city administration."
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
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 bg-slate-50/30">
                <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mb-4 text-[#1C3557]/40">
                  <Building2 size={32} />
                </div>
                <h3 className="text-sm font-bold text-[#1C3557]">Select a Municipality</h3>
                <p className="text-xs text-slate-500 max-w-sm mt-1">
                  Choose an Urban Local Body on the left to review directives and operational coordination, or click <strong>Message a City</strong> to initiate a new line.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Start New City Conversation Modal */}
      {isNewCityModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Building2 size={18} className="text-[#1C3557]" />
                <h3 className="text-base font-bold text-[#1C3557]">Message City Administration</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsNewCityModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            {createError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle size={14} className="shrink-0" />
                <span>{createError}</span>
              </div>
            )}

            <form onSubmit={handleStartCityThread} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Select Municipality
                </label>
                <select
                  required
                  value={selectedMuniId}
                  onChange={(e) => setSelectedMuniId(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1C3557]/20 focus:border-[#1C3557]"
                >
                  <option value="">— Choose an Urban Local Body —</option>
                  {municipalities.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.name}{m.state ? `, ${m.state}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Directive / Message
                </label>
                <textarea
                  required
                  rows={4}
                  maxLength={2000}
                  value={initialMessage}
                  onChange={(e) => setInitialMessage(e.target.value)}
                  placeholder="Write your message to this city's administration team..."
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1C3557]/20 focus:border-[#1C3557] resize-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewCityModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingThread || !selectedMuniId || !initialMessage.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1C3557] hover:bg-[#132640] text-white text-xs font-bold disabled:opacity-50 transition"
                >
                  <Send size={13} />
                  {creatingThread ? 'Opening...' : 'Send Message'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Broadcast to Cities Modal */}
      <BroadcastModal
        isOpen={isBroadcastModalOpen}
        onClose={() => setIsBroadcastModalOpen(false)}
        onSubmit={async ({ subject, body }) => {
          await broadcastToCities({ subject, body });
          setIsBroadcastModalOpen(false);
          fetchConversations({ type: 'superadmin_cityadmin' });
        }}
        title="Broadcast Announcement to All Cities"
        targetType="cities"
        cities={municipalities}
      />
    </SuperAdminLayout>
  );
};

export default SuperAdminMessages;
