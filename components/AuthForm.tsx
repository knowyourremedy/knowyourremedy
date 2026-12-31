'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { resolveAuthMode, type AuthMode } from '@/lib/account/authMode'
import { stripInviteParam } from '@/lib/account/inviteUrl'
import { queueGuide } from '@/lib/account/guideStore'
import { notifyDealsAccessChanged } from '@/lib/deals/dealsAccessEvent'
import { supabase } from '@/lib/supabase'
import { DISPOSABLE_EMAIL_MESSAGE, isDisposableEmail } from '@/lib/account/disposableEmail'
import { registerThisDevice } from '@/lib/account/registerDevice'
import { ensureOwnerCabinet, refreshFamily, saveSelfProfileName } from '@/lib/account/familyStore'
import { normalizeProfileName } from '@/lib/account/profileName'
import { readSignupUnfinished } from '@/lib/account/readSignupUnfinished'
import { clearSignupDraft, readSignupDraft, writeSignupDraft } from '@/lib/account/signupProgress'
import DeviceLimitModal from '@/components/account/DeviceLimitModal'
import SignupFeatureCards from '@/components/account/SignupFeatureCards'
import SignupHero from '@/components/account/SignupHero'

type Mode = AuthMode
type SignupStep = 'gate' | 'email' | 'code' | 'cabinet' | 'birthday'
type LoginStep = 'email' | 'code'

const fieldStyle = {
  width: '100%',
  border: '1px solid #e4ddd2',
  borderRadius: 14,
  padding: '12px',
  background: '#fffdf9',
  fontSize: 16,
  color: '#1a2e27',
  boxSizing: 'border-box' as const,
}

const ctaStyle = {
  width: '100%',
  minHeight: 50,
  border: 0,
  borderRadius: 14,
  background: '#2d4a3e',
  color: '#fff',
  fontSize: 16,
  fontWeight: 750,
} as const

