import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet'
import MarkerClusterGroup from 'react-leaflet-cluster'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import icon from 'leaflet/dist/images/marker-icon.png'
import iconShadow from 'leaflet/dist/images/marker-shadow.png'
import { motion, AnimatePresence } from 'framer-motion'
import api from '../../utils/api'
import AdminNavbar from '../../components/AdminNavbar'
import StatusBadge from '../../components/StatusBadge'
import { useAuth } from '../../context/AuthContext'

// Fix Leaflet default icon issue with Vite
L.Icon.Default.mergeOptions({
  iconUrl: icon,
  shadowUrl: iconShadow,
})

// Priority-coded marker icons with futuristic pulse aura
function makePriorityIcon(color, isEscalated = false) {
  return L.divIcon({
    html: `
      <div style="position: relative; width: 24px; height: 24px; display: flex; align-items: center; justify-content: center;">
        ${
          isEscalated
            ? `<div style="position: absolute; inset: -4px; border-radius: 50%; background: ${color}; opacity: 0.4; animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>`
            : ''
        }
        <div style="
          width: 20px; height: 20px; border-radius: 50%;
          background: ${color}; border: 3px solid white;
          box-shadow: 0 4px 12px rgba(28, 53, 87, 0.35);
          position: relative; z-index: 2;
        "></div>
      </div>
    `,
    className: '',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -14],
  })
}

const HIGH_ICON = makePriorityIcon('#ef4444', true) // red (score >= 50 or escalated)
const MED_ICON = makePriorityIcon('#f59e0b', false)  // amber (score >= 25)
const LOW_ICON = makePriorityIcon('#10b981', false)  // emerald (< 25)

function getPriorityMarker(report) {
  if (report.isEscalated || (report.priorityScore || 0) >= 50) return HIGH_ICON
  if ((report.priorityScore || 0) >= 25) return MED_ICON
  return LOW_ICON
}

function AdminMap() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [reports, setReports] = useState([])

  const [departments, setDepartments] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)

  // Filters
  const [selectedDept, setSelectedDept] = useState('')
  const [selectedCat, setSelectedCat] = useState('')
  const [selectedStatus, setSelectedStatus] = useState('open') // 'open' | 'all' | specific
  const [escalatedOnly, setEscalatedOnly] = useState(false)
  const [showControlsDrawer, setShowControlsDrawer] = useState(true)

  // Slide-in panel selected ticket
  const [activeTicket, setActiveTicket] = useState(null)

  useEffect(() => {
    fetchInitialData()
  }, [])

  const fetchInitialData = async () => {
    try {
      setLoading(true)
      const [reportsRes, deptRes, catRes] = await Promise.all([
        api.get('/api/reports'),
        api.get('/api/departments'),
        api.get('/api/categories'),
      ])
      setReports(reportsRes.data.reports || [])
      setDepartments(deptRes.data.departments || [])
      setCategories(catRes.data.categories || [])
    } catch (err) {
      console.error('Error fetching map data:', err)
    } finally {
      setLoading(false)
    }
  }

  // Filter logic
  const filteredReports = reports.filter((r) => {
    if (!r.location?.lat || !r.location?.lng) return false

    // Status filter
    if (selectedStatus === 'open') {
      if (r.status === 'resolved') return false
    } else if (selectedStatus !== 'all' && selectedStatus !== '') {
      if (r.status !== selectedStatus) return false
    }

    // Dept filter
    if (selectedDept) {
      const deptId = r.department?._id || r.department
      if (deptId !== selectedDept) return false
    }

    // Category filter
    if (selectedCat) {
      const catId = r.category?._id || r.category
      if (catId !== selectedCat) return false
    }

    // Escalated filter
    if (escalatedOnly && !r.isEscalated) {
      return false
    }

    return true
  })

  // Map center hierarchy
  const muniCentroid = user?.municipality?.centroid
  const defaultCenter = muniCentroid
    ? [muniCentroid.lat, muniCentroid.lng]
    : [20.5937, 78.9629]
  const defaultZoom = user?.municipality?.defaultZoom || 13

  const mapCenter =
    filteredReports.length > 0 && filteredReports[0].location
      ? [filteredReports[0].location.lat, filteredReports[0].location.lng]
      : defaultCenter

  // Counters
  const escalatedCount = filteredReports.filter((r) => r.isEscalated).length
  const highPriorityCount = filteredReports.filter((r) => (r.priorityScore || 0) >= 50).length

  return (
    <div className="h-screen flex flex-col bg-[#EDF1F7] overflow-hidden font-sans select-none selection:bg-[#B8860B]/20 selection:text-[#1C3557]">
      <AdminNavbar />

      <div className="flex-1 relative overflow-hidden flex flex-col md:flex-row">
        {/* Floating Cockpit HUD Toolbar (Desktop Left / Mobile Toggleable) */}
        <div
          className={`absolute md:relative z-20 top-0 bottom-0 left-0 transition-all duration-300 ${
            showControlsDrawer ? 'w-80 sm:w-88 translate-x-0' : '-translate-x-full md:translate-x-0 md:w-0 overflow-hidden'
          }`}
        >
          <aside className="w-80 sm:w-88 h-full bg-white/90 backdrop-blur-2xl border-r border-slate-200/80 p-5 overflow-y-auto flex flex-col justify-between shadow-2xl space-y-4">
            <div className="space-y-4">
              {/* Header Title with Sovereign Tricolor Tag */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#1C3557]/5 text-[10px] font-bold text-[#1C3557] uppercase tracking-wider mb-1">
                    <span>🛰️ GIS Command HUD</span>
                  </div>
                  <h2 className="text-base font-black text-[#1C3557] font-display">
                    Geospatial Dispatch
                  </h2>
                </div>
                <button
                  onClick={() => setShowControlsDrawer(false)}
                  className="md:hidden w-7 h-7 rounded-full bg-slate-100 text-slate-500 font-bold flex items-center justify-center text-xs"
                >
                  ✕
                </button>
              </div>

              {/* Real-time Density Telemetry Strip */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-200/80">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Plotted Incidents</span>
                  <p className="text-lg font-black text-slate-900 mt-0.5">{filteredReports.length}</p>
                </div>
                <div className="bg-rose-50 rounded-xl p-2.5 border border-rose-200/80">
                  <span className="text-[10px] font-bold uppercase text-rose-600">SLA Breached</span>
                  <p className="text-lg font-black text-rose-700 mt-0.5">{escalatedCount}</p>
                </div>
              </div>

              {/* Status Filter */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Incident Pipeline</label>
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="w-full text-xs border border-slate-200 rounded-xl py-2 px-3 bg-white text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-[#1C3557]/20 cursor-pointer"
                >
                  <option value="open">🟢 Active & In-Progress Only</option>
                  <option value="all">🌐 All Statuses (Including Resolved)</option>
                  <option value="reported">Reported</option>
                  <option value="acknowledged">Acknowledged</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="disputed">Citizen Disputed</option>
                </select>
              </div>

              {/* Department Filter */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Municipal Department</label>
                <select
                  value={selectedDept}
                  onChange={(e) => {
                    setSelectedDept(e.target.value)
                    setSelectedCat('')
                  }}
                  className="w-full text-xs border border-slate-200 rounded-xl py-2 px-3 bg-white text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-[#1C3557]/20 cursor-pointer"
                >
                  <option value="">All Departments & Agencies</option>
                  {departments.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Category Filter */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Grievance Category</label>
                <select
                  value={selectedCat}
                  onChange={(e) => setSelectedCat(e.target.value)}
                  className="w-full text-xs border border-slate-200 rounded-xl py-2 px-3 bg-white text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-[#1C3557]/20 cursor-pointer"
                >
                  <option value="">All Civic Categories</option>
                  {categories
                    .filter((c) => !selectedDept || (c.department?._id || c.department) === selectedDept)
                    .map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>

              {/* Escalated Toggle */}
              <div className="p-3 rounded-2xl bg-rose-50/70 border border-rose-200/80 flex items-center justify-between">
                <div>
                  <span className="text-xs font-black text-rose-800 block">
                    Escalations Only 🚨
                  </span>
                  <span className="text-[10px] text-rose-600 font-medium">
                    Show SLA overdue tickets
                  </span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={escalatedOnly}
                    onChange={(e) => setEscalatedOnly(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-10 h-5 bg-rose-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-rose-600"></div>
                </label>
              </div>

              {/* Priority Legend Card */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                  Cluster Marker Key
                </span>
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                  <span className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-rose-500 border border-white shadow-sm inline-block" />
                    <span>Critical / Breached (&ge;50)</span>
                  </span>
                  <span className="font-mono font-bold text-rose-700">{highPriorityCount}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                  <span className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-amber-500 border border-white shadow-sm inline-block" />
                    <span>Elevated (25 – 49)</span>
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                  <span className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-emerald-500 border border-white shadow-sm inline-block" />
                    <span>Standard Routine (&lt;25)</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom Reset Action */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <button
                onClick={() => {
                  setSelectedStatus('open')
                  setSelectedDept('')
                  setSelectedCat('')
                  setEscalatedOnly(false)
                }}
                className="text-xs text-slate-500 hover:text-slate-800 font-bold"
              >
                Reset Filters
              </button>
              <button
                onClick={fetchInitialData}
                className="px-3 py-1.5 rounded-lg bg-[#1C3557] text-white text-xs font-bold hover:brightness-110 active:scale-95 transition"
              >
                Sync Map
              </button>
            </div>
          </aside>
        </div>

        {/* Map Container */}
        <div className="flex-1 relative h-full">
          {/* Mobile HUD Toggle Button */}
          {!showControlsDrawer && (
            <button
              onClick={() => setShowControlsDrawer(true)}
              className="absolute top-4 left-4 z-[999] px-4 py-2.5 rounded-2xl bg-[#1C3557] text-white text-xs font-bold shadow-xl border border-white/20 flex items-center gap-2 hover:brightness-110 active:scale-95 transition"
            >
              <span>🛰️</span>
              <span>Open Map HUD ({filteredReports.length})</span>
            </button>
          )}

          {loading ? (
            <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100">
              <span className="w-8 h-8 border-3 border-[#1C3557] border-t-transparent rounded-full animate-spin" />
              <p className="text-xs font-bold text-slate-600 mt-3">Initialising GIS Coordinate Grid...</p>
            </div>
          ) : (
            <MapContainer
              center={mapCenter}
              zoom={defaultZoom}
              style={{ height: '100%', width: '100%' }}
              className="z-0"
            >
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              />

              <MarkerClusterGroup chunkedLoading>
                {filteredReports.map((report) => (
                  <Marker
                    key={report._id}
                    position={[report.location.lat, report.location.lng]}
                    icon={getPriorityMarker(report)}
                    eventHandlers={{
                      click: () => setActiveTicket(report),
                    }}
                  >
                    <Popup>
                      <div className="text-xs space-y-1.5 p-1 font-sans">
                        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1">
                          <span className="font-mono font-bold text-slate-900">{report.ticketId}</span>
                          <StatusBadge status={report.status} size="sm" />
                        </div>
                        <p className="font-bold text-slate-800">{report.category?.name}</p>
                        <p className="text-slate-500 line-clamp-2">{report.description}</p>
                        <div className="pt-1.5 flex items-center justify-between">
                          <span className="text-[10px] text-slate-400 font-bold">
                            Score: {report.priorityScore || 0}
                          </span>
                          <button
                            onClick={() => navigate(`/admin/tickets/${report._id}`)}
                            className="text-[#B8860B] font-bold hover:underline text-[11px]"
                          >
                            Open Dossier →
                          </button>
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                ))}
              </MarkerClusterGroup>
            </MapContainer>
          )}

          {/* Floating Slide-over Incident Dossier Inspection Card */}
          <AnimatePresence>
            {activeTicket && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="absolute top-4 right-4 z-[1000] w-88 sm:w-96 max-h-[calc(100vh-140px)] bg-white/95 backdrop-blur-2xl rounded-3xl shadow-2xl border border-slate-200/90 p-5 space-y-4 overflow-y-auto"
              >
                {/* Header */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-black text-[#1C3557]">
                      {activeTicket.ticketId}
                    </span>
                    <StatusBadge status={activeTicket.status} size="sm" />
                  </div>
                  <button
                    onClick={() => setActiveTicket(null)}
                    className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center font-bold text-xs transition"
                  >
                    ✕
                  </button>
                </div>

                {/* Escalation Alert */}
                {activeTicket.isEscalated && (
                  <div className="bg-rose-50 border border-rose-200 rounded-2xl p-2.5 text-xs text-rose-800 font-bold flex items-center gap-2 animate-pulse">
                    <span>🚨</span>
                    <span>SLA Breached (+50 SLA Priority Surge)</span>
                  </div>
                )}

                {/* Photo Preview if any */}
                {activeTicket.photoUrl && (
                  <div className="relative rounded-2xl overflow-hidden border border-slate-200 shadow-sm max-h-44">
                    <img
                      src={activeTicket.photoUrl}
                      alt="Incident Evidence"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-white text-[10px] font-bold">
                      📸 Geo-tagged Photo
                    </span>
                  </div>
                )}

                {/* Category & Department */}
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Category & Line Department
                  </span>
                  <p className="text-sm font-bold text-slate-900">
                    {activeTicket.category?.name || 'Civic Issue'}
                  </p>
                  <p className="text-xs text-slate-500 font-medium">
                    {activeTicket.department?.name || 'General Municipal Wing'}
                  </p>
                </div>

                {/* Description */}
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Grievance Statement
                  </span>
                  <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-2xl border border-slate-100 max-h-24 overflow-y-auto leading-relaxed">
                    {activeTicket.description}
                  </p>
                </div>

                {/* Telemetry Matrix */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Priority Metric</span>
                    <span className="text-sm font-black text-slate-900">{activeTicket.priorityScore || 0}</span>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Assigned Officer</span>
                    <span className="text-xs font-bold text-slate-800 truncate block mt-0.5">
                      {activeTicket.assignedTo ? activeTicket.assignedTo.name : 'Unassigned'}
                    </span>
                  </div>
                </div>

                {/* Coordinates */}
                <div className="text-[11px] text-slate-400 font-mono bg-slate-50 px-3 py-2 rounded-xl flex items-center justify-between border border-slate-100">
                  <span>GIS Fix:</span>
                  <span className="font-bold text-slate-600">
                    {activeTicket.location?.lat?.toFixed(5)}, {activeTicket.location?.lng?.toFixed(5)}
                  </span>
                </div>

                {/* Action CTA */}
                <div className="pt-2">
                  <button
                    onClick={() => navigate(`/admin/tickets/${activeTicket._id}`)}
                    className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-[#1C3557] via-[#133E68] to-[#1C3557] text-white text-xs font-bold shadow-lg shadow-[#1C3557]/20 hover:brightness-110 active:scale-95 transition text-center"
                  >
                    Open Incident Dossier & Action →
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}

export default AdminMap

