'use client'

import { useEffect, useRef, useState } from 'react'
import { AppShell } from '@/components/app/AppChrome'
import AuthForm from '@/components/AuthForm'
import AccountDashboard from '@/components/AccountDashboard'
import BrandLoadingScreen from '@/components/BrandLoadingScreen'
import { readSignupUnfinished } from '@/lib/account/readSignupUnfinished'
import { subscribeSignupProgress } from '@/lib/account/signupProgress'
import { supabase } from '@/lib/supabase'

type AccountUser = {
  id: string
  email: string
  emailVerified: boolean
}

type Screen = 'loading' | 'recovery' | 'invalid' | 'ready'

function toAccountUser(user: { id: string; email?: string; email_confirmed_at?: string | null }): AccountUser {
  return {
    id: user.id,
    email: user.email || '',
    emailVerified: user.email_confirmed_at !== null && user.email_confirmed_at !== undefined,
  }
}

function clearRecoveryUrl() {
  const url = new URL(window.location.href)
  url.searchParams.delete('reset')
  url.searchParams.delete('code')
  url.searchParams.delete('error')
  url.searchParams.delete('error_code')
  url.searchParams.delete('error_description')
  url.hash = ''
  const search = url.searchParams.toString()
  window.history.replaceState({}, '', `${url.pathname}${search ? `?${search}` : ''}`)
}

