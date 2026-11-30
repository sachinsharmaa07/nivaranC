import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { SocketProvider } from './context/SocketContext'
import NotificationBanner from './components/NotificationBanner'
import ProtectedRoute from './components/ProtectedRoute'
import GuestRoute from './components/GuestRoute'
import { ErrorBoundary } from './components/ErrorBoundary'
import FloatingMessageButton from './components/messaging/FloatingMessageButton'

// Eager load public entry routes for instant initial render
import Landing from './pages/Landing'
import Login from './pages/Login'
import Register from './pages/Register'

// Lazy load feature and role modules
const NotFound = lazy(() => import('./pages/NotFound'))
const About = lazy(() => import('./pages/About'))
const ContactUs = lazy(() => import('./pages/ContactUs'))
const VerifyOTP = lazy(() => import('./pages/VerifyOTP'))
const SetPassword = lazy(() => import('./pages/SetPassword'))
const PublicTransparency = lazy(() => import('./pages/PublicTransparency'))
const PrivacyPolicy = lazy(() => import('./pages/legal/PrivacyPolicy'))
const TermsOfUse = lazy(() => import('./pages/legal/TermsOfUse'))
const GrievanceRedressal = lazy(() => import('./pages/legal/GrievanceRedressal'))

// Citizen Pages
const CitizenDashboard = lazy(() => import('./pages/citizen/CitizenDashboard'))
const ExpansionWaitlist = lazy(() => import('./pages/citizen/ExpansionWaitlist'))
const ReportIssue = lazy(() => import('./pages/citizen/ReportIssue'))
const MyReports = lazy(() => import('./pages/citizen/MyReports'))
const ReportDetail = lazy(() => import('./pages/citizen/ReportDetail'))
const NearbyIssues = lazy(() => import('./pages/citizen/NearbyIssues'))
const MyData = lazy(() => import('./pages/citizen/MyData'))
const CitizenMessages = lazy(() => import('./pages/citizen/CitizenMessages'))

// Staff Pages
const StaffDashboard = lazy(() => import('./pages/staff/StaffDashboard'))
const StaffTicketDetail = lazy(() => import('./pages/staff/StaffTicketDetail'))
const StaffMessages = lazy(() => import('./pages/staff/StaffMessages'))

// Admin Pages
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'))
const AdminMap = lazy(() => import('./pages/admin/AdminMap'))
const AdminTickets = lazy(() => import('./pages/admin/AdminTickets'))
const AdminTicketDetail = lazy(() => import('./pages/admin/AdminTicketDetail'))
const AdminStaff = lazy(() => import('./pages/admin/AdminStaff'))
const AdminDepartments = lazy(() => import('./pages/admin/AdminDepartments'))
const AdminDisputes = lazy(() => import('./pages/admin/AdminDisputes'))
const AdminAnalytics = lazy(() => import('./pages/admin/AdminAnalytics'))
const AdminMessages = lazy(() => import('./pages/admin/AdminMessages'))

// SuperAdmin Pages
const SuperAdminDashboard = lazy(() => import('./pages/superadmin/SuperAdminDashboard'))
const SuperAdminMunicipalities = lazy(() => import('./pages/superadmin/SuperAdminMunicipalities'))
const SuperAdminAuditLog = lazy(() => import('./pages/superadmin/SuperAdminAuditLog'))
const CityDetail = lazy(() => import('./pages/superadmin/CityDetail'))
const SuperAdminAdmins = lazy(() => import('./pages/superadmin/SuperAdminAdmins'))
const SuperAdminCityRequests = lazy(() => import('./pages/superadmin/SuperAdminCityRequests'))
const SuperAdminCivicUpdates = lazy(() => import('./pages/superadmin/SuperAdminCivicUpdates'))
const SuperAdminContacts = lazy(() => import('./pages/superadmin/SuperAdminContacts'))
const SuperAdminMessages = lazy(() => import('./pages/superadmin/SuperAdminMessages'))

const Profile = lazy(() => import('./pages/Profile'))

