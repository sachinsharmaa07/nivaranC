import { useState, useEffect } from 'react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  Legend,
  AreaChart,
  Area,
} from 'recharts'
import { motion } from 'framer-motion'
import api from '../../utils/api'
import AdminNavbar from '../../components/AdminNavbar'

function AdminAnalytics() {
  const [overview, setOverview] = useState(null)
  const [categoryData, setCategoryData] = useState([])
  const [departmentData, setDepartmentData] = useState([])
  const [trendData, setTrendData] = useState([])
  const [leaderboard, setLeaderboard] = useState([])
  const [zones, setZones] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchAnalytics()
  }, [])

  const fetchAnalytics = async () => {
    try {
      setLoading(true)
      const [ovRes, catRes, deptRes, trRes, lbRes, znRes] = await Promise.all([
        api.get('/api/analytics/overview'),
        api.get('/api/analytics/by-category'),
        api.get('/api/analytics/by-department'),
        api.get('/api/analytics/trends'),
        api.get('/api/analytics/staff-leaderboard'),
        api.get('/api/analytics/zones'),
      ])

      setOverview(ovRes.data)
      setCategoryData(catRes.data.categories || [])
      setDepartmentData(deptRes.data.departments || [])
      setTrendData(trRes.data.trends || [])
      setLeaderboard(lbRes.data.leaderboard || [])
      setZones(znRes.data.zones || [])
    } catch (err) {
      console.error('Failed to fetch analytics:', err)
      setError('Failed to load municipal analytics telemetry.')
    } finally {
      setLoading(false)
    }
  }

  // Custom Recharts Tooltip
  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white/95 backdrop-blur-xl border border-slate-200/80 p-3 rounded-2xl shadow-xl text-xs space-y-1">
          <p className="font-bold text-[#1C3557]">{label}</p>
          {payload.map((entry, index) => (
            <p key={index} className="flex items-center gap-2 font-medium" style={{ color: entry.color }}>
              <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: entry.color }} />
              <span>{entry.name}: </span>
              <span className="font-bold">{entry.value}</span>
            </p>
          ))}
        </div>
      )
    }
    return null
  }

  return (
    <div className="min-h-screen bg-[#EDF1F7] flex flex-col font-sans selection:bg-[#B8860B]/20 selection:text-[#1C3557]">
      <AdminNavbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Top Sovereign Telemetry Header */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#1C3557] via-[#133E68] to-[#1C3557] p-6 sm:p-8 text-white shadow-xl border border-white/10">
          <div className="absolute -top-16 -right-16 w-64 h-64 bg-[#1D6FA4]/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-16 -left-16 w-64 h-64 bg-[#B8860B]/15 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[11px] font-bold tracking-widest uppercase text-[#FFB366]">
                <span>📊 Municipal Intelligence & SLA Telemetry</span>
                <span>•</span>
                <span>Real-Time Engine</span>
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white font-display">
                City Performance & Resolution Analytics
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
                Comprehensive operational telemetry: SLA adherence, department velocity, category bottlenecks, field officer leaderboards, and geospatial sector densities.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={fetchAnalytics}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 backdrop-blur-md text-white text-xs font-bold border border-white/15 transition flex items-center gap-2 active:scale-95"
              >
                <span>🔄</span>
                <span>Refresh Telemetry</span>
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl text-xs sm:text-sm font-bold shadow-sm">
            ⚠️ {error}
          </div>
        )}

        {/* 1. KPI Telemetry Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/80 backdrop-blur-xl rounded-2xl border border-slate-200/80 p-5 shadow-sm relative overflow-hidden"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Grievances</span>
              <span className="text-lg">📁</span>
            </div>
            <p className="text-3xl font-black text-slate-900 mt-2 font-display">{overview?.totalReports || 0}</p>
            <p className="text-xs text-slate-500 mt-1 font-medium">Lifetime registered civic cases</p>
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#1C3557]/20" />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="bg-white/80 backdrop-blur-xl rounded-2xl border border-sky-200/80 p-5 shadow-sm relative overflow-hidden"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-sky-600">Active Field Pipeline</span>
              <span className="text-lg">⚙️</span>
            </div>
            <p className="text-3xl font-black text-sky-700 mt-2 font-display">{overview?.openReports || 0}</p>
            <p className="text-xs text-sky-600/80 mt-1 font-medium">Under investigation or in-progress</p>
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-sky-500" />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white/80 backdrop-blur-xl rounded-2xl border border-emerald-200/80 p-5 shadow-sm relative overflow-hidden"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">Resolved & Closed</span>
              <span className="text-lg">✅</span>
            </div>
            <p className="text-3xl font-black text-emerald-700 mt-2 font-display">{overview?.resolvedReports || 0}</p>
            <p className="text-xs text-emerald-600/80 mt-1 font-medium">
              {overview?.totalReports > 0
                ? `${((overview.resolvedReports / overview.totalReports) * 100).toFixed(1)}% closure compliance`
                : '0% closure rate'}
            </p>
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-500" />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="bg-white/80 backdrop-blur-xl rounded-2xl border border-orange-200/80 p-5 shadow-sm relative overflow-hidden"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-orange-600">Average Turnaround (SLA)</span>
              <span className="text-lg">⏱️</span>
            </div>
            <p className="text-3xl font-black text-orange-600 mt-2 font-display">
              {overview?.avgResolutionHours !== undefined ? `${overview.avgResolutionHours}h` : '0h'}
            </p>
            <p className="text-xs text-orange-600/80 mt-1 font-medium">From lodging to resolution sign-off</p>
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-orange-500" />
          </motion.div>
        </div>

        {/* 2. Interactive Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 30-Day Activity Trends */}
          <div className="bg-white/80 backdrop-blur-xl rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-[#1C3557] text-base">30-Day Incident Velocity</h3>
                <p className="text-xs text-slate-400">Lodged incidents vs. verified resolutions</p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold">
                Daily Stream
              </span>
            </div>
            <div className="h-72 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData}>
                  <defs>
                    <linearGradient id="colorCreated" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#B8860B" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#B8860B" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorResolved" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00875A" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#00875A" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(val) => val.slice(5)}
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                  />
                  <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  <Area
                    type="monotone"
                    dataKey="created"
                    name="Incidents Lodged"
                    stroke="#B8860B"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#colorCreated)"
                  />
                  <Area
                    type="monotone"
                    dataKey="resolved"
                    name="Incidents Resolved"
                    stroke="#00875A"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#colorResolved)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Grievance Category Breakdown */}
          <div className="bg-white/80 backdrop-blur-xl rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-[#1C3557] text-base">Top Categories Load</h3>
                <p className="text-xs text-slate-400">Total tickets vs. resolved volume by category</p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold">
                Volume Rank
              </span>
            </div>
            <div className="h-72 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData.slice(0, 8)} margin={{ bottom: 25 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis
                    dataKey="name"
                    stroke="#94a3b8"
                    fontSize={10}
                    interval={0}
                    angle={-25}
                    textAnchor="end"
                    tickLine={false}
                  />
                  <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  <Bar dataKey="total" name="Total Tickets" fill="#1C3557" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="resolved" name="Resolved" fill="#1D6FA4" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* 3. Department Comparison Matrix */}
        <div className="bg-white/80 backdrop-blur-xl rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-bold text-[#1C3557] text-base">Departmental Operational Benchmark</h3>
              <p className="text-xs text-slate-400">
                Resolution throughput, field velocity, citizen dispute rates, and officer satisfaction ratings.
              </p>
            </div>
            <span className="text-xs font-bold text-slate-500 bg-slate-100 px-3 py-1 rounded-full w-fit">
              {departmentData.length} Evaluated Wings
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-black uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Municipal Wing / Line Agency</th>
                  <th className="py-3 px-4 text-center">Total Volume</th>
                  <th className="py-3 px-4 text-center">Resolved</th>
                  <th className="py-3 px-4 text-center">Open Field</th>
                  <th className="py-3 px-4 text-center">Resolution %</th>
                  <th className="py-3 px-4 text-center">Dispute Rate</th>
                  <th className="py-3 px-4 text-center">Avg SLA Turnaround</th>
                  <th className="py-3 px-4 text-center">Citizen Satisfaction</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {departmentData.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="py-10 text-center text-slate-400">
                      No departmental metrics recorded yet.
                    </td>
                  </tr>
                ) : (
                  departmentData.map((d) => (
                    <tr key={d.departmentId} className="hover:bg-slate-50/80 transition">
                      <td className="py-3.5 px-4 font-bold text-slate-900">{d.name}</td>
                      <td className="py-3.5 px-4 text-center font-bold text-slate-700">{d.total}</td>
                      <td className="py-3.5 px-4 text-center text-emerald-700 font-black">{d.resolved}</td>
                      <td className="py-3.5 px-4 text-center text-sky-700 font-bold">{d.open}</td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-block bg-emerald-50 text-emerald-700 border border-emerald-200 font-black px-2.5 py-0.5 rounded-full text-xs">
                          {d.resolutionRate}%
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {d.disputeRate > 0 ? (
                          <span className="inline-block bg-amber-50 text-amber-700 border border-amber-200 font-black px-2 py-0.5 rounded-md text-xs">
                            {d.disputeRate}%
                          </span>
                        ) : (
                          <span className="text-slate-400 text-xs">0%</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center font-bold text-slate-700">
                        {d.avgResolutionHours > 0 ? `${d.avgResolutionHours} hrs` : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {d.avgRating ? (
                          <span className="text-amber-700 font-black bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg text-xs">
                            ⭐ {d.avgRating} / 5
                          </span>
                        ) : (
                          <span className="text-slate-400 text-xs italic">Unrated</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* 4. Bottom Grid: Staff Leaderboard & Hotspot Zones */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Staff Leaderboard */}
          <div className="bg-white/80 backdrop-blur-xl rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-[#1C3557] text-base">Field Officer Honor Roll</h3>
                <p className="text-xs text-slate-400">Ranked by verified citizen closures & ratings</p>
              </div>
              <span className="text-base">🏆</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-black uppercase text-[10px]">
                    <th className="py-2.5 px-3">Officer</th>
                    <th className="py-2.5 px-3">Department</th>
                    <th className="py-2.5 px-3 text-center">Resolved</th>
                    <th className="py-2.5 px-3 text-center">Active Open</th>
                    <th className="py-2.5 px-3 text-center">Rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {leaderboard.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="py-8 text-center text-slate-400">
                        No field officer activity logged.
                      </td>
                    </tr>
                  ) : (
                    leaderboard.slice(0, 7).map((s, idx) => (
                      <tr key={s.staffId} className="hover:bg-slate-50/80 transition">
                        <td className="py-2.5 px-3 font-bold text-slate-900 flex items-center gap-1.5">
                          <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black ${
                            idx === 0 ? 'bg-amber-100 text-amber-900 border border-amber-300' :
                            idx === 1 ? 'bg-slate-100 text-slate-700 border border-slate-300' :
                            idx === 2 ? 'bg-orange-100 text-orange-900 border border-orange-300' :
                            'text-slate-400'
                          }`}>
                            {idx + 1}
                          </span>
                          <span>{s.name}</span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 font-medium">{s.department}</td>
                        <td className="py-2.5 px-3 text-center font-black text-emerald-700">{s.totalResolved}</td>
                        <td className="py-2.5 px-3 text-center text-sky-700 font-bold">{s.openAssigned}</td>
                        <td className="py-2.5 px-3 text-center font-bold text-amber-700">
                          {s.avgRating ? `⭐ ${s.avgRating}` : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Hotspot Zones Density */}
          <div className="bg-white/80 backdrop-blur-xl rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-[#1C3557] text-base">Geographic Cluster Hotspots</h3>
                <p className="text-xs text-slate-400">~1.1km² spatial zones with highest unresolved volume</p>
              </div>
              <span className="text-base">📍</span>
            </div>
            <div className="overflow-x-auto max-h-72">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-black uppercase text-[10px]">
                    <th className="py-2.5 px-3">Geospatial Sector</th>
                    <th className="py-2.5 px-3 text-center">Unresolved Cases</th>
                    <th className="py-2.5 px-3">Primary Impacted Wings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {zones.length === 0 ? (
                    <tr>
                      <td colSpan="3" className="py-8 text-center text-slate-400">
                        No active spatial clusters recorded.
                      </td>
                    </tr>
                  ) : (
                    zones.map((z) => (
                      <tr key={z.zone} className="hover:bg-slate-50/80 transition">
                        <td className="py-2.5 px-3 font-bold text-slate-800 flex items-center gap-1.5">
                          <span>🧭</span>
                          <span>{z.zone}</span>
                        </td>
                        <td className="py-2.5 px-3 text-center font-black text-rose-700">
                          <span className="bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-0.5 rounded-full">
                            {z.openCount}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 text-[11px] font-medium truncate max-w-[200px]">
                          {Object.entries(z.departments || {})
                            .map(([k, v]) => `${k} (${v})`)
                            .join(', ')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

export default AdminAnalytics