export default function AccountPage() {
  const [screen, setScreen] = useState<Screen>('loading')
  const [user, setUser] = useState<AccountUser | null>(null)
  const [loginFirst, setLoginFirst] = useState(false)
  const [notice, setNotice] = useState('')
  const [nextPassword, setNextPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [signupOpen, setSignupOpen] = useState(false)
  const [signupChecked, setSignupChecked] = useState(false)
  const recoveryLock = useRef(false)

  useEffect(() => {
    let cancelled = false
    const sync = () => {
      void supabase.auth.getSession().then(async ({ data }) => {
        const userId = data.session?.user.id
        if (!userId) {
          if (!cancelled) {
            setSignupOpen(false)
            setSignupChecked(true)
          }
          return
        }
        const unfinished = await readSignupUnfinished(userId)
        if (!cancelled) {
          setSignupOpen(unfinished)
          setSignupChecked(true)
        }
      })
    }
    sync()
    const stop = subscribeSignupProgress(sync)
    const { data: authListener } = supabase.auth.onAuthStateChange(() => { sync() })
    return () => {
      cancelled = true
      stop()
      authListener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    const search = new URLSearchParams(window.location.search)
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    const resetFlag = search.get('reset') === '1'
    const code = search.get('code')
    const hashRecovery = hash.get('type') === 'recovery'
    const linkError = search.get('error') || hash.get('error') || search.get('error_code') || hash.get('error_code')

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (cancelled) return
      if (event === 'PASSWORD_RECOVERY') {
        recoveryLock.current = true
        setScreen('recovery')
        if (session?.user) setUser(toAccountUser(session.user))
        return
      }
      if (recoveryLock.current) {
        if (session?.user) setUser(toAccountUser(session.user))
        return
      }
      setUser(session?.user ? toAccountUser(session.user) : null)
    })

    const boot = async () => {
      if (linkError && (resetFlag || hashRecovery || code)) {
        if (!cancelled) setScreen('invalid')
        return
      }
      const { data: { session } } = await supabase.auth.getSession()
      if (cancelled) return
      if (recoveryLock.current || hashRecovery || ((resetFlag || code) && session?.user)) {
        recoveryLock.current = true
        if (session?.user) setUser(toAccountUser(session.user))
        setScreen('recovery')
        return
      }
      if (code && !session) {
        const exchanged = await supabase.auth.exchangeCodeForSession(code)
        if (cancelled) return
        if (exchanged.error || !exchanged.data.session?.user) {
          setScreen('invalid')
          return
        }
        recoveryLock.current = true
        setUser(toAccountUser(exchanged.data.session.user))
        setScreen('recovery')
        return
      }
      if (resetFlag || hashRecovery) {
        setScreen('invalid')
        return
      }
      setUser(session?.user ? toAccountUser(session.user) : null)
      setScreen('ready')
    }

    void boot()
    return () => {
      cancelled = true
      authListener.subscription.unsubscribe()
    }
  }, [])

  async function saveRecoveryPassword(event: React.FormEvent) {
    event.preventDefault()
    setFormError('')
    if (nextPassword.length < 8) {
      setFormError('Use at least 8 characters.')
      return
    }
    if (nextPassword !== confirmPassword) {
      setFormError('Those passwords do not match.')
      return
    }
    setSaving(true)
    const { error } = await supabase.auth.updateUser({ password: nextPassword })
    setSaving(false)
    if (error) {
      setFormError(error.message)
      return
    }
    recoveryLock.current = false
    clearRecoveryUrl()
    setNotice('Password updated.')
    setScreen('ready')
  }

  if (screen === 'loading' || (user && !signupChecked)) {
    return (
      <AppShell>
        <BrandLoadingScreen />
      </AppShell>
    )
  }

  if (screen === 'recovery') {
    return (
      <AppShell>
        <div className="px-4 py-6">
          <div className="bg-white rounded-xl border border-[#e5e3dc] shadow-sm p-8">
            <h1 className="text-2xl font-serif text-[#1a1a1a] mb-2">Sign in with a 6-digit code</h1>
            <p className="text-sm text-[#6b6b6b] mb-6">Enter your email on the Log In tab. We send a 6-digit code. There is no password to remember.</p>
            <form onSubmit={(event) => { void saveRecoveryPassword(event) }}>
              <label className="block text-xs font-semibold text-[#3a3a3a] mb-1.5" htmlFor="recovery-password">New password</label>
              <input
                id="recovery-password"
                type="password"
                value={nextPassword}
                onChange={(event) => setNextPassword(event.target.value)}
                autoComplete="new-password"
                minLength={8}
                className="w-full px-3 py-2.5 border border-[#d4d1c5] rounded-md text-sm mb-4 focus:outline-none focus:border-[#2d4a3e] focus:ring-1 focus:ring-[#2d4a3e]"
              />
              <label className="block text-xs font-semibold text-[#3a3a3a] mb-1.5" htmlFor="recovery-confirm">Confirm password</label>
              <input
                id="recovery-confirm"
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                autoComplete="new-password"
                minLength={8}
                className="w-full px-3 py-2.5 border border-[#d4d1c5] rounded-md text-sm mb-4 focus:outline-none focus:border-[#2d4a3e] focus:ring-1 focus:ring-[#2d4a3e]"
              />
              {formError ? <p className="text-sm text-[#a04545] mb-4">{formError}</p> : null}
              <button
                type="submit"
                disabled={saving || nextPassword.length < 8 || nextPassword !== confirmPassword}
                className="w-full py-3 bg-[#2d4a3e] text-white text-sm font-semibold rounded-md hover:bg-[#1f3329] disabled:bg-[#c0bdb1] disabled:cursor-not-allowed"
              >
                {saving ? 'Saving...' : 'Back to Log In'}
              </button>
            </form>
          </div>
        </div>
      </AppShell>
    )
  }

  if (screen === 'invalid') {
    return (
      <AppShell>
        <div className="px-4 py-6">
          <div className="bg-white rounded-xl border border-[#e5e3dc] shadow-sm p-8">
            <h1 className="text-2xl font-serif text-[#1a1a1a] mb-2">Sign in with a 6-digit code</h1>
            <p className="text-sm text-[#3a3a3a] leading-relaxed mb-6">
              Enter your email on the Log In tab. We send a 6-digit code. If it does not arrive, check spam or tap to resend. There is no password to remember.
            </p>
            <button
              type="button"
              onClick={() => {
                clearRecoveryUrl()
                setUser(null)
                setLoginFirst(true)
                setScreen('ready')
              }}
              className="w-full py-3 bg-[#2d4a3e] text-white text-sm font-semibold rounded-md hover:bg-[#1f3329]"
            >
              Back to Log In
            </button>
          </div>
        </div>
      </AppShell>
    )
  }

  if (user && !signupOpen) {
    return (
      <AppShell>
      <AccountDashboard
        userId={user.id}
        userEmail={user.email}
        emailVerified={user.emailVerified}
        notice={notice}
      />
      </AppShell>
    )
  }

  return (
    <AppShell>
      <AuthForm showBackLink={false} {...(loginFirst ? { initialMode: 'login' as const } : {})} />
    </AppShell>
  )
}