function RouteFallback() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-4 border-sovereign-indigo border-t-transparent rounded-full animate-spin" />
        <p className="text-gray-500 text-sm">Loading page…</p>
      </div>
    </div>
  )
}

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <SocketProvider>
        <BrowserRouter>
          <NotificationBanner />
          <Suspense fallback={<RouteFallback />}>
            <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<ContactUs />} />
            <Route path="/transparency" element={<PublicTransparency />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<TermsOfUse />} />
            <Route path="/grievance" element={<GrievanceRedressal />} />
            <Route path="/register" element={<GuestRoute><Register /></GuestRoute>} />
            <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
            <Route path="/verify-otp" element={<GuestRoute><VerifyOTP /></GuestRoute>} />
            <Route path="/set-password" element={<SetPassword />} />
            
            {/* Protected Routes */}
            <Route 
              path="/citizen" 
              element={
                <ProtectedRoute allowedRoles={['citizen']}>
                  <CitizenDashboard />
                </ProtectedRoute>
              } 
            />
            <Route
              path="/citizen/expansion-waitlist"
              element={
                <ProtectedRoute allowedRoles={['citizen']}>
                  <ExpansionWaitlist />
                </ProtectedRoute>
              }
            />
            <Route 
              path="/citizen/report" 
              element={
                <ProtectedRoute allowedRoles={['citizen']}>
                  <ReportIssue />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/citizen/reports" 
              element={
                <ProtectedRoute allowedRoles={['citizen']}>
                  <MyReports />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/citizen/reports/:id" 
              element={
                <ProtectedRoute allowedRoles={['citizen']}>
                  <ReportDetail />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/citizen/nearby" 
              element={
                <ProtectedRoute allowedRoles={['citizen']}>
                  <NearbyIssues />
                </ProtectedRoute>
              } 
            />
            <Route
              path="/citizen/data"
              element={
                <ProtectedRoute allowedRoles={['citizen']}>
                  <MyData />
                </ProtectedRoute>
              }
            />
            <Route 
              path="/messages" 
              element={
                <ProtectedRoute allowedRoles={['citizen']}>
                  <CitizenMessages />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/staff" 
              element={
                <ProtectedRoute allowedRoles={['staff']}>
                  <StaffDashboard />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/staff/tickets/:id" 
              element={
                <ProtectedRoute allowedRoles={['staff']}>
                  <StaffTicketDetail />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/staff/messages" 
              element={
                <ProtectedRoute allowedRoles={['staff']}>
                  <StaffMessages />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/admin" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboard />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/admin/messages" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminMessages />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/admin/analytics" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminAnalytics />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/admin/map" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminMap />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/admin/tickets" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminTickets />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/admin/tickets/:id" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminTicketDetail />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/admin/staff" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminStaff />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/admin/departments" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDepartments />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/admin/disputes" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDisputes />
                </ProtectedRoute>
              } 
            />

            {/* ── Super Admin Routes ── */}
            <Route 
              path="/superadmin" 
              element={
                <ProtectedRoute allowedRoles={['superadmin']}>
                  <SuperAdminDashboard />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/superadmin/municipalities" 
              element={
                <ProtectedRoute allowedRoles={['superadmin']}>
                  <SuperAdminMunicipalities />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/superadmin/municipalities/:id" 
              element={
                <ProtectedRoute allowedRoles={['superadmin']}>
                  <CityDetail />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/superadmin/admins" 
              element={
                <ProtectedRoute allowedRoles={['superadmin']}>
                  <SuperAdminAdmins />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/superadmin/city-requests" 
              element={
                <ProtectedRoute allowedRoles={['superadmin']}>
                  <SuperAdminCityRequests />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/superadmin/audit-log" 
              element={
                <ProtectedRoute allowedRoles={['superadmin']}>
                  <SuperAdminAuditLog />
                </ProtectedRoute>
              } 
            />
            <Route
              path="/superadmin/civic-updates"
              element={
                <ProtectedRoute allowedRoles={['superadmin']}>
                  <SuperAdminCivicUpdates />
                </ProtectedRoute>
              }
            />
            <Route
              path="/superadmin/contacts"
              element={
                <ProtectedRoute allowedRoles={['superadmin']}>
                  <SuperAdminContacts />
                </ProtectedRoute>
              }
            />
            <Route
              path="/superadmin/messages"
              element={
                <ProtectedRoute allowedRoles={['superadmin']}>
                  <SuperAdminMessages />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute allowedRoles={['citizen', 'staff', 'admin', 'superadmin']}>
                  <Profile />
                </ProtectedRoute>
              }
            />
            {/* Catch-all 404 Route */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
          <FloatingMessageButton />
        </BrowserRouter>
      </SocketProvider>
    </AuthProvider>
    </ErrorBoundary>
  )
}

export default App
