import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import api from '../../utils/api'
import AdminNavbar from '../../components/AdminNavbar'

const SECTORS_LIST = [
  { key: 'ROADS', displayName: 'Roads & Footpaths', icon: '🛣️' },
  { key: 'WATER', displayName: 'Water Supply', icon: '💧' },
  { key: 'SEWERAGE', displayName: 'Sewerage & Drainage', icon: '🚰' },
  { key: 'STREET_LIGHTING', displayName: 'Street Lighting', icon: '💡' },
  { key: 'ELECTRICITY', displayName: 'Electricity', icon: '⚡' },
  { key: 'SOLID_WASTE', displayName: 'Solid Waste & Sanitation', icon: '♻️' },
  { key: 'PARKS', displayName: 'Parks & Horticulture', icon: '🌳' },
  { key: 'TRAFFIC_ENFORCEMENT', displayName: 'Traffic Enforcement', icon: '🚦' },
  { key: 'PUBLIC_HEALTH', displayName: 'Public Health', icon: '🏥' },
  { key: 'ANIMAL', displayName: 'Animal Control', icon: '🐾' },
  { key: 'ENFORCEMENT', displayName: 'Municipal Enforcement', icon: '🛡️' },
]

const AGENCY_TYPES = [
  { value: 'municipal', label: 'Municipal Wing', icon: '🏛️', desc: 'Direct internal city department with municipal field staff' },
  { value: 'state_dept', label: 'State Department', icon: '🏢', desc: 'State Government line ministry or apex department' },
  { value: 'utility', label: 'Utility Board', icon: '⚡', desc: 'Autonomous power, water, or telecom statutory board' },
  { value: 'police', label: 'Police / Law Enforcement', icon: '👮', desc: 'Traffic police or civil enforcement agency' },
  { value: 'other', label: 'Other External Agency', icon: '🌐', desc: 'Third-party concessionaire or external contractor' },
]

