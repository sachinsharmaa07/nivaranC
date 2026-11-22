/**
 * Role-based redirection and display helpers
 */

export const getRoleDashboard = (role) => {
  switch (role) {
    case 'superadmin':
      return '/superadmin'
    case 'admin':
      return '/admin'
    case 'staff':
      return '/staff'
    case 'citizen':
      return '/citizen'
    default:
      return '/'
  }
}

export const getRoleDisplayName = (role) => {
  switch (role) {
    case 'superadmin':
      return 'Super Admin Console'
    case 'admin':
      return 'Municipal Admin Command'
    case 'staff':
      return 'Field Staff Desk'
    case 'citizen':
      return 'Citizen Dashboard'
    default:
      return 'Dashboard'
  }
}
