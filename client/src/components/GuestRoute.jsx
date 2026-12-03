import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getRoleDashboard } from '../utils/roleUtils'

/**
 * GuestRoute ensures that authenticated users (citizens, staff, municipal admins, super admins)
 * are NEVER able to access public guest pages like /login, /register, or /verify-otp.
 * They are immediately and seamlessly redirected to their respective portal dashboard.
 */
export default function GuestRoute({ children }) {
  const { user, loading, isAuthenticated } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-[#1C3557] border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-slate-500 font-medium">Validating sovereign session…</p>
        </div>
      </div>
    )
  }

  if (isAuthenticated() && user) {
    // If citizen is still in registration flow (pending city selection or pending expansion),
    // allow them to remain on /register to complete Stage 3
    if (user.role === 'citizen' && (!user.municipality || user.jurisdictionStatus === 'pending_expansion')) {
      return children
    }
    return <Navigate to={getRoleDashboard(user.role)} replace />
  }

  return children
}
