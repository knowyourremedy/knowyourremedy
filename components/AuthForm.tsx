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
import DeviceLimitModal from '@/components/account/DeviceLimitModal'

type Mode = AuthMode

export default function AuthForm({ showBackLink = true, initialMode }: { showBackLink?: boolean; initialMode?: Mode } = {}) {
  const [mode, setMode] = useState<Mode>(initialMode ?? 'login')
  const [email, setEmail] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [otp, setOtp] = useState('')
  const [deviceBlock, setDeviceBlock] = useState<string | null>(null)
  const [pendingToken, setPendingToken] = useState('')
  const [agreedToTerms, setAgreedToTerms] = useState(false)
  const [inviteToken, setInviteToken] = useState('')
  const [checkedInvite, setCheckedInvite] = useState('')
  const [inviteResult, setInviteResult] = useState<'valid' | 'used' | 'revoked' | 'missing'>('missing')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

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
    inviteState === 'valid' &&
    !loading &&
    (!otpSent || otp.trim().length === 6)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const invite = params.get('invite')?.trim() ?? ''
    if (invite) setInviteToken(invite)
    setMode(resolveAuthMode({
      initialMode,
      invite,
      pathname: window.location.pathname,
      signup: params.get('signup') === '1',
    }))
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

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMessage(null)
    setLoading(true)

    try {
      const token = inviteToken.trim()
      if (!token) {
        setError('An invite code is required to sign up right now.')
        return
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
        return
      }
      if (isMinor) {
        setError('You must be 18 or older to create an account. Parents can add a child\'s Cabinet inside their own account.')
        return
      }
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
      const termsAcceptedAt = new Date().toISOString()
      if (!otpSent) {
        const { error: otpError } = await supabase.auth.signInWithOtp({
          email,
          options: {
            shouldCreateUser: true,
            data: { terms_accepted_at: termsAcceptedAt, invite_token: inviteToken.trim() || null },
          },
        })
        if (otpError) throw otpError
        setOtpSent(true)
        setSuccessMessage('Enter the 6-digit code from your email.')
        return
      }
      const { data, error: signUpError } = await supabase.auth.verifyOtp({
        email,
        token: otp.trim(),
        type: 'email',
      })

      if (signUpError) throw signUpError

      if (data.user) {
        queueGuide(`user:${data.user.id}`)
        const now = new Date().toISOString()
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
          .eq('id', data.user.id)

        if (profileError) {
          console.error('Profile update error:', profileError)
        }
        const access = data.session?.access_token
        if (access) {
          await fetch('/api/account/accept-terms', {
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
          const token = inviteToken.trim()
          if (token) {
            const redeemed = await fetch('/api/invites/redeem', {
              method: 'POST',
              headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({ token, termsAcceptedAt }),
            })
            if (redeemed.ok) {
              stripInviteParam()
              notifyDealsAccessChanged()
            }
          }
        }
      }

      const access = data.session?.access_token
      if (access) {
        const devices = await registerThisDevice(access)
        if (devices.signedOut) {
          await supabase.auth.signOut({ scope: 'local' })
          setError('That sign-in was already signed out. Request a new code.')
          return
        }
        if (devices.blocked) {
          setPendingToken(access)
          setDeviceBlock(devices.oldestLabel)
          return
        }
      }
      setSuccessMessage('Account created.')
      setEmail('')
      setDateOfBirth('')
      setOtp('')
      setOtpSent(false)
      setAgreedToTerms(false)
      if (window.location.pathname === '/signup') window.location.assign('/')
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
      if (window.location.pathname === '/signup') window.location.assign('/')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'That code did not work. Try again.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#fafaf7]">
      <div className="max-w-md mx-auto px-6 py-12 sm:py-20">

        {showBackLink ? (
          <Link
            href="/"
            className="inline-flex items-center text-sm text-[#2d4a3e] hover:text-[#1f3329] mb-10 transition-colors"
          >
            ← Back to KnowYourRemedy
          </Link>
        ) : null}

        {/* Card */}
        <div className="bg-white rounded-xl border border-[#e5e3dc] shadow-sm overflow-hidden">

          {/* Tab toggle */}
          <div className="flex border-b border-[#e5e3dc]">
            <button
              type="button"
              onClick={() => { setMode('signup'); setError(null); setSuccessMessage(null) }}
              className={`flex-1 py-4 text-sm font-medium transition-colors ${
                mode === 'signup'
                  ? 'bg-[#2d4a3e] text-white'
                  : 'bg-white text-[#6b6b6b] hover:text-[#2d4a3e]'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => { setMode('login'); setError(null); setSuccessMessage(null) }}
              className={`flex-1 py-4 text-sm font-medium transition-colors ${
                mode === 'login'
                  ? 'bg-[#2d4a3e] text-white'
                  : 'bg-white text-[#6b6b6b] hover:text-[#2d4a3e]'
              }`}
            >
              Log In
            </button>
          </div>

          <div className="p-8">

            {/* Header */}
            <div className="mb-6">
              <h1 className="text-2xl font-serif text-[#1a1a1a] mb-2">
                {mode === 'signup' ? 'Create your account' : 'Welcome back'}
              </h1>
              {mode === 'login' ? (
                <p className="text-sm text-[#6b6b6b]">
                  Log in to your KnowYourRemedy account.
                </p>
              ) : null}
            </div>

            {mode === 'signup' && (
              <p className="text-sm text-[#1a1a1a] mb-6 px-4 py-3 bg-[#f4f1ea] border border-[#d9d4c5] rounded-md leading-relaxed">KnowYourRemedy is currently invite-only for founding testers. Use your invite link or enter your invite code below to create an account.</p>
            )}

            {/* Error message */}
            {error && (
              <div className="mb-4 p-3 bg-[#fdecea] border border-[#f5c6c1] rounded-md">
                <p className="text-sm text-[#8a2a1f]">{error}</p>
              </div>
            )}

            {/* Success message */}
            {successMessage && (
              <div className="mb-4 p-3 bg-[#e8f3ec] border border-[#b8d9c2] rounded-md">
                <p className="text-sm text-[#1f5132]">{successMessage}</p>
              </div>
            )}

            {/* Form */}
            <form onSubmit={mode === 'signup' ? handleSignUp : handleLogIn} className="space-y-4">

              {/* Email */}
              <div>
                <label htmlFor="email" className="block text-xs font-semibold text-[#3a3a3a] mb-1.5 uppercase tracking-wide">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2.5 border border-[#d4d1c5] rounded-md text-base focus:outline-none focus:border-[#2d4a3e] focus:ring-1 focus:ring-[#2d4a3e] transition-colors"
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                />
              </div>

              {otpSent ? (
                <div>
                  <label htmlFor="otp" className="block text-xs font-semibold text-[#3a3a3a] mb-1.5 uppercase tracking-wide">
                    6-digit email code
                  </label>
                  <input
                    id="otp"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full px-3 py-2.5 border border-[#d4d1c5] rounded-md text-base focus:outline-none focus:border-[#2d4a3e] focus:ring-1 focus:ring-[#2d4a3e] transition-colors"
                    placeholder="123456"
                    required
                  />
                </div>
              ) : null}

              {/* Signup-only fields */}
              {mode === 'signup' && (
                <>
                  {/* Date of Birth */}
                  <div>
                    <label htmlFor="dob" className="block text-xs font-semibold text-[#3a3a3a] mb-1.5 uppercase tracking-wide">
                      Date of Birth
                    </label>
                    <input
                      id="dob"
                      type="date"
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                      max={new Date().toISOString().split('T')[0]}
                      className="w-full px-3 py-2.5 border border-[#d4d1c5] rounded-md text-base focus:outline-none focus:border-[#2d4a3e] focus:ring-1 focus:ring-[#2d4a3e] transition-colors"
                      required
                    />
                  </div>

                  {isMinor ? (
                    <p className="text-xs text-[#a04545]">You must be 18 or older to create an account. Parents can add a child&apos;s Cabinet inside their own account.</p>
                  ) : null}

                  <div>
                    <label htmlFor="invite" className="block text-xs font-semibold text-[#3a3a3a] mb-1.5 uppercase tracking-wide">
                      Founding invite code
                    </label>
                    <input
                      id="invite"
                      value={inviteToken}
                      onChange={(e) => setInviteToken(e.target.value)}
                      className="w-full px-3 py-2.5 border border-[#d4d1c5] rounded-md text-base focus:outline-none focus:border-[#2d4a3e] focus:ring-1 focus:ring-[#2d4a3e] transition-colors"
                      placeholder="Required — enter your invite code"
                      required
                    />
                    {inviteState === 'idle' ? (
                      <p className="text-xs text-[#6b6b6b] mt-1">An invite code is required to sign up right now.</p>
                    ) : null}
                    {inviteState === 'valid' ? (
                      <p className="mt-2 text-sm font-semibold text-[#1f5132] bg-[#e8f3ec] border border-[#b8d9c2] rounded-md px-3 py-2">Founding Tester Invite — Free for life</p>
                    ) : null}
                    {inviteState === 'used' ? <p className="text-xs text-[#a04545] mt-1">That invite has already been used.</p> : null}
                    {inviteState === 'revoked' ? <p className="text-xs text-[#a04545] mt-1">That invite was revoked.</p> : null}
                    {inviteState === 'missing' ? <p className="text-xs text-[#a04545] mt-1">That invite was not found.</p> : null}
                  </div>

                  <div className="pt-2">
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={agreedToTerms}
                        onChange={(e) => setAgreedToTerms(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[#2d4a3e]"
                      />
                      <span className="text-xs text-[#3a3a3a] leading-relaxed">
                        I agree to the{' '}
                        <Link href="/terms" target="_blank" rel="noopener noreferrer" className="text-[#2d4a3e] underline hover:text-[#1f3329]">
                          Terms & Conditions
                        </Link>
                        {' '}and{' '}
                        <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="text-[#2d4a3e] underline hover:text-[#1f3329]">
                          Privacy Policy
                        </Link>
                        .
                      </span>
                    </label>
                    {!agreedToTerms ? (
                      <p className="text-xs text-[#a04545] mt-2">Check the box to agree to the Terms & Conditions and Privacy Policy before creating an account.</p>
                    ) : null}
                  </div>
                </>
              )}

              {/* Submit button */}
              <button
                type="submit"
                disabled={mode === 'signup' ? !canSubmitSignup : !canSubmitLogin}
                className="w-full py-3 bg-[#2d4a3e] text-white text-sm font-semibold rounded-md hover:bg-[#1f3329] disabled:bg-[#c0bdb1] disabled:cursor-not-allowed transition-colors"
              >
                {loading
                  ? (otpSent ? 'Checking code...' : 'Sending code...')
                  : (otpSent ? 'Verify code' : (mode === 'signup' ? 'Email me a code' : 'Email me a code'))}
              </button>
            </form>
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
                      if (window.location.pathname === '/signup') window.location.assign('/')
                    }
                  })
                }}
              />
            ) : null}
          </div>
        </div>

        {/* Helper text below card */}
        <p className="text-xs text-[#8b8b8b] text-center mt-6">
          By using KnowYourRemedy you agree that the information on this site is for reference only and is not a substitute for professional medical advice.
        </p>

      </div>
    </main>
  )
}