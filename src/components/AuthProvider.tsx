'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '@/services/firebase'
import { useAppStore } from '@/store/useAppStore'
import { getProfile, getSettings } from '@/services/firestore'

const PUBLIC_PATHS = ['/login', '/signup']

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const setUser = useAppStore(s => s.setUser)
  const setInitialised = useAppStore(s => s.setInitialised)
  const setProfile = useAppStore(s => s.setProfile)
  const setSettings = useAppStore(s => s.setSettings)
  const clearUserData = useAppStore(s => s.clearUserData)
  const router = useRouter()

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        // Signed out (or session expired): drop any health data held in memory
        // so it can't be seen by the next person using this device.
        clearUserData()
      }
      setUser(user)
      if (user) {
        try {
          const [profile, settings] = await Promise.all([
            getProfile(user.uid),
            getSettings(user.uid),
          ])
          setProfile(profile)
          setSettings(settings)
        } catch (error) {
          // Don't leave the app stuck on the loading screen if Firestore is
          // unreachable; pages fall back to default settings.
          console.error('Error loading profile/settings:', error)
        }
      }
      setInitialised(true)

      // Read the live path: the listener outlives the page it was mounted on.
      const currentPath = window.location.pathname
      if (!user && !PUBLIC_PATHS.some(p => currentPath.startsWith(p))) {
        router.replace('/login')
      }
      if (user && PUBLIC_PATHS.some(p => currentPath.startsWith(p))) {
        router.replace('/dashboard')
      }
    })
    return unsub
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <>{children}</>
}
