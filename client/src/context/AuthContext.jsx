import { createContext, useContext, useState, useEffect } from 'react'
import api from '../utils/api'

const AuthContext = createContext(null)

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('token')
    const userData = localStorage.getItem('user')

    if (token && userData) {
      try {
        setUser(JSON.parse(userData))
      } catch {
        localStorage.removeItem('user')
        localStorage.removeItem('token')
      }
    }
    setLoading(false)

    // Refresh consent/profile status silently if logged in
    if (token) {
      api
        .get('/api/auth/me')
        .then((res) => {
          if (res.data?.user) {
            setUser((prev) => {
              const merged = { ...(prev || {}), ...res.data.user }
              localStorage.setItem('user', JSON.stringify(merged))
              return merged
            })
          }
        })
        .catch(() => {
          // Ignore network/401 errors on startup; route guards handle auth
        })
    }
  }, [])

  useEffect(() => {
    const handleConsentRequired = () => {
      setUser((prev) => {
        if (!prev) return prev
        const updated = { ...prev, consentRequired: true }
        localStorage.setItem('user', JSON.stringify(updated))
        return updated
      })
    }
    window.addEventListener('nivaran:consent-required', handleConsentRequired)
    return () => window.removeEventListener('nivaran:consent-required', handleConsentRequired)
  }, [])

  const login = (token, userData) => {
    localStorage.setItem('token', token)
    localStorage.setItem('user', JSON.stringify(userData))
    setUser(userData)
  }

  const logout = () => {
    const token = localStorage.getItem('token')
    if (token) {
      api.post('/api/auth/logout').catch(() => {})
    }
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
  }

  // Update partial user fields in context + localStorage (e.g. after jurisdiction update)
  const updateUser = (partialData) => {
    setUser(prev => {
      if (!prev) return prev
      const updated = { ...prev, ...partialData }
      localStorage.setItem('user', JSON.stringify(updated))
      return updated
    })
  }

  const isAuthenticated = () => {
    return !!user
  }

  // Helper: does the logged-in citizen still need to pick their municipality?
  const needsJurisdictionSetup =
    user?.role === 'citizen' &&
    (user?.jurisdictionStatus === 'pending_expansion' || !user?.municipality)

  return (
    <AuthContext.Provider value={{ user, login, logout, updateUser, isAuthenticated, loading, needsJurisdictionSetup }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
