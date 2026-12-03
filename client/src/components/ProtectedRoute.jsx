import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getRoleDashboard } from '../utils/roleUtils'
import ConsentGateModal from './ConsentGateModal'

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading, isAuthenticated } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-[#1C3557] border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!isAuthenticated() || !user) {
    return <Navigate to="/login" replace />
  }

  if (user.consentRequired) {
    return <ConsentGateModal />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    // Redirect to appropriate dashboard based on role
    return <Navigate to={getRoleDashboard(user.role)} replace />
  }

  return children
}

export default ProtectedRoute
