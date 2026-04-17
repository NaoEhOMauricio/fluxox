import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react'
import type { User, Session } from '@supabase/supabase-js'
import { supabase } from '../services/supabaseClient'

export interface UserProfile {
  id: string
  plan: 'free' | 'basic' | 'pro'
  mesa: boolean
  delivery: boolean
  expires_at: string | null
  trial_ends_at: string | null
}

interface AuthContextValue {
  user: User | null
  session: Session | null
  loading: boolean
  userProfile: UserProfile | null
  profileLoading: boolean
  /** Dias restantes do trial. -1 = plano pago (sem trial). 0 = expirado. */
  trialDaysLeft: number
  /** true quando trial expirou e plano ainda é 'free' */
  appLocked: boolean
  signIn: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

async function fetchProfile(userId: string): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('id, plan, mesa, delivery, expires_at, trial_ends_at')
    .eq('id', userId)
    .maybeSingle()

  if (error || !data) return null

  // Se a assinatura expirou, tratar features premium como desativadas
  const expired = data.expires_at ? new Date(data.expires_at) < new Date() : false

  return {
    id:            data.id,
    plan:          data.plan as UserProfile['plan'],
    mesa:          expired ? false : data.mesa,
    delivery:      expired ? false : data.delivery,
    expires_at:    data.expires_at,
    trial_ends_at: data.trial_ends_at ?? null,
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user,           setUser]           = useState<User | null>(null)
  const [session,        setSession]        = useState<Session | null>(null)
  const [loading,        setLoading]        = useState(true)
  const [userProfile,    setUserProfile]    = useState<UserProfile | null>(null)
  const [profileLoading, setProfileLoading] = useState(false)

  const loadProfile = useCallback(async (userId: string) => {
    setProfileLoading(true)
    const profile = await fetchProfile(userId)
    setUserProfile(profile)
    setProfileLoading(false)
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setUser(data.session?.user ?? null)
      if (data.session?.user) loadProfile(data.session.user.id)
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s)
      setUser(s?.user ?? null)
      if (s?.user) loadProfile(s.user.id)
      else setUserProfile(null)
    })

    return () => subscription.unsubscribe()
  }, [loadProfile])

  async function signIn(email: string, password: string): Promise<string | null> {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return error ? error.message : null
  }

  async function signOut(): Promise<void> {
    await supabase.auth.signOut()
    setUserProfile(null)
  }

  const refreshProfile = useCallback(async () => {
    if (user) await loadProfile(user.id)
  }, [user, loadProfile])

  // Trial logic
  const trialDaysLeft = (() => {
    if (!userProfile) return 0
    if (userProfile.plan !== 'free') return -1          // plano pago — sem trial
    if (!userProfile.trial_ends_at) return 0            // free sem trial = bloqueado
    const ms = new Date(userProfile.trial_ends_at).getTime() - Date.now()
    return Math.max(0, Math.ceil(ms / 86_400_000))
  })()

  const appLocked = userProfile !== null && userProfile.plan === 'free' && trialDaysLeft === 0

  return (
    <AuthContext.Provider value={{ user, session, loading, userProfile, profileLoading, trialDaysLeft, appLocked, signIn, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
