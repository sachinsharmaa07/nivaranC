import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Newspaper, Plus, Trash2, Edit3, ExternalLink, Image as ImageIcon,
  CheckCircle2, AlertCircle, RefreshCw, Eye, EyeOff, Sparkles, Upload, Shield
} from 'lucide-react'
import api from '../../utils/api'
import SuperAdminLayout from './SuperAdminLayout'

export default function SuperAdminCivicUpdates() {
  const [updates, setUpdates] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  // Modal State for Add / Edit
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [formSubmitting, setFormSubmitting] = useState(false)

  // Form Fields
  const [formData, setFormData] = useState({
    title: '',
    label: '',
    body: '',
    tag: 'Update',
    link: '',
    linkText: 'Explore More',
    order: 0,
    imageUrl: '',
    isActive: true,
  })
  const [selectedFile, setSelectedFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')

  const fetchUpdates = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get('/api/superadmin/updates')
      setUpdates(res.data.data || [])
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load civic updates')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchUpdates()
  }, [fetchUpdates])

  const openAddModal = () => {
    setEditingId(null)
    setFormData({
      title: '',
      label: 'The Signal (ਚੇਤਨਾ)',
      body: '',
      tag: 'Notice',
      link: '',
      linkText: 'Explore More',
      order: updates.length + 1,
      imageUrl: '',
      isActive: true,
    })
    setSelectedFile(null)
    setPreviewUrl('')
    setModalOpen(true)
  }

  const openEditModal = (item) => {
    setEditingId(item._id)
    setFormData({
      title: item.title || '',
      label: item.label || '',
      body: item.body || '',
      tag: item.tag || 'Update',
      link: item.link || '',
      linkText: item.linkText || 'Explore More',
      order: item.order || 0,
      imageUrl: item.image || '',
      isActive: item.isActive !== undefined ? item.isActive : true,
    })
    setSelectedFile(null)
    setPreviewUrl(item.image || '')
    setModalOpen(true)
  }

  const handleFileChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      setSelectedFile(file)
      setPreviewUrl(URL.createObjectURL(file))
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormSubmitting(true)
    setError('')
    setSuccessMsg('')

    try {
      const data = new FormData()
      data.append('title', formData.title)
      data.append('label', formData.label)
      data.append('body', formData.body)
      data.append('tag', formData.tag)
      data.append('link', formData.link)
      data.append('linkText', formData.linkText)
      data.append('order', formData.order)
      data.append('imageUrl', formData.imageUrl)
      data.append('isActive', formData.isActive)

      if (selectedFile) {
        data.append('image', selectedFile)
      }

      if (editingId) {
        await api.put(`/api/superadmin/updates/${editingId}`, data, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
        setSuccessMsg('Civic update modified successfully.')
      } else {
        await api.post('/api/superadmin/updates', data, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
        setSuccessMsg('New civic update published to landing page carousel.')
      }

      setModalOpen(false)
      fetchUpdates()
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save civic update')
    } finally {
      setFormSubmitting(false)
    }
  }

  const handleDelete = async (id, title, isDefault) => {
    const warningMsg = isDefault
      ? `⚠️ "${title}" is a DEFAULT chapter built into the platform narrative.\n\nDeleting it will remove it from the landing page carousel permanently.\nAre you sure you want to remove this default chapter?`
      : `Are you sure you want to delete the bulletin "${title}"?`
    if (!window.confirm(warningMsg)) return
    try {
      await api.delete(`/api/superadmin/updates/${id}`)
      setSuccessMsg('Civic update deleted successfully.')
      fetchUpdates()
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete update')
    }
  }

  return (
    <SuperAdminLayout
      title="Civic Atelier & Updates"
      subtitle="Publish, curate, and schedule broadcast bulletins displayed on the Sovereign Landing Page carousel."
    >
      <div className="space-y-6">
        {/* Top Action Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white/70 backdrop-blur-md p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Newspaper className="h-5 w-5 text-orange-600" />
              <span>Broadcast Bulletin Registry</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Updates curated here appear directly in Section 4 ("A Civic Atelier") of the citizen landing portal.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchUpdates}
              disabled={loading}
              className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition shadow-sm"
              title="Refresh updates"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-orange-600' : ''}`} />
            </button>
            <button
              onClick={openAddModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-md shadow-orange-600/20 transition active:scale-95"
            >
              <Plus className="h-4 w-4" />
              <span>Add Civic Update</span>
            </button>
          </div>
        </div>

        {/* Notifications */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2 shadow-sm"
            >
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </motion.div>
          )}
          {successMsg && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 shadow-sm"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* List of Updates */}
        {loading ? (
          <div className="p-12 text-center bg-white rounded-2xl border border-slate-200/80">
            <RefreshCw className="h-6 w-6 animate-spin text-orange-600 mx-auto mb-2" />
            <p className="text-xs text-slate-500 font-medium">Fetching broadcast bulletins...</p>
          </div>
        ) : updates.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-2xl border border-dashed border-slate-300">
            <Newspaper className="h-10 w-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-sm font-bold text-slate-800">No Custom Civic Updates Published</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4">
              The landing page is currently displaying the 3 default baseline chapters (The Signal, The Response, The Outcome).
            </p>
            <button
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition shadow-sm"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create First Bulletin</span>
            </button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {updates.map((item) => (
              <div
                key={item._id}
                className="group relative flex flex-col justify-between overflow-hidden rounded-2xl bg-white border border-slate-200/90 shadow-sm hover:shadow-md transition"
              >
                {/* Background image preview header */}
                <div className="relative h-44 w-full bg-slate-900 overflow-hidden">
                  <img
                    src={item.image}
                    alt={item.title}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

                  {/* Badges */}
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between text-[10px]">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono bg-black/60 backdrop-blur-md px-2 py-0.5 rounded text-amber-300 border border-amber-400/30 font-bold">
                        Order: #{item.order}
                      </span>
                      {item.isDefault && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider backdrop-blur-md border bg-indigo-500/25 text-indigo-200 border-indigo-400/40">
                          <Shield className="h-2.5 w-2.5" />
                          Default
                        </span>
                      )}
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider backdrop-blur-md border ${
                        item.isActive
                          ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30'
                          : 'bg-slate-700/60 text-slate-300 border-slate-500/30'
                      }`}
                    >
                      {item.isActive ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                      {item.isActive ? 'Active' : 'Draft'}
                    </span>
                  </div>

                  <div className="absolute bottom-3 left-3 right-3">
                    <span className="text-[10px] uppercase font-bold text-amber-300 tracking-wider">
                      {item.label}
                    </span>
                    <h3 className="text-base font-bold text-white line-clamp-1">{item.title}</h3>
                  </div>
                </div>

                {/* Content body */}
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed mb-4">
                    {item.body}
                  </p>

                  <div className="border-t border-slate-100 pt-3 flex items-center justify-between text-xs">
                    {item.link ? (
                      <a
                        href={item.link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-600 hover:underline"
                      >
                        <span>{item.linkText || 'Read more'}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="text-[11px] text-slate-400 font-medium">Internal slide</span>
                    )}

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => openEditModal(item)}
                        className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 transition"
                        title="Edit bulletin"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(item._id, item.title, item.isDefault)}
                        className="p-1.5 rounded-lg border border-slate-200 hover:bg-rose-50 text-rose-600 transition"
                        title={item.isDefault ? "Delete default chapter" : "Delete bulletin"}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Add / Edit Modal */}
        <AnimatePresence>
          {modalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl border border-slate-200"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-orange-600" />
                    <span>{editingId ? 'Modify Civic Bulletin' : 'Add New Civic Bulletin'}</span>
                  </h3>
                  <button
                    onClick={() => setModalOpen(false)}
                    className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  >
                    ✕
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                  {/* Title & Tag */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2 space-y-1">
                      <label className="font-bold text-slate-700">Headline / Title *</label>
                      <input
                        type="text"
                        required
                        value={formData.title}
                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                        placeholder="e.g. Clean City Winter Drive 2026"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold text-slate-700">Tag / Badge</label>
                      <input
                        type="text"
                        value={formData.tag}
                        onChange={(e) => setFormData({ ...formData, tag: e.target.value })}
                        placeholder="e.g. Drive, Notice"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                      />
                    </div>
                  </div>

                  {/* Label / Sub-eyebrow */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="font-bold text-slate-700">Sub-heading / Category Label</label>
                      <input
                        type="text"
                        value={formData.label}
                        onChange={(e) => setFormData({ ...formData, label: e.target.value })}
                        placeholder="e.g. Special Advisory (ਵਿਸ਼ੇਸ਼ ਸੂਚਨਾ)"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold text-slate-700">Carousel Order</label>
                      <input
                        type="number"
                        value={formData.order}
                        onChange={(e) => setFormData({ ...formData, order: e.target.value })}
                        placeholder="Order sequence (e.g. 4)"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                      />
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">Content Body *</label>
                    <textarea
                      rows={4}
                      required
                      value={formData.body}
                      onChange={(e) => setFormData({ ...formData, body: e.target.value })}
                      placeholder="Write the summary or alert details that will be featured in the carousel..."
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                    />
                  </div>

                  {/* Background Image Upload or Link */}
                  <div className="space-y-2 rounded-2xl bg-slate-50 p-3.5 border border-slate-200">
                    <label className="font-bold text-slate-800 flex items-center justify-between">
                      <span>Background Image (Upload or Direct URL)</span>
                      <ImageIcon className="h-4 w-4 text-slate-400" />
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] text-slate-500 mb-1 block">Option A: Direct Image URL</label>
                        <input
                          type="url"
                          value={formData.imageUrl}
                          onChange={(e) => {
                            setFormData({ ...formData, imageUrl: e.target.value })
                            if (!selectedFile) setPreviewUrl(e.target.value)
                          }}
                          placeholder="https://example.com/banner.jpg"
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-orange-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] text-slate-500 mb-1 block">Option B: Upload File</label>
                        <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-3 py-2 cursor-pointer hover:bg-slate-100 transition">
                          <Upload className="h-3.5 w-3.5 text-slate-500" />
                          <span className="text-[11px] text-slate-600 truncate">
                            {selectedFile ? selectedFile.name : 'Choose image file...'}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleFileChange}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>

                    {previewUrl && (
                      <div className="mt-2 relative h-28 w-full rounded-xl overflow-hidden border border-slate-200 bg-black">
                        <img src={previewUrl} alt="Preview" className="h-full w-full object-cover" />
                        <span className="absolute bottom-1 right-2 text-[10px] text-white/90 bg-black/60 px-2 py-0.5 rounded backdrop-blur-md">
                          Live Preview
                        </span>
                      </div>
                    )}
                  </div>

                  {/* External Link */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="font-bold text-slate-700">External URL / Action Link (Optional)</label>
                      <input
                        type="url"
                        value={formData.link}
                        onChange={(e) => setFormData({ ...formData, link: e.target.value })}
                        placeholder="https://example.com/more-info"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-orange-500 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold text-slate-700">Link Action Text</label>
                      <input
                        type="text"
                        value={formData.linkText}
                        onChange={(e) => setFormData({ ...formData, linkText: e.target.value })}
                        placeholder="e.g. Read Gazette Notice"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-orange-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Status Toggle */}
                  <div className="flex items-center gap-2 pt-2">
                    <input
                      type="checkbox"
                      id="isActive"
                      checked={formData.isActive}
                      onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                      className="rounded text-orange-600 focus:ring-orange-500 h-4 w-4 cursor-pointer"
                    />
                    <label htmlFor="isActive" className="font-bold text-slate-700 cursor-pointer">
                      Publish immediately to Landing Page Carousel
                    </label>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={formSubmitting}
                      className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold shadow-md shadow-orange-600/20 disabled:opacity-50"
                    >
                      {formSubmitting ? 'Saving...' : editingId ? 'Update Bulletin' : 'Publish Bulletin'}
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </SuperAdminLayout>
  )
}