function AdminDepartments() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'departments') // 'departments' | 'categories'

  const [departments, setDepartments] = useState([])
  const [activeDepartmentsList, setActiveDepartmentsList] = useState([])
  const [categorySettings, setCategorySettings] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingCats, setLoadingCats] = useState(false)
  const [total, setTotal] = useState(0)

  // Filters for Departments
  const [sectorFilter, setSectorFilter] = useState(searchParams.get('sector') || '')
  const [typeFilter, setTypeFilter] = useState(searchParams.get('type') || '')
  const [activeFilter, setActiveFilter] = useState(searchParams.get('active') || '')
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '')
  const [page, setPage] = useState(1)
  const limit = 50

  // Category search filter & sector filter
  const [categorySearch, setCategorySearch] = useState('')
  const [categorySectorFilter, setCategorySectorFilter] = useState('')

  // Feedback notifications
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')

  // Modals & Forms for Department
  const [showFormModal, setShowFormModal] = useState(false)
  const [editingDept, setEditingDept] = useState(null)
  const [formErrors, setFormErrors] = useState({})
  const [formData, setFormData] = useState({
    name: '',
    sector: 'ROADS',
    agencyType: 'municipal',
    agencyCode: '',
    description: '',
    notes: '',
    helplinePhone: '',
    phone: '',
    email: '',
    website: '',
    address: '',
    officeHours: '',
  })

  // Modals & Forms for Category Settings
  const [showCatSettingsModal, setShowCatSettingsModal] = useState(false)
  const [selectedCatSetting, setSelectedCatSetting] = useState(null)
  const [catFormErrors, setCatFormErrors] = useState({})
  const [catFormData, setCatFormData] = useState({
    isEnabled: true,
    severityOverride: '',
    slaHoursOverride: '',
    routeToDepartment: '',
  })
  const [catSaving, setCatSaving] = useState(false)

  // Confirmation Modals
  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false,
    title: '',
    message: '',
    actionType: '',
    deptId: null,
    deptName: '',
    categoryId: null,
  })

  useEffect(() => {
    fetchDepartments()
    fetchActiveDepartmentsForSelect()
  }, [sectorFilter, typeFilter, activeFilter, searchQuery, page])

  useEffect(() => {
    fetchCategorySettings()
  }, [])

  const fetchActiveDepartmentsForSelect = async () => {
    try {
      const res = await api.get('/api/admin/departments', { params: { isActive: true, limit: 100 } })
      setActiveDepartmentsList(res.data.items || [])
    } catch (err) {
      console.error('Error fetching active departments for select:', err)
    }
  }

  const fetchCategorySettings = async () => {
    try {
      setLoadingCats(true)
      const res = await api.get('/api/admin/category-settings')
      setCategorySettings(res.data.settings || [])
    } catch (err) {
      console.error('Error fetching category settings:', err)
    } finally {
      setLoadingCats(false)
    }
  }

  const fetchDepartments = async () => {
    try {
      setLoading(true)
      setError('')
      const params = { page, limit }
      if (sectorFilter) params.sector = sectorFilter
      if (typeFilter === 'external') params.isExternal = true
      if (typeFilter === 'municipal') params.isExternal = false
      if (activeFilter !== '') params.isActive = activeFilter === 'true'
      if (searchQuery.trim()) params.search = searchQuery.trim()

      const res = await api.get('/api/admin/departments', { params })
      setDepartments(res.data.items || [])
      setTotal(res.data.total || 0)
    } catch (err) {
      console.error('Error fetching departments:', err)
      setError(err.response?.data?.message || 'Failed to load departments')
    } finally {
      setLoading(false)
    }
  }

  const openCreateModal = () => {
    setEditingDept(null)
    setFormData({
      name: '',
      sector: 'ROADS',
      agencyType: 'municipal',
      agencyCode: '',
      description: '',
      notes: '',
      helplinePhone: '',
      phone: '',
      email: '',
      website: '',
      address: '',
      officeHours: '',
    })
    setFormErrors({})
    setShowFormModal(true)
  }

  const openEditModal = (dept) => {
    setEditingDept(dept)
    setFormData({
      name: dept.name || '',
      sector: dept.sector || 'ROADS',
      agencyType: dept.agencyType || 'municipal',
      agencyCode: dept.agencyCode || '',
      description: dept.description || '',
      notes: dept.notes || '',
      helplinePhone: dept.contact?.helplinePhone || '',
      phone: dept.contact?.phone || '',
      email: dept.contact?.email || '',
      website: dept.contact?.website || '',
      address: dept.contact?.address || '',
      officeHours: dept.contact?.officeHours || '',
    })
    setFormErrors({})
    setShowFormModal(true)
  }

  const validateForm = () => {
    const errors = {}
    if (!formData.name.trim() || formData.name.trim().length < 2 || formData.name.trim().length > 80) {
      errors.name = 'Name must be between 2 and 80 characters'
    }
    if (!formData.sector) {
      errors.sector = 'Sector is required'
    }
    if (formData.agencyCode && !/^[A-Z0-9-]+$/.test(formData.agencyCode.trim().toUpperCase())) {
      errors.agencyCode = 'Agency Code may only contain uppercase letters, numbers, and hyphens'
    }
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errors.email = 'Invalid email address format'
    }
    if (formData.notes && formData.notes.length > 500) {
      errors.notes = 'Notes cannot exceed 500 characters'
    }
    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSaveDepartment = async (e) => {
    e.preventDefault()
    if (!validateForm()) return

    setMsg('')
    setError('')

    const payload = {
      name: formData.name.trim(),
      sector: formData.sector,
      agencyType: formData.agencyType,
      agencyCode: formData.agencyCode.trim() ? formData.agencyCode.trim().toUpperCase() : null,
      description: formData.description.trim(),
      notes: formData.notes.trim(),
      contact: {
        helplinePhone: formData.helplinePhone.trim(),
        phone: formData.phone.trim(),
        email: formData.email.trim(),
        website: formData.website.trim(),
        address: formData.address.trim(),
        officeHours: formData.officeHours.trim(),
      },
    }

    try {
      if (editingDept) {
        const res = await api.patch(`/api/admin/departments/${editingDept._id}`, payload)
        setMsg(res.data.notice ? `Department updated. ${res.data.notice}` : 'Department updated successfully!')
      } else {
        await api.post('/api/admin/departments', payload)
        setMsg('Department created successfully!')
      }
      setShowFormModal(false)
      fetchDepartments()
      fetchActiveDepartmentsForSelect()
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save department')
    }
  }

  const promptSetPrimary = (dept) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Set as Primary Sector Receiver',
      message: `Set "${dept.name}" as the primary receiver for sector "${dept.sectorDisplayName || dept.sector}"? Any new reports in this sector without category overrides will route here automatically.`,
      actionType: 'set-primary',
      deptId: dept._id,
      deptName: dept.name,
    })
  }

  const promptDeactivate = (dept) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Deactivate Department',
      message: `Are you sure you want to deactivate "${dept.name}"? If this department has open reports or assigned staff, deactivation will be blocked by system rules.`,
      actionType: 'deactivate',
      deptId: dept._id,
      deptName: dept.name,
    })
  }

  const handleConfirmAction = async () => {
    const { actionType, deptId, categoryId } = confirmDialog
    setConfirmDialog({ isOpen: false, title: '', message: '', actionType: '', deptId: null, deptName: '', categoryId: null })
    setMsg('')
    setError('')

    try {
      if (actionType === 'set-primary') {
        const res = await api.post(`/api/admin/departments/${deptId}/set-primary`)
        setMsg(res.data.message || 'Primary department set successfully!')
        fetchDepartments()
      } else if (actionType === 'deactivate') {
        const res = await api.post(`/api/admin/departments/${deptId}/deactivate`)
        setMsg(res.data.message || 'Department deactivated successfully!')
        fetchDepartments()
        fetchActiveDepartmentsForSelect()
      } else if (actionType === 'activate') {
        const res = await api.post(`/api/admin/departments/${deptId}/activate`)
        setMsg(res.data.message || 'Department activated successfully!')
        fetchDepartments()
        fetchActiveDepartmentsForSelect()
      } else if (actionType === 'reset-category') {
        const res = await api.delete(`/api/admin/category-settings/${categoryId}`)
        setMsg(res.data.message || 'Category settings reset to defaults')
        fetchCategorySettings()
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Action failed')
    }
  }

  const handleToggleVerify = async (dept) => {
    setMsg('')
    setError('')
    try {
      const res = await api.post(`/api/admin/departments/${dept._id}/verify`, {
        verified: !dept.verified,
      })
      setMsg(res.data.message || 'Verification status updated')
      fetchDepartments()
    } catch (err) {
      setError(err.response?.data?.message || 'Verification update failed')
    }
  }

  // Category Settings Handlers
  const openEditCategoryModal = (cat) => {
    setSelectedCatSetting(cat)
    setCatFormData({
      isEnabled: cat.isEnabled !== false,
      severityOverride: cat.severityOverride !== null ? String(cat.severityOverride) : '',
      slaHoursOverride: cat.slaHoursOverride !== null ? String(cat.slaHoursOverride) : '',
      routeToDepartment: cat.routeToDepartment?._id || '',
    })
    setCatFormErrors({})
    setShowCatSettingsModal(true)
  }

  const handleSaveCategorySettings = async (e) => {
    e.preventDefault()
    if (!selectedCatSetting) return

    const errors = {}
    if (catFormData.severityOverride !== '') {
      const s = Number(catFormData.severityOverride)
      if (!Number.isInteger(s) || s < 1 || s > 10) {
        errors.severityOverride = 'Severity override must be an integer between 1 and 10'
      }
    }
    if (catFormData.slaHoursOverride !== '') {
      const h = Number(catFormData.slaHoursOverride)
      if (!Number.isInteger(h) || h < 1 || h > 720) {
        errors.slaHoursOverride = 'SLA hours override must be a positive integer up to 720'
      }
    }
    if (Object.keys(errors).length > 0) {
      setCatFormErrors(errors)
      return
    }

    if (selectedCatSetting.isEnabled && !catFormData.isEnabled) {
      const confirmed = window.confirm(
        'Citizens in your city will no longer be able to report this category. Existing reports are not affected. Proceed?'
      )
      if (!confirmed) return
    }

    setCatSaving(true)
    setCatFormErrors({})

    const payload = {
      isEnabled: catFormData.isEnabled,
      severityOverride: catFormData.severityOverride !== '' ? Number(catFormData.severityOverride) : null,
      slaHoursOverride: catFormData.slaHoursOverride !== '' ? Number(catFormData.slaHoursOverride) : null,
      routeToDepartment: catFormData.routeToDepartment ? catFormData.routeToDepartment : null,
    }

    try {
      await api.put(`/api/admin/category-settings/${selectedCatSetting.categoryId}`, payload)
      setMsg(`Settings for "${selectedCatSetting.name}" updated successfully!`)
      setShowCatSettingsModal(false)
      fetchCategorySettings()
    } catch (err) {
      setCatFormErrors({
        server: err.response?.data?.message || 'Failed to update category settings',
      })
    } finally {
      setCatSaving(false)
    }
  }

  const promptResetCategory = (cat) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Reset Category Settings',
      message: `Reset all custom settings for "${cat.name}" back to national defaults? Any overrides will be deleted.`,
      actionType: 'reset-category',
      categoryId: cat.categoryId,
      deptName: cat.name,
    })
  }

  const filteredCategories = categorySettings.filter((c) => {
    const matchesSearch = !categorySearch.trim() || 
      c.name.toLowerCase().includes(categorySearch.toLowerCase()) ||
      (c.sector && c.sector.toLowerCase().includes(categorySearch.toLowerCase()))
    const matchesSector = !categorySectorFilter || c.sector === categorySectorFilter
    return matchesSearch && matchesSector
  })

  // Derived sector stats
  const totalSectorsCount = SECTORS_LIST.length
  const primaryMappedCount = departments.filter((d) => d.isPrimary).length
  const externalAgenciesCount = departments.filter((d) => d.isExternal).length

  return (
    <div className="min-h-screen bg-[#EDF1F7] flex flex-col font-sans selection:bg-[#B8860B]/20 selection:text-[#1C3557]">
      <AdminNavbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Top Sovereign Header Banner */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#1C3557] via-[#133E68] to-[#1C3557] p-6 sm:p-8 text-white shadow-xl border border-white/10">
          <div className="absolute -top-16 -right-16 w-64 h-64 bg-[#B8860B]/15 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-16 -left-16 w-64 h-64 bg-[#1D6FA4]/20 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[11px] font-bold tracking-widest uppercase text-[#FFB366]">
                <span>🏛️ Municipal Structure Matrix</span>
                <span>•</span>
                <span>RTS Act Tier 1 Config</span>
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white font-display">
                City Operations Configuration
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
                Direct municipal departments, state boards, and external statutory agencies. Configure primary triage receivers, dispatch boundaries, and citizen category SLAs.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={openCreateModal}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#B8860B] to-[#9A7009] text-white text-xs sm:text-sm font-bold shadow-lg shadow-[#B8860B]/25 hover:brightness-110 active:scale-95 transition flex items-center gap-2"
              >
                <span>➕</span>
                <span>Add Department / Agency</span>
              </button>
            </div>
          </div>

          {/* Quick HUD Counters */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-white/10 text-xs">
            <div className="bg-white/5 backdrop-blur-md rounded-xl p-3 border border-white/10">
              <span className="text-[10px] uppercase font-bold text-slate-400">Total Departments</span>
              <p className="text-xl font-black text-white mt-0.5">{total}</p>
            </div>
            <div className="bg-white/5 backdrop-blur-md rounded-xl p-3 border border-white/10">
              <span className="text-[10px] uppercase font-bold text-slate-400">External Agencies</span>
              <p className="text-xl font-black text-[#FFB366] mt-0.5">{externalAgenciesCount}</p>
            </div>
            <div className="bg-white/5 backdrop-blur-md rounded-xl p-3 border border-white/10">
              <span className="text-[10px] uppercase font-bold text-slate-400">Sector Primary Set</span>
              <p className="text-xl font-black text-emerald-400 mt-0.5">{primaryMappedCount} / {totalSectorsCount}</p>
            </div>
            <div className="bg-white/5 backdrop-blur-md rounded-xl p-3 border border-white/10">
              <span className="text-[10px] uppercase font-bold text-slate-400">Custom Category Tuning</span>
              <p className="text-xl font-black text-sky-400 mt-0.5">
                {categorySettings.filter((c) => c.severityOverride || c.slaHoursOverride || c.routeToDepartment || !c.isEnabled).length}
              </p>
            </div>
          </div>
        </div>

        {/* Tab Strip */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-100/80 border border-slate-200 shadow-[inset_0_1px_2px_rgba(0,0,0,0.06)] w-fit">
          <button
            onClick={() => {
              setActiveTab('departments')
              setSearchParams({ tab: 'departments' })
            }}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 ${
              activeTab === 'departments'
                ? 'bg-[#1C3557] text-white shadow-[0_2px_8px_rgba(28,53,87,0.28)]'
                : 'text-slate-600 hover:text-[#1C3557] hover:bg-white/70'
            }`}
          >
            <span>🏛️ Departments & Line Agencies</span>
            <span className={`text-[11px] px-2 py-0.5 rounded-full font-black ${
              activeTab === 'departments' ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-700'
            }`}>
              {departments.length}
            </span>
          </button>

          <button
            onClick={() => {
              setActiveTab('categories')
              setSearchParams({ tab: 'categories' })
            }}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 ${
              activeTab === 'categories'
                ? 'bg-[#1C3557] text-white shadow-[0_2px_8px_rgba(28,53,87,0.28)]'
                : 'text-slate-600 hover:text-[#1C3557] hover:bg-white/70'
            }`}
          >
            <span>🏷️ City Category Tuning & Routing</span>
            <span className={`text-[11px] px-2 py-0.5 rounded-full font-black ${
              activeTab === 'categories' ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-700'
            }`}>
              {categorySettings.length}
            </span>
          </button>
        </div>

        {/* Alerts / Notice banner */}
        <AnimatePresence>
          {msg && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm rounded-2xl font-semibold flex items-center justify-between shadow-sm"
            >
              <div className="flex items-center gap-2">
                <span className="text-base">✅</span>
                <span>{msg}</span>
              </div>
              <button onClick={() => setMsg('')} className="text-emerald-500 hover:text-emerald-700 font-bold p-1">✕</button>
            </motion.div>
          )}

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm rounded-2xl font-semibold flex items-center justify-between shadow-sm"
            >
              <div className="flex items-center gap-2">
                <span className="text-base">⚠️</span>
                <span>{error}</span>
              </div>
              <button onClick={() => setError('')} className="text-rose-500 hover:text-rose-700 font-bold p-1">✕</button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* TAB 1: DEPARTMENTS & LINE AGENCIES */}
        {activeTab === 'departments' && (
          <div className="space-y-4">
            {/* Filter Ribbon */}
            <div className="bg-white/80 backdrop-blur-xl rounded-2xl border border-slate-200/80 p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Search */}
                <div className="relative min-w-[200px] flex-1 sm:flex-initial">
                  <span className="absolute left-3 top-2.5 text-slate-400 text-xs">🔍</span>
                  <input
                    type="text"
                    placeholder="Search name or code..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full text-xs py-2 pl-8 pr-3 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1C3557]/20 font-medium"
                  />
                </div>

                {/* Sector Filter */}
                <select
                  value={sectorFilter}
                  onChange={(e) => setSectorFilter(e.target.value)}
                  className="text-xs py-2 px-3 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-slate-700 font-semibold cursor-pointer"
                >
                  <option value="">All Civic Sectors</option>
                  {SECTORS_LIST.map((s) => (
                    <option key={s.key} value={s.key}>{s.icon} {s.displayName}</option>
                  ))}
                </select>

                {/* Type Filter */}
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="text-xs py-2 px-3 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-slate-700 font-semibold cursor-pointer"
                >
                  <option value="">All Agency Types</option>
                  <option value="municipal">🏛️ Municipal Wings Only</option>
                  <option value="external">🏢 External Line Agencies Only</option>
                </select>

                {/* Active Filter */}
                <select
                  value={activeFilter}
                  onChange={(e) => setActiveFilter(e.target.value)}
                  className="text-xs py-2 px-3 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-slate-700 font-semibold cursor-pointer"
                >
                  <option value="">All Statuses</option>
                  <option value="true">🟢 Active Only</option>
                  <option value="false">⚪ Inactive Only</option>
                </select>

                {(sectorFilter || typeFilter || activeFilter !== '' || searchQuery) && (
                  <button
                    onClick={() => {
                      setSectorFilter('')
                      setTypeFilter('')
                      setActiveFilter('')
                      setSearchQuery('')
                      setPage(1)
                    }}
                    className="text-xs text-slate-500 hover:text-slate-800 font-bold px-2 py-1.5 rounded-lg hover:bg-slate-100 transition"
                  >
                    Reset Filters
                  </button>
                )}
              </div>

              <div className="text-xs text-slate-500 font-medium self-end lg:self-auto">
                Showing <span className="font-bold text-slate-900">{departments.length}</span> of <span className="font-bold text-slate-900">{total}</span> agencies
              </div>
            </div>

            {/* Department Master Table / Cards */}
            <div className="bg-white/80 backdrop-blur-xl rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-black uppercase tracking-wider text-slate-500">
                      <th className="py-3.5 px-5">Department / Statutory Agency</th>
                      <th className="py-3.5 px-4">Sector</th>
                      <th className="py-3.5 px-4">Jurisdiction</th>
                      <th className="py-3.5 px-4 text-center">Primary Receiver</th>
                      <th className="py-3.5 px-4 text-center">Operational Status</th>
                      <th className="py-3.5 px-4 text-center">Active Staff</th>
                      <th className="py-3.5 px-4 text-center">Open Incidents</th>
                      <th className="py-3.5 px-5 text-right">Directives</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loading ? (
                      <tr>
                        <td colSpan="8" className="py-16 text-center text-slate-400">
                          <div className="flex flex-col items-center justify-center gap-2">
                            <span className="w-6 h-6 border-2 border-[#1C3557] border-t-transparent rounded-full animate-spin" />
                            <span className="text-xs font-semibold">Querying Department Matrix...</span>
                          </div>
                        </td>
                      </tr>
                    ) : departments.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="py-16 text-center text-slate-400">
                          <p className="font-bold text-slate-600">No departments or line agencies found</p>
                          <p className="text-xs mt-1">Try broadening your search or clear applied filters.</p>
                        </td>
                      </tr>
                    ) : (
                      departments.map((d) => (
                        <tr key={d._id} className="hover:bg-slate-50/80 transition duration-150">
                          {/* Name & Details */}
                          <td className="py-4 px-5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-slate-900 text-sm">{d.name}</span>
                              {d.agencyCode && (
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 font-bold">
                                  {d.agencyCode}
                                </span>
                              )}
                            </div>
                            {d.isExternal && (
                              <p className="text-[11px] text-amber-700 font-semibold mt-0.5 flex items-center gap-1">
                                <span>⚡</span> External Body: Handled via official forwarding & portal tracking
                              </p>
                            )}
                            {(d.contact?.phone || d.contact?.email) && (
                              <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-2 flex-wrap">
                                {d.contact?.phone && <span>📞 {d.contact.phone}</span>}
                                {d.contact?.email && <span>✉️ {d.contact.email}</span>}
                              </p>
                            )}
                          </td>

                          {/* Sector */}
                          <td className="py-4 px-4 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-xs font-bold border border-slate-200">
                              <span>{SECTORS_LIST.find((s) => s.key === d.sector)?.icon || '🏢'}</span>
                              <span>{d.sectorDisplayName || d.sector || 'Unassigned'}</span>
                            </span>
                          </td>

                          {/* Type */}
                          <td className="py-4 px-4 whitespace-nowrap">
                            {d.isExternal ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                <span>🏢</span> External Agency
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-sky-50 text-sky-800 border border-sky-200">
                                <span>🏛️</span> Municipal Wing
                              </span>
                            )}
                          </td>

                          {/* Primary Receiver */}
                          <td className="py-4 px-4 text-center whitespace-nowrap">
                            {d.isPrimary ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black bg-amber-100 text-amber-900 border border-amber-300 shadow-sm" title="Default receiver for all new citizen tickets in this sector">
                                <span>⭐</span> Primary
                              </span>
                            ) : (
                              <span className="text-slate-300 font-bold">—</span>
                            )}
                          </td>

                          {/* Operational Status */}
                          <td className="py-4 px-4 text-center whitespace-nowrap">
                            <div className="flex flex-col items-center gap-1">
                              {d.isActive ? (
                                <span className="text-[11px] font-black text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                                  ● Operational
                                </span>
                              ) : (
                                <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full border border-slate-200">
                                  ○ Decommissioned
                                </span>
                              )}

                              {d.isExternal && (
                                d.verified ? (
                                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                    ✓ Verified Node
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                    ⚠ Unverified
                                  </span>
                                )
                              )}
                            </div>
                          </td>

                          {/* Staff Count */}
                          <td className="py-4 px-4 text-center whitespace-nowrap">
                            {d.isExternal ? (
                              <span className="text-slate-400 text-xs italic" title="External statutory agencies maintain their own personnel">Ext. Roster</span>
                            ) : (
                              <span className="font-black text-slate-800 text-sm px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200">
                                {d.staffCount || 0}
                              </span>
                            )}
                          </td>

                          {/* Open Tickets */}
                          <td className="py-4 px-4 text-center whitespace-nowrap">
                            <span className={`font-black text-sm px-2.5 py-1 rounded-lg ${
                              d.openReportCount > 0 
                                ? 'bg-orange-50 text-orange-700 border border-orange-200' 
                                : 'text-slate-400 bg-slate-50 border border-slate-200'
                            }`}>
                              {d.openReportCount}
                            </span>
                          </td>

                          {/* Action Buttons */}
                          <td className="py-4 px-5 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => openEditModal(d)}
                                className="px-2.5 py-1.5 text-xs font-bold text-[#1C3557] hover:bg-slate-100 rounded-lg border border-slate-200 transition"
                              >
                                Edit
                              </button>

                              {d.isActive && !d.isPrimary && d.sector && (
                                <button
                                  onClick={() => promptSetPrimary(d)}
                                  className="px-2.5 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-50 rounded-lg border border-amber-300 transition"
                                  title="Make this agency the default router for its civic sector"
                                >
                                  ⭐ Set Primary
                                </button>
                              )}

                              {d.isExternal && (
                                <button
                                  onClick={() => handleToggleVerify(d)}
                                  className="px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg border border-slate-200 transition"
                                >
                                  {d.verified ? 'Unverify' : 'Verify'}
                                </button>
                              )}

                              {d.isActive ? (
                                <button
                                  onClick={() => promptDeactivate(d)}
                                  className="px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50 rounded-lg border border-rose-200 transition"
                                >
                                  Deactivate
                                </button>
                              ) : (
                                <button
                                  onClick={() => {
                                    setConfirmDialog({
                                      isOpen: true,
                                      title: 'Re-activate Department',
                                      message: `Re-activate "${d.name}"? It will immediately return to active routing and staff assignment lists.`,
                                      actionType: 'activate',
                                      deptId: d._id,
                                      deptName: d.name,
                                    })
                                  }}
                                  className="px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-50 rounded-lg border border-emerald-200 transition"
                                >
                                  Activate
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CATEGORY SETTINGS & CITY TUNING */}
        {activeTab === 'categories' && (
          <div className="space-y-4">
            {/* Filter Ribbon */}
            <div className="bg-white/80 backdrop-blur-xl rounded-2xl border border-slate-200/80 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                <div className="relative min-w-[220px] flex-1 sm:flex-initial">
                  <span className="absolute left-3 top-2.5 text-slate-400 text-xs">🔍</span>
                  <input
                    type="text"
                    placeholder="Search category or sector..."
                    value={categorySearch}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full text-xs py-2 pl-8 pr-3 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1C3557]/20 font-medium"
                  />
                </div>

                <select
                  value={categorySectorFilter}
                  onChange={(e) => setCategorySectorFilter(e.target.value)}
                  className="text-xs py-2 px-3 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-slate-700 font-semibold cursor-pointer"
                >
                  <option value="">All Sectors</option>
                  {SECTORS_LIST.map((s) => (
                    <option key={s.key} value={s.key}>{s.displayName}</option>
                  ))}
                </select>

                {(categorySearch || categorySectorFilter) && (
                  <button
                    onClick={() => {
                      setCategorySearch('')
                      setCategorySectorFilter('')
                    }}
                    className="text-xs text-slate-500 hover:text-slate-800 font-bold px-2 py-1.5 rounded-lg hover:bg-slate-100 transition"
                  >
                    Clear Filter
                  </button>
                )}
              </div>

              <div className="text-xs text-slate-500 font-medium">
                Showing <span className="font-bold text-slate-900">{filteredCategories.length}</span> categories
              </div>
            </div>

            {/* Category Table */}
            <div className="bg-white/80 backdrop-blur-xl rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-black uppercase tracking-wider text-slate-500">
                      <th className="py-3.5 px-5">Grievance Category</th>
                      <th className="py-3.5 px-4">Sector</th>
                      <th className="py-3.5 px-4 text-center">National Standards</th>
                      <th className="py-3.5 px-4 text-center">City Config (Effective)</th>
                      <th className="py-3.5 px-4 text-center">Status / Tuning</th>
                      <th className="py-3.5 px-4">Direct Dispatch Route</th>
                      <th className="py-3.5 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loadingCats ? (
                      <tr>
                        <td colSpan="7" className="py-16 text-center text-slate-400">
                          <div className="flex flex-col items-center justify-center gap-2">
                            <span className="w-6 h-6 border-2 border-[#1C3557] border-t-transparent rounded-full animate-spin" />
                            <span className="text-xs font-semibold">Loading National & City Tuning Rules...</span>
                          </div>
                        </td>
                      </tr>
                    ) : filteredCategories.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="py-16 text-center text-slate-400">
                          <p className="font-bold text-slate-600">No categories matching query</p>
                          <p className="text-xs mt-1">Try resetting the category search filters.</p>
                        </td>
                      </tr>
                    ) : (
                      filteredCategories.map((cat) => {
                        const isCustomised =
                          cat.severityOverride !== null ||
                          cat.slaHoursOverride !== null ||
                          cat.routeToDepartment !== null ||
                          cat.isEnabled === false

                        return (
                          <tr key={cat.categoryId} className="hover:bg-slate-50/80 transition duration-150">
                            {/* Category Name */}
                            <td className="py-4 px-5">
                              <span className="font-bold text-slate-900 text-sm">{cat.name}</span>
                            </td>

                            {/* Sector */}
                            <td className="py-4 px-4 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200">
                                {cat.sector || 'Unassigned'}
                              </span>
                            </td>

                            {/* National Defaults */}
                            <td className="py-4 px-4 text-center whitespace-nowrap text-slate-500">
                              <div className="text-xs">
                                <span>Severity: </span>
                                <span className="font-bold text-slate-700">{cat.defaultSeverity}/10</span>
                              </div>
                              <div className="text-xs mt-0.5">
                                <span>Target SLA: </span>
                                <span className="font-bold text-slate-700">{cat.defaultSlaHours}h</span>
                              </div>
                            </td>

                            {/* City Effective */}
                            <td className="py-4 px-4 text-center whitespace-nowrap">
                              <div>
                                <span className="text-xs text-slate-500">Severity: </span>
                                <span className={`text-xs font-black ${cat.severityOverride ? 'text-[#B8860B]' : 'text-slate-900'}`}>
                                  {cat.effectiveSeverity}/10
                                </span>
                                {cat.severityOverride && (
                                  <span className="text-[10px] text-[#B8860B] font-bold block">(custom)</span>
                                )}
                              </div>
                              <div className="mt-0.5">
                                <span className="text-xs text-slate-500">Target SLA: </span>
                                <span className={`text-xs font-black ${cat.slaHoursOverride ? 'text-[#B8860B]' : 'text-slate-900'}`}>
                                  {cat.effectiveSlaHours}h
                                </span>
                                {cat.slaHoursOverride && (
                                  <span className="text-[10px] text-[#B8860B] font-bold block">(custom)</span>
                                )}
                              </div>
                            </td>

                            {/* Status */}
                            <td className="py-4 px-4 text-center whitespace-nowrap">
                              <div className="flex flex-col items-center gap-1">
                                {!cat.isEnabled ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black bg-rose-50 text-rose-700 border border-rose-200">
                                    🚫 Disabled in City
                                  </span>
                                ) : (
                                  <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                                    ● Active
                                  </span>
                                )}

                                {isCustomised && cat.isEnabled && (
                                  <span className="text-[10px] font-black text-[#1C3557] bg-sky-50 px-2 py-0.5 rounded border border-sky-200">
                                    ✦ City Customized
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Routed Department */}
                            <td className="py-4 px-4 whitespace-nowrap">
                              {cat.routeToDepartment ? (
                                <div className="flex items-center gap-1.5">
                                  <span className="font-bold text-slate-900 text-xs">
                                    {cat.routeToDepartment.name}
                                  </span>
                                  {cat.routeToDepartment.isExternal && (
                                    <span className="text-[10px] px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold border border-amber-200">
                                      Ext
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-400 text-xs italic font-medium">
                                  Automatic (Sector Primary Default)
                                </span>
                              )}
                            </td>

                            {/* Actions */}
                            <td className="py-4 px-5 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => openEditCategoryModal(cat)}
                                  className="px-3 py-1.5 text-xs font-bold text-[#B8860B] hover:bg-[#B8860B]/10 rounded-lg border border-[#B8860B]/30 transition"
                                >
                                  Tune
                                </button>
                                {isCustomised && (
                                  <button
                                    onClick={() => promptResetCategory(cat)}
                                    className="px-2.5 py-1.5 text-xs font-bold text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg border border-slate-200 transition"
                                    title="Reset all custom settings back to national defaults"
                                  >
                                    Reset
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* MODAL: CATEGORY SETTINGS TUNING */}
      <AnimatePresence>
        {showCatSettingsModal && selectedCatSetting && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C3557]/40 backdrop-blur-md overflow-y-auto">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 sm:p-7 space-y-5 my-8"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <div className="inline-block px-2.5 py-0.5 rounded-full bg-slate-100 text-[11px] font-bold text-slate-600 mb-1">
                    Sector: {selectedCatSetting.sector}
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-[#1C3557]">
                    Tune "{selectedCatSetting.name}"
                  </h3>
                </div>
                <button
                  onClick={() => setShowCatSettingsModal(false)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center font-bold text-sm transition"
                >
                  ✕
                </button>
              </div>

              {catFormErrors.server && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-bold">
                  {catFormErrors.server}
                </div>
              )}

              <form onSubmit={handleSaveCategorySettings} className="space-y-4">
                {/* Enable/Disable Toggle Card */}
                <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 flex items-center justify-between gap-4">
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">
                      Citizen Reporting Channel
                    </span>
                    <span className="text-[11px] text-slate-500">
                      If disabled, citizens in your city will not see this category when lodging grievances.
                    </span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
                    <input
                      type="checkbox"
                      checked={catFormData.isEnabled}
                      onChange={(e) => setCatFormData({ ...catFormData, isEnabled: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#B8860B]"></div>
                  </label>
                </div>

                {/* Severity Override */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-xs font-bold text-slate-700">
                      Priority Severity Weight (1 – 10)
                    </label>
                    <span className="text-[11px] text-slate-400 font-semibold">
                      National: {selectedCatSetting.defaultSeverity}/10
                    </span>
                  </div>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={catFormData.severityOverride}
                    onChange={(e) => setCatFormData({ ...catFormData, severityOverride: e.target.value })}
                    placeholder={`Default: ${selectedCatSetting.defaultSeverity}`}
                    className="w-full text-xs py-2 px-3 rounded-xl border border-slate-200 bg-white font-medium focus:ring-2 focus:ring-[#1C3557]/20 focus:outline-none"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">Applies to all newly filed tickets in your city.</p>
                  {catFormErrors.severityOverride && (
                    <p className="text-[11px] text-rose-600 font-bold mt-0.5">{catFormErrors.severityOverride}</p>
                  )}
                </div>

                {/* SLA Hours Override */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-xs font-bold text-slate-700">
                      RTS Act SLA Deadline (Hours: 1 – 720)
                    </label>
                    <span className="text-[11px] text-slate-400 font-semibold">
                      National: {selectedCatSetting.defaultSlaHours}h
                    </span>
                  </div>
                  <input
                    type="number"
                    min="1"
                    max="720"
                    value={catFormData.slaHoursOverride}
                    onChange={(e) => setCatFormData({ ...catFormData, slaHoursOverride: e.target.value })}
                    placeholder={`Default: ${selectedCatSetting.defaultSlaHours} hours`}
                    className="w-full text-xs py-2 px-3 rounded-xl border border-slate-200 bg-white font-medium focus:ring-2 focus:ring-[#1C3557]/20 focus:outline-none"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">Defines automatic escalation timers under the RTS Act.</p>
                  {catFormErrors.slaHoursOverride && (
                    <p className="text-[11px] text-rose-600 font-bold mt-0.5">{catFormErrors.slaHoursOverride}</p>
                  )}
                </div>

                {/* Route to Specific Department Override */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Mandated Direct Routing (Department / Agency Override)
                  </label>
                  <select
                    value={catFormData.routeToDepartment}
                    onChange={(e) => setCatFormData({ ...catFormData, routeToDepartment: e.target.value })}
                    className="w-full text-xs py-2 px-3 rounded-xl border border-slate-200 bg-white text-slate-800 font-semibold focus:ring-2 focus:ring-[#1C3557]/20 focus:outline-none cursor-pointer"
                  >
                    <option value="">Use Sector Primary Department (Default)</option>
                    {activeDepartmentsList.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name} {d.isExternal ? '(External Agency)' : '(Municipal)'}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-slate-400 mt-1">
                    Bypasses the sector primary and routes tickets of this category directly to this specific unit.
                  </p>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => promptResetCategory(selectedCatSetting)}
                    className="text-xs text-rose-600 hover:text-rose-800 font-bold"
                  >
                    Reset Defaults
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCatSettingsModal(false)}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={catSaving}
                      className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#B8860B] to-[#9A7009] text-white text-xs font-bold shadow hover:brightness-110 active:scale-95 transition"
                    >
                      {catSaving ? 'Saving...' : 'Save Category Settings'}
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: CREATE / EDIT DEPARTMENT */}
      <AnimatePresence>
        {showFormModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C3557]/40 backdrop-blur-md overflow-y-auto">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-xl w-full p-6 sm:p-7 space-y-5 my-8"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-[#1C3557]">
                    {editingDept ? `Edit Agency: ${editingDept.name}` : 'Provision Department or Statutory Body'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Configure municipal wings or connect external state statutory authorities.
                  </p>
                </div>
                <button
                  onClick={() => setShowFormModal(false)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center font-bold text-sm transition"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSaveDepartment} className="space-y-4">
                {/* Name */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Department / Line Agency Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Roads & Bridges Division, State Electricity Board"
                    className="w-full text-xs py-2 px-3 rounded-xl border border-slate-200 bg-white font-medium focus:ring-2 focus:ring-[#1C3557]/20 focus:outline-none"
                  />
                  {formErrors.name && <p className="text-[11px] text-rose-600 font-bold mt-0.5">{formErrors.name}</p>}
                </div>

                {/* Sector & Agency Type */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Civic Sector <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formData.sector}
                      onChange={(e) => setFormData({ ...formData, sector: e.target.value })}
                      className="w-full text-xs py-2 px-3 rounded-xl border border-slate-200 bg-white text-slate-800 font-semibold focus:ring-2 focus:ring-[#1C3557]/20 focus:outline-none cursor-pointer"
                    >
                      {SECTORS_LIST.map((s) => (
                        <option key={s.key} value={s.key}>{s.icon} {s.displayName}</option>
                      ))}
                    </select>
                    {formErrors.sector && <p className="text-[11px] text-rose-600 font-bold mt-0.5">{formErrors.sector}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Agency Structure <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formData.agencyType}
                      onChange={(e) => setFormData({ ...formData, agencyType: e.target.value })}
                      className="w-full text-xs py-2 px-3 rounded-xl border border-slate-200 bg-white text-slate-800 font-semibold focus:ring-2 focus:ring-[#1C3557]/20 focus:outline-none cursor-pointer"
                    >
                      {AGENCY_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>{t.icon} {t.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Agency Code */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Agency Sovereign Code (Optional: Uppercase, alphanumeric, hyphen)
                  </label>
                  <input
                    type="text"
                    value={formData.agencyCode}
                    onChange={(e) => setFormData({ ...formData, agencyCode: e.target.value.toUpperCase() })}
                    placeholder="e.g. PSPCL-EAST-01, PWD-ZONE-B"
                    className="w-full text-xs py-2 px-3 rounded-xl border border-slate-200 bg-white font-mono uppercase focus:ring-2 focus:ring-[#1C3557]/20 focus:outline-none"
                  />
                  {formErrors.agencyCode && <p className="text-[11px] text-rose-600 font-bold mt-0.5">{formErrors.agencyCode}</p>}
                </div>

                {/* Description & Internal Notes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Scope Description</label>
                    <input
                      type="text"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Jurisdiction mandate or work radius"
                      className="w-full text-xs py-2 px-3 rounded-xl border border-slate-200 bg-white font-medium focus:ring-2 focus:ring-[#1C3557]/20 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Internal Escalation Notes</label>
                    <input
                      type="text"
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="Executive contacts or desk room details"
                      className="w-full text-xs py-2 px-3 rounded-xl border border-slate-200 bg-white font-medium focus:ring-2 focus:ring-[#1C3557]/20 focus:outline-none"
                    />
                    {formErrors.notes && <p className="text-[11px] text-rose-600 font-bold mt-0.5">{formErrors.notes}</p>}
                  </div>
                </div>

                {/* Contact Information Sub-card */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <h4 className="text-[11px] font-black text-slate-700 uppercase tracking-wider">
                    Official Communication Channels
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Helpline Phone (Shortcode)</label>
                      <input
                        type="text"
                        value={formData.helplinePhone}
                        onChange={(e) => setFormData({ ...formData, helplinePhone: e.target.value })}
                        placeholder="e.g. 1912, 1077"
                        className="w-full text-xs py-1.5 px-3 rounded-lg border border-slate-200 bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Direct Office Phone</label>
                      <input
                        type="text"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        placeholder="e.g. 0181-2223344"
                        className="w-full text-xs py-1.5 px-3 rounded-lg border border-slate-200 bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Official Email</label>
                      <input
                        type="email"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="control@agency.gov.in"
                        className="w-full text-xs py-1.5 px-3 rounded-lg border border-slate-200 bg-white focus:outline-none"
                      />
                      {formErrors.email && <p className="text-[11px] text-rose-600 font-bold mt-0.5">{formErrors.email}</p>}
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Public Portal / Web URL</label>
                      <input
                        type="text"
                        value={formData.website}
                        onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                        placeholder="https://..."
                        className="w-full text-xs py-1.5 px-3 rounded-lg border border-slate-200 bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Modal Action Buttons */}
                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowFormModal(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#1C3557] to-[#133E68] text-white text-xs font-bold shadow hover:brightness-110 active:scale-95 transition"
                  >
                    {editingDept ? 'Save Changes' : 'Confirm & Create Agency'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CONFIRMATION DIALOG MODAL */}
      <AnimatePresence>
        {confirmDialog.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C3557]/40 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4"
            >
              <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center text-xl">
                ⚠️
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-[#1C3557]">
                  {confirmDialog.title}
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {confirmDialog.message}
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setConfirmDialog({ ...confirmDialog, isOpen: false })}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmAction}
                  className={`px-5 py-2 rounded-xl text-xs font-bold text-white shadow transition ${
                    confirmDialog.actionType === 'deactivate' || confirmDialog.actionType === 'reset-category'
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-[#B8860B] hover:bg-[#D84315]'
                  }`}
                >
                  Confirm Action
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default AdminDepartments