export default function AuthForm({ showBackLink = true, initialMode }: { showBackLink?: boolean; initialMode?: Mode } = {}) {
  const [mode, setMode] = useState<Mode>(() => {
    if (readSignupDraft()) return 'signup'
    if (initialMode === 'signup' || initialMode === 'login') return initialMode
    if (typeof window === 'undefined') return 'login'
    const params = new URLSearchParams(window.location.search)
    return resolveAuthMode({
      initialMode,
      invite: params.get('invite'),
      pathname: window.location.pathname,
      signup: params.get('signup') === '1',
    })
  })
  const [email, setEmail] = useState(() => readSignupDraft()?.email ?? '')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [otpSent, setOtpSent] = useState(() => Boolean(readSignupDraft()))
  const [otp, setOtp] = useState('')
  const [deviceBlock, setDeviceBlock] = useState<string | null>(null)
  const [pendingToken, setPendingToken] = useState('')
  const [agreedToTerms, setAgreedToTerms] = useState(false)
  const [inviteToken, setInviteToken] = useState(() => {
    if (typeof window === 'undefined') return ''
    return readSignupDraft()?.inviteToken || new URLSearchParams(window.location.search).get('invite')?.trim() || ''
  })
  const [checkedInvite, setCheckedInvite] = useState('')
  const [inviteResult, setInviteResult] = useState<'valid' | 'used' | 'revoked' | 'missing'>('missing')
  const [inviteRequired, setInviteRequired] = useState(true)
  const [signupStep, setSignupStep] = useState<SignupStep>(() => readSignupDraft()?.step ?? 'gate')
  const [loginStep, setLoginStep] = useState<LoginStep>('email')
  const [cabinetName, setCabinetName] = useState(() => readSignupDraft()?.cabinetName ?? '')
  const [signedUpUserId, setSignedUpUserId] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [keyboardOpen, setKeyboardOpen] = useState(false)

  const calculateAge = (dob: string): number => {
    if (!dob) return 0
    const birthDate = new Date(dob)
    const today = new Date()
    let age = today.getFullYear() - birthDate.getFullYear()
    const monthDiff = today.getMonth() - birthDate.getMonth()
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--
    }
    return age
  }

  const age = calculateAge(dateOfBirth)
  const isMinor = dateOfBirth !== '' && age < 18
  const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

  const canSubmitLogin = isValidEmail && !loading && (!otpSent || otp.trim().length === 6)
  const inviteTokenTrimmed = inviteToken.trim()
  const inviteState: 'idle' | 'valid' | 'used' | 'revoked' | 'missing' | 'checking' =
    !inviteTokenTrimmed ? 'idle' : checkedInvite === inviteTokenTrimmed ? inviteResult : 'checking'
  const canSubmitSignup =
    isValidEmail &&
    dateOfBirth !== '' &&
    !isMinor &&
    agreedToTerms &&
    (!inviteRequired || inviteState === 'valid') &&
    !loading &&
    Boolean(signedUpUserId)
  const namedCabinet = normalizeProfileName(cabinetName)
  const cabinetPreview = namedCabinet ? `${namedCabinet}'s Cabinet` : 'My Cabinet'

  useEffect(() => {
    void supabase.auth.getSession().then(async ({ data }) => {
      const user = data.session?.user
      if (!user?.id) return
      const unfinished = await readSignupUnfinished(user.id)
      if (!unfinished) return
      setMode('signup')
      setSignedUpUserId(user.id)
      setOtpSent(true)
      if (user.email) setEmail(user.email)
      const metaInvite = typeof user.user_metadata?.invite_token === 'string' ? user.user_metadata.invite_token.trim() : ''
      if (metaInvite) setInviteToken((current) => current || metaInvite)
      const draft = readSignupDraft()
      setSignupStep(draft?.step === 'birthday' ? 'birthday' : 'cabinet')
      if (draft?.cabinetName) setCabinetName(draft.cabinetName)
    })
    void fetch('/api/invites/launch')
      .then((res) => res.json())
      .then((body: { inviteRequired?: boolean }) => {
        setInviteRequired(body.inviteRequired !== false)
      })
      .catch(() => setInviteRequired(true))
  }, [initialMode])

  useEffect(() => {
    const token = inviteToken.trim()
    if (!token) return
    const timer = window.setTimeout(() => {
      void fetch(`/api/invites/validate?token=${encodeURIComponent(token)}`)
        .then((res) => res.json())
        .then((body: { status?: string }) => {
          if (body.status === 'valid') setInviteResult('valid')
          else if (body.status === 'used') setInviteResult('used')
          else if (body.status === 'revoked') setInviteResult('revoked')
          else setInviteResult('missing')
          setCheckedInvite(token)
        })
        .catch(() => {
          setInviteResult('missing')
          setCheckedInvite(token)
        })
    }, 250)
    return () => window.clearTimeout(timer)
  }, [inviteToken])

  useEffect(() => {
    const sync = () => {
      const view = window.visualViewport
      if (!view) return
      setKeyboardOpen(window.innerHeight - view.height - view.offsetTop > 80)
    }
    sync()
    window.visualViewport?.addEventListener('resize', sync)
    window.visualViewport?.addEventListener('scroll', sync)
    return () => {
      window.visualViewport?.removeEventListener('resize', sync)
      window.visualViewport?.removeEventListener('scroll', sync)
    }
  }, [])

  const recheckInvite = async (): Promise<boolean> => {
    if (!inviteRequired) return true
    const token = inviteToken.trim()
    if (!token) {
      setError('An invite code is required to sign up right now.')
      return false
    }
    const check = await fetch(`/api/invites/validate?token=${encodeURIComponent(token)}`)
    const statusBody = await check.json().catch(() => ({})) as { status?: string }
    if (statusBody.status !== 'valid') {
      const status = statusBody.status === 'used' || statusBody.status === 'revoked' ? statusBody.status : 'missing'
      setInviteResult(status)
      setCheckedInvite(token)
      setError(status === 'used'
        ? 'That invite has already been used.'
        : status === 'revoked'
          ? 'That invite was revoked.'
          : 'That invite was not found.')
      return false
    }
    setInviteResult('valid')
    setCheckedInvite(token)
    return true
  }

  const finishAccount = async (userId: string, access: string | undefined) => {
    queueGuide(`user:${userId}`)
    const now = new Date().toISOString()
    const termsAcceptedAt = now
    const profileFields = {
      date_of_birth: dateOfBirth,
      is_guardian: false,
      terms_agreed_at: now,
      terms_version: 1,
      privacy_agreed_at: now,
      privacy_version: 1,
    }

    const { error: profileError } = await supabase
      .from('profiles')
      .update(profileFields)
      .eq('id', userId)

    if (profileError) {
      console.error('Profile update error:', profileError)
    }
    await supabase.auth.updateUser({ data: { terms_accepted_at: termsAcceptedAt, invite_token: inviteToken.trim() || null } })
    if (!access) throw new Error('Sign in first.')
    const accepted = await fetch('/api/account/accept-terms', {
      method: 'POST',
      headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        termsAcceptedAt,
        dateOfBirth,
        isGuardian: false,
        termsAgreedAt: now,
        termsVersion: 1,
        privacyAgreedAt: now,
        privacyVersion: 1,
      }),
    })
    if (!accepted.ok) {
      const body = await accepted.json().catch(() => ({})) as { error?: string }
      throw new Error(body.error || 'Terms could not be recorded yet.')
    }
    const token = inviteToken.trim()
    if (token) {
      const redeemed = await fetch('/api/invites/redeem', {
        method: 'POST',
        headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, termsAcceptedAt }),
      })
      if (!redeemed.ok) {
        const body = await redeemed.json().catch(() => ({})) as { error?: string }
        throw new Error(body.error || 'Could not redeem that invite.')
      }
      stripInviteParam()
      notifyDealsAccessChanged()
    }
  }

  const sendSignupCode = async () => {
    setError(null)
    setSuccessMessage(null)
    setLoading(true)
    try {
      if (!(await recheckInvite())) return
      if (isDisposableEmail(email)) {
        setError(DISPOSABLE_EMAIL_MESSAGE)
        return
      }
      const emailCheck = await fetch('/api/account/email-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      if (!emailCheck.ok) {
        const emailBody = await emailCheck.json().catch(() => ({})) as { error?: string }
        setError(emailBody.error || DISPOSABLE_EMAIL_MESSAGE)
        return
      }
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: true,
          data: { invite_token: inviteToken.trim() || null },
        },
      })
      if (otpError) throw otpError
      setOtpSent(true)
      setSignupStep('code')
      setSuccessMessage('Enter the 6-digit code from your email.')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  const verifySignupCode = async () => {
    setError(null)
    setSuccessMessage(null)
    setLoading(true)
    try {
      if (!(await recheckInvite())) return
      const { data, error: signUpError } = await supabase.auth.verifyOtp({
        email,
        token: otp.trim(),
        type: 'email',
      })
      if (signUpError) throw signUpError
      if (!data.user) {
        setError('Sign-in did not start a session. Try again.')
        return
      }
      writeSignupDraft({
        inviteToken: inviteToken.trim(),
        email,
        cabinetName,
        step: 'cabinet',
      })
      setSignedUpUserId(data.user.id)
      const access = data.session?.access_token
      if (access) {
        const devices = await registerThisDevice(access)
        if (devices.signedOut) {
          await supabase.auth.signOut({ scope: 'local' })
          clearSignupDraft()
          setError('That sign-in was already signed out. Request a new code.')
          return
        }
        if (devices.blocked) {
          setPendingToken(access)
          setDeviceBlock(devices.oldestLabel)
          setSignupStep('cabinet')
          return
        }
      }
      setSignupStep('cabinet')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  const saveCabinetStep = async (skip: boolean) => {
    setError(null)
    setLoading(true)
    try {
      const session = await supabase.auth.getSession()
      const userId = signedUpUserId || session.data.session?.user.id || ''
      if (!userId) {
        setError('Sign in first.')
        return
      }
      await ensureOwnerCabinet(userId)
      const name = skip ? '' : cabinetName
      if (!skip && name.trim()) {
        if (!normalizeProfileName(name)) {
          setError('Use a name or initials, up to 40 characters.')
          return
        }
        const saved = await saveSelfProfileName(userId, name)
        if (!saved) {
          setError('Could not save that name.')
          return
        }
      } else {
        await refreshFamily(userId)
      }
      writeSignupDraft({
        inviteToken: inviteToken.trim(),
        email,
        cabinetName: skip ? '' : cabinetName,
        step: 'birthday',
      })
      if (skip) setCabinetName('')
      setSignupStep('birthday')
    } finally {
      setLoading(false)
    }
  }

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMessage(null)
    setLoading(true)

    try {
      if (!(await recheckInvite())) return
      if (isMinor) {
        await supabase.auth.signOut({ scope: 'local' })
        clearSignupDraft()
        setSignedUpUserId('')
        setError('You must be 18 or older to create an account. Parents can add a child\'s Cabinet inside their own account.')
        return
      }
      if (!agreedToTerms) {
        setError('Check the box to agree to the Terms & Conditions and Privacy Policy before creating an account.')
        return
      }
      const session = await supabase.auth.getSession()
      const userId = signedUpUserId || session.data.session?.user.id || ''
      const access = session.data.session?.access_token
      if (!userId) {
        setError('Sign in first.')
        return
      }
      await finishAccount(userId, access)
      clearSignupDraft()
      setSuccessMessage('Account created.')
      setEmail('')
      setDateOfBirth('')
      setOtp('')
      setOtpSent(false)
      setAgreedToTerms(false)
      if (window.location.pathname === '/signup' || window.location.pathname === '/account') window.location.assign('/')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  const handleLogIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      if (!otpSent) {
        const { error: otpError } = await supabase.auth.signInWithOtp({
          email,
          options: { shouldCreateUser: false },
        })
        if (otpError) throw otpError
        setOtpSent(true)
        setLoginStep('code')
        setSuccessMessage('Enter the 6-digit code from your email.')
        return
      }
      const { data, error: signInError } = await supabase.auth.verifyOtp({
        email,
        token: otp.trim(),
        type: 'email',
      })

      if (signInError) throw signInError
      if (!data.session) {
        setError('Sign-in did not start a session. Try again.')
        return
      }
      const devices = await registerThisDevice(data.session.access_token)
      if (devices.signedOut) {
        await supabase.auth.signOut({ scope: 'local' })
        setError('That sign-in was already signed out. Request a new code.')
        return
      }
      if (devices.blocked) {
        setPendingToken(data.session.access_token)
        setDeviceBlock(devices.oldestLabel)
        return
      }
      if (window.location.pathname === '/signup' || window.location.pathname === '/account') window.location.assign('/')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'That code did not work. Try again.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  const stepNumber = signupStep === 'email' ? 1 : signupStep === 'code' ? 2 : signupStep === 'cabinet' ? 3 : signupStep === 'birthday' ? 4 : 0
  const showHero = signupStep === 'code' || !keyboardOpen || (mode === 'signup' && signupStep === 'gate')
  const compact = keyboardOpen || (mode === 'signup' && signupStep === 'gate')

  const goLogin = () => {
    setMode('login')
    setError(null)
    setSuccessMessage(null)
    setOtp('')
    setOtpSent(false)
    setLoginStep('email')
  }

  const goSignup = () => {
    setMode('signup')
    setError(null)
    setSuccessMessage(null)
    setOtp('')
    setOtpSent(false)
    setSignupStep('gate')
  }

  return (
    <main style={{ minHeight: '100%', background: '#faf7f2', color: '#1a2e27', fontFamily: 'var(--font-inter), sans-serif', display: 'flex', flexDirection: 'column' }}>
      {showBackLink ? (
        <Link href="/" style={{ margin: '12px 16px 0', color: '#2d4a3e', fontSize: 14, fontWeight: 650, textDecoration: 'none' }}>
          ← Back to KnowYourRemedy
        </Link>
      ) : null}

      {mode === 'signup' && stepNumber > 0 ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px' }}>
          <button
            type="button"
            aria-label="Back"
            onClick={() => {
              setError(null)
              if (signupStep === 'email') setSignupStep('gate')
              else if (signupStep === 'code') { setSignupStep('email'); setOtpSent(false); setOtp('') }
              else if (signupStep === 'cabinet') setSignupStep('code')
              else if (signupStep === 'birthday') setSignupStep('cabinet')
            }}
            style={{ width: 32, height: 32, borderRadius: '50%', border: '1px solid #e4ddd2', background: '#fffdf9', color: '#2d4a3e', fontSize: 18 }}
          >
            ‹
          </button>
          <div style={{ color: '#5c665f', fontSize: 13, fontWeight: 750 }}>Step {stepNumber} of 4</div>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 5 }}>
            {[1, 2, 3, 4].map((dot) => (
              <span key={dot} style={{ width: 18, height: 6, borderRadius: 999, background: dot <= stepNumber ? '#2d4a3e' : '#e4ddd2' }} />
            ))}
          </div>
        </div>
      ) : null}

      {showHero ? <SignupHero compact={compact || signupStep === 'gate'} /> : null}

      <div style={{ padding: '12px 16px 16px', flex: 1, display: 'flex', flexDirection: 'column' }}>
        {error ? (
          <div style={{ marginBottom: 12, padding: 10, background: '#fdecea', border: '1px solid #f5c6c1', borderRadius: 12 }}>
            <p style={{ margin: 0, fontSize: 14, color: '#8a2a1f' }}>{error}</p>
          </div>
        ) : null}
        {successMessage ? (
          <div style={{ marginBottom: 12, padding: 10, background: '#e8f3ec', border: '1px solid #b8d9c2', borderRadius: 12 }}>
            <p style={{ margin: 0, fontSize: 14, color: '#1f5132' }}>{successMessage}</p>
          </div>
        ) : null}

        {mode === 'login' ? (
          <form onSubmit={handleLogIn} style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
            <h1 style={{ margin: 0, fontFamily: 'var(--font-playfair), Georgia, serif', fontSize: compact ? 24 : 28, lineHeight: 1.08 }}>
              {loginStep === 'code' ? 'Enter your code' : 'Welcome back'}
            </h1>
            <p style={{ margin: '6px 0 0', color: '#4d5852', fontSize: 14, lineHeight: 1.35 }}>
              {loginStep === 'code' ? `Sent to ${email}` : 'Log in with a 6-digit email code. No password.'}
            </p>
            {loginStep === 'email' ? (
              <>
                <label htmlFor="email" style={{ display: 'block', margin: '12px 0 5px', fontSize: 12, fontWeight: 750, color: '#2d4a3e' }}>Email</label>
                <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} style={fieldStyle} placeholder="you@example.com" autoComplete="email" required />
              </>
            ) : (
              <>
                <p style={{ margin: '8px 0 0', color: '#5c665f', fontSize: 13 }}>Check your inbox. It can take a minute.</p>
                <label htmlFor="otp" style={{ display: 'block', margin: '12px 0 5px', fontSize: 12, fontWeight: 750, color: '#2d4a3e' }}>6-digit email code</label>
                <input id="otp" inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} style={fieldStyle} placeholder="123456" required />
              </>
            )}
            <div style={{ marginTop: 'auto', paddingTop: 16 }}>
              <button type="submit" disabled={!canSubmitLogin} style={{ ...ctaStyle, background: canSubmitLogin ? '#2d4a3e' : '#c0bdb1' }}>
                {loading ? (otpSent ? 'Checking code...' : 'Sending code...') : (otpSent ? 'Verify code' : 'Email me a code')}
              </button>
              <button type="button" onClick={goSignup} style={{ display: 'block', width: '100%', marginTop: 12, border: 0, background: 'transparent', color: '#2d4a3e', fontSize: 13, fontWeight: 750, textDecoration: 'underline' }}>
                Need an account? Sign up
              </button>
            </div>
          </form>
        ) : null}

        {mode === 'signup' && signupStep === 'gate' && inviteRequired ? (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              setError(null)
              void recheckInvite().then((ok) => { if (ok) setSignupStep('email') })
            }}
            style={{ display: 'flex', flexDirection: 'column', flex: 1 }}
          >
            <h1 style={{ margin: 0, fontFamily: 'var(--font-playfair), Georgia, serif', fontSize: compact ? 24 : 28, lineHeight: 1.08 }}>You&apos;re invited</h1>
            <div style={{ display: 'inline-flex', alignSelf: 'flex-start', marginTop: 8, background: '#e8f3ec', color: '#1f5132', border: '1px solid #b8d9c2', borderRadius: 999, padding: '5px 10px', fontSize: 12, fontWeight: 750 }}>Founding Tester Invite — Free for life</div>
            <SignupFeatureCards deals compact={compact} />
            <label htmlFor="invite" style={{ display: 'block', margin: '12px 0 5px', fontSize: 12, fontWeight: 750, color: '#2d4a3e' }}>Invite code</label>
            <input id="invite" value={inviteToken} onChange={(e) => setInviteToken(e.target.value)} style={fieldStyle} placeholder="Required — enter your invite code" required />
            {inviteState === 'idle' ? <p style={{ margin: '6px 0 0', fontSize: 12, color: '#6b6b6b' }}>An invite code is required to sign up right now.</p> : null}
            {inviteState === 'used' ? <p style={{ margin: '6px 0 0', fontSize: 12, color: '#a04545' }}>That invite has already been used.</p> : null}
            {inviteState === 'revoked' ? <p style={{ margin: '6px 0 0', fontSize: 12, color: '#a04545' }}>That invite was revoked.</p> : null}
            {inviteState === 'missing' ? <p style={{ margin: '6px 0 0', fontSize: 12, color: '#a04545' }}>That invite was not found.</p> : null}
            <div style={{ marginTop: 'auto', paddingTop: 16 }}>
              <button type="submit" disabled={inviteState !== 'valid' || loading} style={{ ...ctaStyle, background: inviteState === 'valid' && !loading ? '#2d4a3e' : '#c0bdb1' }}>Continue</button>
              <button type="button" onClick={goLogin} style={{ display: 'block', width: '100%', marginTop: 12, border: 0, background: 'transparent', color: '#2d4a3e', fontSize: 13, fontWeight: 750, textDecoration: 'underline' }}>
                Already have an account? Log in
              </button>
            </div>
          </form>
        ) : null}

        {mode === 'signup' && signupStep === 'gate' && !inviteRequired ? (
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
            <h1 style={{ margin: 0, fontFamily: 'var(--font-playfair), Georgia, serif', fontSize: 28, lineHeight: 1.08 }}>Scan 3 bottles in your medicine cabinet today</h1>
            <div style={{ marginTop: 10, background: '#e5f6ec', border: '1px solid #b7e0c6', borderRadius: 14, padding: '10px 12px' }}>
              <b style={{ display: 'block', color: '#0B6B3C', fontSize: 16 }}>$10 a YEAR</b>
              <span style={{ color: '#1a2e27', fontSize: 13 }}>7-day free trial, then $10 a YEAR</span>
            </div>
            <SignupFeatureCards deals={false} />
            <div style={{ marginTop: 'auto', paddingTop: 16 }}>
              <button type="button" onClick={() => setSignupStep('email')} style={ctaStyle}>Start free trial</button>
              <button type="button" onClick={goLogin} style={{ display: 'block', width: '100%', marginTop: 12, border: 0, background: 'transparent', color: '#2d4a3e', fontSize: 13, fontWeight: 750, textDecoration: 'underline' }}>
                Already have an account? Log in
              </button>
            </div>
          </div>
        ) : null}

        {mode === 'signup' && signupStep === 'email' ? (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              void sendSignupCode()
            }}
            style={{ display: 'flex', flexDirection: 'column', flex: 1 }}
          >
            <h1 style={{ margin: 0, fontFamily: 'var(--font-playfair), Georgia, serif', fontSize: compact ? 24 : 28, lineHeight: 1.08 }}>Your email</h1>
            <p style={{ margin: '6px 0 0', color: '#4d5852', fontSize: 14 }}>We&apos;ll send a 6-digit code. No password.</p>
            <label htmlFor="email" style={{ display: 'block', margin: '12px 0 5px', fontSize: 12, fontWeight: 750, color: '#2d4a3e' }}>Email</label>
            <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} style={fieldStyle} placeholder="you@example.com" autoComplete="email" required />
            <div style={{ marginTop: 'auto', paddingTop: 16 }}>
              <button type="submit" disabled={!isValidEmail || loading} style={{ ...ctaStyle, background: isValidEmail && !loading ? '#2d4a3e' : '#c0bdb1' }}>
                {loading ? 'Sending code...' : 'Email me a code'}
              </button>
            </div>
          </form>
        ) : null}

        {mode === 'signup' && signupStep === 'code' ? (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              void verifySignupCode()
            }}
            style={{ display: 'flex', flexDirection: 'column', flex: 1 }}
          >
            <h1 style={{ margin: 0, fontFamily: 'var(--font-playfair), Georgia, serif', fontSize: 28, lineHeight: 1.08 }}>Enter your code</h1>
            <p style={{ margin: '6px 0 0', color: '#4d5852', fontSize: 14 }}>Sent to {email}</p>
            <p style={{ margin: '8px 0 0', color: '#5c665f', fontSize: 13 }}>Check your inbox. It can take a minute.</p>
            <div style={{ position: 'relative', marginTop: 14 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                {[0, 1, 2, 3, 4, 5].map((index) => (
                  <div key={index} style={{ flex: 1, height: 54, border: `1.5px solid ${otp.length === index ? '#2d4a3e' : '#e4ddd2'}`, borderRadius: 12, background: '#fffdf9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 750 }}>
                    {otp[index] ?? ''}
                  </div>
                ))}
              </div>
              <input
                id="otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                aria-label="6-digit email code"
                style={{ position: 'absolute', inset: 0, opacity: 0, fontSize: 16 }}
                required
              />
            </div>
            <div style={{ marginTop: 'auto', paddingTop: 16 }}>
              <button type="submit" disabled={otp.trim().length !== 6 || loading} style={{ ...ctaStyle, background: otp.trim().length === 6 && !loading ? '#2d4a3e' : '#c0bdb1' }}>
                {loading ? 'Checking code...' : 'Continue'}
              </button>
            </div>
          </form>
        ) : null}

        {mode === 'signup' && signupStep === 'cabinet' ? (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              void saveCabinetStep(false)
            }}
            style={{ display: 'flex', flexDirection: 'column', flex: 1 }}
          >
            <h1 style={{ margin: 0, fontFamily: 'var(--font-playfair), Georgia, serif', fontSize: compact ? 24 : 28, lineHeight: 1.08 }}>What should we call your Cabinet?</h1>
            <p style={{ margin: '6px 0 0', color: '#4d5852', fontSize: 14 }}>Optional. You can change this later.</p>
            <label htmlFor="cabinet-name" style={{ display: 'block', margin: '12px 0 5px', fontSize: 12, fontWeight: 750, color: '#2d4a3e' }}>Name or nickname</label>
            <input id="cabinet-name" value={cabinetName} onChange={(e) => setCabinetName(e.target.value)} style={fieldStyle} placeholder="Brandon" autoComplete="nickname" />
            <p style={{ margin: '10px 0 0', background: '#f4faf6', border: '1px solid #d5e6da', borderRadius: 12, padding: '10px 12px', color: '#1a2e27', fontSize: 14, lineHeight: 1.35 }}>
              This becomes <b style={{ color: '#2d4a3e' }}>{cabinetPreview}</b>. Skip to keep <b style={{ color: '#2d4a3e' }}>My Cabinet</b>.
            </p>
            <div style={{ marginTop: 'auto', paddingTop: 16 }}>
              <button type="button" onClick={() => { void saveCabinetStep(true) }} style={{ display: 'block', width: '100%', marginBottom: 10, border: 0, background: 'transparent', color: '#2d4a3e', fontSize: 14, fontWeight: 750 }}>
                Skip
              </button>
              <button type="submit" disabled={loading || (cabinetName.trim() !== '' && !namedCabinet)} style={{ ...ctaStyle, background: !loading && (cabinetName.trim() === '' || namedCabinet) ? '#2d4a3e' : '#c0bdb1' }}>
                Continue
              </button>
            </div>
          </form>
        ) : null}

        {mode === 'signup' && signupStep === 'birthday' ? (
          <form onSubmit={handleSignUp} style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
            <h1 style={{ margin: 0, fontFamily: 'var(--font-playfair), Georgia, serif', fontSize: 28, lineHeight: 1.08 }}>Your birthday</h1>
            <p style={{ margin: '6px 0 0', color: '#4d5852', fontSize: 14 }}>You need to be 18 or older.</p>
            <label htmlFor="dob" style={{ display: 'block', margin: '12px 0 5px', fontSize: 12, fontWeight: 750, color: '#2d4a3e' }}>Date of birth</label>
            <input id="dob" type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} max={new Date().toISOString().split('T')[0]} style={fieldStyle} required />
            {isMinor ? (
              <p style={{ margin: '8px 0 0', fontSize: 12, color: '#a04545' }}>You must be 18 or older to create an account. Parents can add a child&apos;s Cabinet inside their own account.</p>
            ) : null}
            <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginTop: 12, fontSize: 12.5, lineHeight: 1.35, color: '#2b2a27' }}>
              <input type="checkbox" checked={agreedToTerms} onChange={(e) => setAgreedToTerms(e.target.checked)} style={{ marginTop: 2, width: 18, height: 18, accentColor: '#2d4a3e' }} />
              <span>
                I agree to the{' '}
                <Link href="/terms" target="_blank" rel="noopener noreferrer" style={{ color: '#2d4a3e', fontWeight: 750 }}>Terms &amp; Conditions</Link>
                {' '}and{' '}
                <Link href="/privacy" target="_blank" rel="noopener noreferrer" style={{ color: '#2d4a3e', fontWeight: 750 }}>Privacy Policy</Link>
                .
              </span>
            </label>
            {!agreedToTerms ? (
              <p style={{ margin: '8px 0 0', fontSize: 12, color: '#a04545' }}>Check the box to agree to the Terms &amp; Conditions and Privacy Policy before creating an account.</p>
            ) : null}
            <div style={{ marginTop: 'auto', paddingTop: 16 }}>
              <button type="submit" disabled={!canSubmitSignup} style={{ ...ctaStyle, background: canSubmitSignup ? '#2d4a3e' : '#c0bdb1' }}>
                {loading ? 'Checking code...' : 'Continue'}
              </button>
            </div>
          </form>
        ) : null}
      </div>

      {deviceBlock ? (
        <DeviceLimitModal
          oldestLabel={deviceBlock}
          onCancel={() => {
            setDeviceBlock(null)
            void import('@/lib/account/registerDevice').then(({ signOutThisDevice }) => signOutThisDevice())
          }}
          onContinue={() => {
            if (!pendingToken) return
            void registerThisDevice(pendingToken, true).then((result) => {
              if (!result.blocked) {
                setDeviceBlock(null)
                if (mode === 'login' && (window.location.pathname === '/signup' || window.location.pathname === '/account')) window.location.assign('/')
              }
            })
          }}
        />
      ) : null}
    </main>
  )
}
