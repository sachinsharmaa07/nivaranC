import React, { useState, useEffect } from 'react';
import SuperAdminLayout from './SuperAdminLayout';
import { 
  Inbox, 
  Search, 
  Mail, 
  Reply, 
  Trash2, 
  CheckCircle2, 
  Clock, 
  Archive, 
  AlertCircle, 
  Send, 
  ExternalLink,
  Building2,
  Phone,
  User,
  Filter,
  Check,
  ChevronRight,
  MessageSquare,
  X
} from 'lucide-react';
import api from '../../utils/api';

const CATEGORY_LABELS = {
  general: { label: 'General Inquiry', color: 'bg-slate-100 text-slate-700 border-slate-200' },
  grievance_help: { label: 'Grievance Assistance', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  ulb_partnership: { label: 'Municipal Partnership', color: 'bg-purple-50 text-purple-700 border-purple-200' },
  rti_inquiry: { label: 'SLA / Service Inquiry', color: 'bg-rose-50 text-rose-700 border-rose-200' },
  technical_issue: { label: 'Technical Support', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  press_media: { label: 'Press & Media', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  other: { label: 'Other', color: 'bg-slate-100 text-slate-600 border-slate-200' },
};

const STATUS_BADGES = {
  unread: { label: 'Unread', bg: 'bg-amber-100 text-amber-800 border-amber-200', icon: Clock },
  read: { label: 'Read', bg: 'bg-blue-50 text-blue-700 border-blue-200', icon: Check },
  replied: { label: 'Replied', bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2 },
  archived: { label: 'Archived', bg: 'bg-slate-100 text-slate-600 border-slate-200', icon: Archive },
};

export default function SuperAdminContacts() {
  const [messages, setMessages] = useState([]);
  const [stats, setStats] = useState({ total: 0, unread: 0, read: 0, replied: 0, archived: 0 });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMessage, setSelectedMessage] = useState(null);
  
  // Feedback banners
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Reply modal state
  const [isReplyOpen, setIsReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);

  // Admin notes state
  const [adminNotes, setAdminNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  const showSuccess = (msg) => {
    setSuccessMsg(msg);
    setErrorMsg('');
    setTimeout(() => setSuccessMsg(''), 5000);
  };

  const showError = (msg) => {
    setErrorMsg(msg);
    setSuccessMsg('');
    setTimeout(() => setErrorMsg(''), 5000);
  };

  const fetchMessages = async () => {
    try {
      setLoading(true);
      const params = {};
      if (activeTab !== 'all') params.status = activeTab;
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const res = await api.get('/api/superadmin/contacts', { params });
      const contactItems = res.data?.messages || res.data?.data || [];
      setMessages(contactItems);
      if (res.data?.stats) {
        setStats(res.data.stats);
      }
      // If an inquiry was selected, update its reference
      if (selectedMessage) {
        const updated = contactItems.find(m => m._id === selectedMessage._id);
        if (updated) setSelectedMessage(updated);
      }
    } catch (err) {
      console.error('Failed to load contact inquiries:', err);
      showError('Failed to load citizen inquiries');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMessages();
  }, [activeTab]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchMessages();
  };

  const handleSelectMessage = async (msg) => {
    setSelectedMessage(msg);
    setAdminNotes(msg.adminNotes || '');
    
    // Auto-mark as read if unread
    if (msg.status === 'unread') {
      try {
        await api.patch(`/api/superadmin/contacts/${msg._id}/status`, { status: 'read' });
        // Update local state without full reload
        setMessages(prev => prev.map(m => m._id === msg._id ? { ...m, status: 'read' } : m));
        setStats(prev => ({
          ...prev,
          unread: Math.max(0, prev.unread - 1),
          read: prev.read + 1
        }));
        setSelectedMessage(prev => prev ? { ...prev, status: 'read' } : null);
      } catch (err) {
        console.error('Failed to mark read', err);
      }
    }
  };

  const handleStatusChange = async (messageId, newStatus) => {
    try {
      const res = await api.patch(`/api/superadmin/contacts/${messageId}/status`, { status: newStatus });
      if (res.data?.success) {
        showSuccess(`Inquiry marked as ${newStatus}`);
        setMessages(prev => prev.map(m => m._id === messageId ? { ...m, status: newStatus } : m));
        if (selectedMessage && selectedMessage._id === messageId) {
          setSelectedMessage(prev => ({ ...prev, status: newStatus }));
        }
        fetchMessages();
      }
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to update status');
    }
  };

  const handleSaveNotes = async () => {
    if (!selectedMessage) return;
    try {
      setSavingNotes(true);
      const res = await api.patch(`/api/superadmin/contacts/${selectedMessage._id}/status`, {
        status: selectedMessage.status,
        adminNotes
      });
      if (res.data?.success) {
        showSuccess('Confidential SuperAdmin notes saved');
        setSelectedMessage(prev => ({ ...prev, adminNotes }));
        setMessages(prev => prev.map(m => m._id === selectedMessage._id ? { ...m, adminNotes } : m));
      }
    } catch (err) {
      showError('Failed to save notes');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim() || !selectedMessage) return;

    try {
      setSubmittingReply(true);
      const res = await api.post(`/api/superadmin/contacts/${selectedMessage._id}/reply`, {
        replyMessage: replyText.trim()
      });

      if (res.data?.success) {
        showSuccess(`Official reply transmitted to ${selectedMessage.email} successfully!`);
        setReplyText('');
        setIsReplyOpen(false);
        if (res.data.contact) {
          setSelectedMessage(res.data.contact);
          setMessages(prev => prev.map(m => m._id === res.data.contact._id ? res.data.contact : m));
        }
        fetchMessages();
      }
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to dispatch reply');
    } finally {
      setSubmittingReply(false);
    }
  };

  const handleDelete = async (messageId) => {
    if (!window.confirm('Are you sure you want to permanently delete this inquiry record? This action will be recorded in the audit log.')) {
      return;
    }

    try {
      const res = await api.delete(`/api/superadmin/contacts/${messageId}`);
      if (res.data?.success) {
        showSuccess('Inquiry record deleted and action audited');
        if (selectedMessage && selectedMessage._id === messageId) {
          setSelectedMessage(null);
        }
        fetchMessages();
      }
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to delete record');
    }
  };

  return (
    <SuperAdminLayout title="Citizen Inquiries & Liaison Inbox">
      <div className="space-y-6">

        {/* Feedback Alert Banners */}
        {successMsg && (
          <div className="p-4 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-2xl text-xs font-bold shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
            <button onClick={() => setSuccessMsg('')} className="text-emerald-500 hover:text-emerald-700">
              <X size={14} />
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="p-4 bg-rose-50 text-rose-800 border border-rose-200 rounded-2xl text-xs font-bold shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle size={16} className="text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button onClick={() => setErrorMsg('')} className="text-rose-500 hover:text-rose-700">
              <X size={14} />
            </button>
          </div>
        )}

        {/* Metric Cards Banner */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <button 
            onClick={() => setActiveTab('all')}
            className={`p-4 rounded-xl border text-left transition-all ${
              activeTab === 'all' 
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-900 shadow-sm' 
                : 'bg-white border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="text-xs uppercase font-bold tracking-wider text-slate-500">All Inquiries</div>
            <div className="text-2xl font-black text-slate-900 mt-1">{stats.total}</div>
          </button>

          <button 
            onClick={() => setActiveTab('unread')}
            className={`p-4 rounded-xl border text-left transition-all ${
              activeTab === 'unread' 
                ? 'bg-amber-500/15 border-amber-500 text-amber-950 shadow-sm ring-1 ring-amber-500/30' 
                : 'bg-white border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between text-xs uppercase font-bold tracking-wider text-amber-600">
              <span>Unread</span>
              {stats.unread > 0 && <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>}
            </div>
            <div className="text-2xl font-black text-amber-700 mt-1">{stats.unread}</div>
          </button>

          <button 
            onClick={() => setActiveTab('read')}
            className={`p-4 rounded-xl border text-left transition-all ${
              activeTab === 'read' 
                ? 'bg-blue-500/10 border-blue-500/30 text-blue-900 shadow-sm' 
                : 'bg-white border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="text-xs uppercase font-bold tracking-wider text-blue-600">Under Review</div>
            <div className="text-2xl font-black text-blue-700 mt-1">{stats.read}</div>
          </button>

          <button 
            onClick={() => setActiveTab('replied')}
            className={`p-4 rounded-xl border text-left transition-all ${
              activeTab === 'replied' 
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-900 shadow-sm' 
                : 'bg-white border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="text-xs uppercase font-bold tracking-wider text-emerald-600">Dispatched</div>
            <div className="text-2xl font-black text-emerald-700 mt-1">{stats.replied}</div>
          </button>

          <button 
            onClick={() => setActiveTab('archived')}
            className={`p-4 rounded-xl border text-left transition-all ${
              activeTab === 'archived' 
                ? 'bg-slate-200 border-slate-400 text-slate-900 shadow-sm' 
                : 'bg-white border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="text-xs uppercase font-bold tracking-wider text-slate-500">Archived</div>
            <div className="text-2xl font-black text-slate-700 mt-1">{stats.archived}</div>
          </button>
        </div>

        {/* Filter & Search Bar */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
          <form onSubmit={handleSearchSubmit} className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search citizen name, email, subject, or message content..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-24 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 bg-slate-50/50"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 py-1 bg-slate-900 text-white rounded text-xs font-semibold hover:bg-slate-800 transition-colors"
            >
              Filter
            </button>
          </form>

          <div className="flex items-center gap-2 w-full md:w-auto justify-end">
            <button
              onClick={fetchMessages}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              Refresh
            </button>
          </div>
        </div>

        {/* Master / Detail Split View */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* Left Column: Messages List (5 cols) */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col h-[700px]">
            <div className="p-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                Inquiries ({messages.length})
              </span>
              <span className="text-[11px] text-slate-400">
                Sorted by most recent
              </span>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {loading ? (
                <div className="p-8 text-center text-slate-400 text-sm">
                  Loading inquiries...
                </div>
              ) : messages.length === 0 ? (
                <div className="p-8 text-center text-slate-500 space-y-2">
                  <Inbox className="w-8 h-8 mx-auto text-slate-300" />
                  <p className="font-medium text-sm">No inquiries in this view</p>
                  <p className="text-xs text-slate-400">Try changing status filters or search query.</p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isSelected = selectedMessage?._id === msg._id;
                  const cat = CATEGORY_LABELS[msg.category] || CATEGORY_LABELS.other;
                  const st = STATUS_BADGES[msg.status] || STATUS_BADGES.unread;

                  return (
                    <div
                      key={msg._id}
                      onClick={() => handleSelectMessage(msg)}
                      className={`p-4 cursor-pointer transition-all border-l-4 ${
                        isSelected 
                          ? 'bg-amber-50/40 border-l-amber-500' 
                          : msg.status === 'unread'
                            ? 'bg-amber-500/[0.03] border-l-amber-400 hover:bg-slate-50'
                            : 'border-l-transparent hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-bold text-slate-900 text-sm truncate">
                          {msg.name}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${st.bg}`}>
                          {st.label}
                        </span>
                      </div>

                      <div className="text-xs font-semibold text-slate-800 line-clamp-1 mb-1">
                        {msg.subject}
                      </div>

                      <div className="text-xs text-slate-500 line-clamp-2 mb-2 font-normal">
                        {msg.message}
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-100/60">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${cat.color}`}>
                          {cat.label}
                        </span>
                        <span>
                          {new Date(msg.createdAt).toLocaleDateString('en-IN', {
                            month: 'short',
                            day: 'numeric'
                          })}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Inquiry Details & Reply Workspace (7 cols) */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col h-[700px]">
            {selectedMessage ? (
              <div className="flex-1 flex flex-col overflow-y-auto">
                {/* Header Actions */}
                <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-500">Status:</span>
                    <select
                      value={selectedMessage.status}
                      onChange={(e) => handleStatusChange(selectedMessage._id, e.target.value)}
                      className="text-xs font-semibold bg-white border border-slate-300 rounded-md px-2 py-1 focus:ring-1 focus:ring-amber-500"
                    >
                      <option value="unread">Unread</option>
                      <option value="read">Under Review (Read)</option>
                      <option value="replied">Replied</option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setIsReplyOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold shadow-sm transition-colors"
                    >
                      <Reply className="w-3.5 h-3.5" />
                      Send Official Reply
                    </button>
                    <button
                      onClick={() => handleDelete(selectedMessage._id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                      title="Delete record"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Message Body Content */}
                <div className="p-6 space-y-6 flex-1">
                  
                  {/* Subject & Time */}
                  <div>
                    <h2 className="text-xl font-bold text-slate-900 leading-snug">
                      {selectedMessage.subject}
                    </h2>
                    <div className="text-xs text-slate-500 mt-1">
                      Received on {new Date(selectedMessage.createdAt).toLocaleString('en-IN', {
                        dateStyle: 'full',
                        timeStyle: 'short'
                      })}
                    </div>
                  </div>

                  {/* Citizen Identity & Contact Pill */}
                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/80 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="flex items-center gap-2 text-slate-700">
                      <User className="w-4 h-4 text-slate-400 shrink-0" />
                      <div>
                        <div className="font-bold text-slate-900">{selectedMessage.name}</div>
                        <div className="text-[11px] text-slate-500">Citizen Inquirer</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-slate-700">
                      <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                      <a href={`mailto:${selectedMessage.email}`} className="text-amber-700 hover:underline font-mono truncate">
                        {selectedMessage.email}
                      </a>
                    </div>
                    {selectedMessage.phone && (
                      <div className="flex items-center gap-2 text-slate-700">
                        <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                        <span className="font-mono">{selectedMessage.phone}</span>
                      </div>
                    )}
                    {selectedMessage.municipality && (
                      <div className="flex items-center gap-2 text-slate-700">
                        <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                        <span className="font-semibold text-slate-800">
                          {selectedMessage.municipality.name} ({selectedMessage.municipality.state})
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Message Prose */}
                  <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-inner">
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                      Inquiry Narrative
                    </div>
                    <p className="text-slate-800 text-sm whitespace-pre-wrap leading-relaxed">
                      {selectedMessage.message}
                    </p>
                  </div>

                  {/* Reply Thread History */}
                  {selectedMessage.replies && selectedMessage.replies.length > 0 && (
                    <div className="space-y-3">
                      <div className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        Official Reply Chronicle ({selectedMessage.replies.length})
                      </div>
                      
                      {selectedMessage.replies.map((rep, idx) => (
                        <div key={idx} className="bg-emerald-50/60 border border-emerald-200/80 rounded-xl p-4 text-xs space-y-2">
                          <div className="flex items-center justify-between font-semibold text-emerald-900">
                            <span>Dispatched by {rep.repliedByName || 'SuperAdmin Liaison'}</span>
                            <span className="text-[11px] text-emerald-700 font-normal">
                              {new Date(rep.sentAt).toLocaleString('en-IN', {
                                dateStyle: 'medium',
                                timeStyle: 'short'
                              })}
                            </span>
                          </div>
                          <p className="text-slate-800 whitespace-pre-wrap bg-white/80 p-3 rounded-lg border border-emerald-100">
                            {rep.message}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* SuperAdmin Internal Notes */}
                  <div className="border-t border-slate-200 pt-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                        Internal SuperAdmin Notes
                      </label>
                      <button
                        onClick={handleSaveNotes}
                        disabled={savingNotes}
                        className="text-xs font-semibold text-amber-700 hover:text-amber-800 disabled:opacity-50"
                      >
                        {savingNotes ? 'Saving...' : 'Save Note'}
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="Add confidential notes, assignment tags, or follow-up notes for internal records..."
                      className="w-full text-xs p-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500 bg-slate-50/50"
                    />
                  </div>

                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 space-y-3">
                <MessageSquare className="w-12 h-12 text-slate-200" />
                <div className="font-bold text-slate-700 text-base">Select an inquiry to read and respond</div>
                <p className="text-xs max-w-sm text-slate-400">
                  Select any citizen message from the left to view in detail, change handling status, save internal notes, or dispatch an official email reply.
                </p>
              </div>
            )}
          </div>

        </div>

        {/* Modal: Compose & Dispatch Reply */}
        {isReplyOpen && selectedMessage && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Dispatch Official Reply
                  </h3>
                  <p className="text-xs text-slate-500">
                    Sending response to <span className="font-mono font-semibold text-slate-800">{selectedMessage.email}</span>
                  </p>
                </div>
                <button
                  onClick={() => setIsReplyOpen(false)}
                  className="text-slate-400 hover:text-slate-600 text-sm font-bold p-1"
                >
                  ✕
                </button>
              </div>

              <div className="bg-slate-50 rounded-lg p-3 text-xs space-y-1 border border-slate-200">
                <div className="text-slate-500 font-medium">Original Citizen Inquiry:</div>
                <div className="text-slate-800 font-medium truncate">"{selectedMessage.subject}"</div>
              </div>

              <form onSubmit={handleSendReply} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Official Liaison Response:
                  </label>
                  <textarea
                    rows={6}
                    required
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write your comprehensive reply. This message will be sent directly to the citizen's registered email address with official Nivaran header and branding..."
                    className="w-full text-sm p-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsReplyOpen(false)}
                    className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingReply || !replyText.trim()}
                    className="inline-flex items-center gap-2 px-5 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold shadow-md transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {submittingReply ? 'Dispatching Email...' : 'Send Official Response'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      </div>
    </SuperAdminLayout>
  );
}
