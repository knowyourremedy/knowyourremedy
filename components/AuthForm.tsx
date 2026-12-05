'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { resolveAuthMode, type AuthMode } from '@/lib/account/authMode'
import { stripInviteParam } from '@/lib/account/inviteUrl'
import { queueGuide } from '@/lib/account/guideStore'
import { supabase } from '@/lib/supabase'

type Mode = AuthMode

export default function AuthForm({ showBackLink = true, initialMode }: { showBackLink?: boolean; initialMode?: Mode } = {}) {
  const [mode, setMode] = useState<Mode>(initialMode ?? 'login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [isGuardian, setIsGuardian] = useState(false)
  const [agreedToTerms, setAgreedToTerms] = useState(false)
  const [inviteToken, setInviteToken] = useState('')
  const [checkedInvite, setCheckedInvite] = useState('')
  const [inviteResult, setInviteResult] = useState<'valid' | 'used' | 'revoked' | 'missing'>('missing')
  const [loading, setLoading] = useState(false)
  const [resetSending, setResetSending] = useState(false)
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
  const isValidPassword = password.length >= 8

  const canSubmitLogin = isValidEmail && password.length > 0 && !loading
  const inviteTokenTrimmed = inviteToken.trim()
  const inviteState: 'idle' | 'valid' | 'used' | 'revoked' | 'missing' | 'checking' =
    !inviteTokenTrimmed ? 'idle' : checkedInvite === inviteTokenTrimmed ? inviteResult : 'checking'
  const canSubmitSignup =
    isValidEmail &&
    isValidPassword &&
    dateOfBirth !== '' &&
    (isMinor ? isGuardian : true) &&
    agreedToTerms &&
    inviteState === 'valid' &&
    !loading

  useEffect(() => {
    const invite = new URLSearchParams(window.location.search).get('invite')?.trim() ?? ''
    if (invite) setInviteToken(invite)
    setMode(resolveAuthMode({
      initialMode,
      invite,
      pathname: window.location.pathname,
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
      const termsAcceptedAt = new Date().toISOString()
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { terms_accepted_at: termsAcceptedAt, invite_token: inviteToken.trim() || null } },
      })

      if (signUpError) throw signUpError

      if (data.user) {
        queueGuide(`user:${data.user.id}`)
        const now = new Date().toISOString()

        // Build the update payload and log it so we can see what's being sent
        const updatePayload = {
          date_of_birth: dateOfBirth,
          is_guardian: isMinor ? false : isGuardian,
          terms_agreed_at: now,
          terms_version: 1,
          privacy_agreed_at: now,
          privacy_version: 1,
          subscription_tier: null,
          selected_tier_at_signup: null,
        }
        console.log('🟢 Signup payload:', updatePayload)
        console.log('🟢 User ID:', data.user.id)
        console.log('🟢 dateOfBirth value at write time:', dateOfBirth)

       // Use upsert to handle race condition with the auto-create trigger.
        // If the trigger has already created the profile row, this updates it.
        // If the trigger hasn't fired yet, this creates the row.
        const upsertPayload = {
            id: data.user.id,
            email: data.user.email,
            ...updatePayload,
          }
  
          const { data: updateData, error: profileError } = await supabase
            .from('profiles')
            .upsert(upsertPayload, { onConflict: 'id' })
            .select()

        console.log('🟢 Update returned data:', updateData)
        console.log('🟢 Update returned error:', profileError)

        if (profileError) {
          console.error('❌ Profile update error:', profileError)
        }
        const access = data.session?.access_token
        if (access) {
          await fetch('/api/account/accept-terms', {
            method: 'POST',
            headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ termsAcceptedAt }),
          })
          const token = inviteToken.trim()
          if (token) {
            const redeemed = await fetch('/api/invites/redeem', {
              method: 'POST',
              headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({ token, termsAcceptedAt }),
            })
            if (redeemed.ok) stripInviteParam()
          }
        }
      }

      setSuccessMessage('Account created. Check your email for a confirmation link to finish signing in.')
      setEmail('')
      setPassword('')
      setDateOfBirth('')
      setIsGuardian(false)
      setAgreedToTerms(false)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  const handleForgotPassword = async () => {
    setError(null)
    setSuccessMessage(null)
    const trimmed = email.trim()
    if (!trimmed) {
      setError('Enter your email above first, then click Forgot password.')
      return
    }
    setResetSending(true)
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(trimmed, {
        redirectTo: `${window.location.origin}/account?reset=1`,
      })
      if (resetError) setError(resetError.message)
      else setSuccessMessage('Password reset email sent. Check your inbox.')
    } finally {
      setResetSending(false)
    }
  }

  const handleLogIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (signInError) throw signInError
      if (!data.session) {
        setError('Sign-in did not start a session. Try again.')
        return
      }
      if (window.location.pathname === '/signup') window.location.assign('/')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid email or password.'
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

              {/* Password */}
              <div>
                <label htmlFor="password" className="block text-xs font-semibold text-[#3a3a3a] mb-1.5 uppercase tracking-wide">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2.5 border border-[#d4d1c5] rounded-md text-base focus:outline-none focus:border-[#2d4a3e] focus:ring-1 focus:ring-[#2d4a3e] transition-colors"
                  placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  required
                />
                {mode === 'signup' && password.length > 0 && password.length < 8 && (
                  <p className="text-xs text-[#a04545] mt-1">Password must be at least 8 characters.</p>
                )}
              </div>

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

                  {/* Guardian checkbox — only appears if user is under 18 */}
                  {isMinor && (
                    <div className="p-3 bg-[#fef7e6] border border-[#f0d99a] rounded-md">
                      <label className="flex items-start gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isGuardian}
                          onChange={(e) => setIsGuardian(e.target.checked)}
                          className="mt-0.5 w-4 h-4 accent-[#2d4a3e]"
                        />
                        <span className="text-xs text-[#5c4a1f] leading-relaxed">
                          I confirm that my parent or legal guardian is present and has agreed to these Terms on my behalf.
                        </span>
                      </label>
                    </div>
                  )}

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
                  ? (mode === 'signup' ? 'Creating account...' : 'Logging in...')
                  : (mode === 'signup' ? 'Create Account' : 'Log In')}
              </button>

              {/* Forgot password — only on login */}
              {mode === 'login' && (
                <div className="text-center pt-2">
                  <button
                    type="button"
                    onClick={() => { void handleForgotPassword() }}
                    disabled={resetSending}
                    className="text-xs text-[#2d4a3e] underline hover:text-[#1f3329] disabled:text-[#9a9a9a] disabled:no-underline disabled:cursor-not-allowed"
                  >
                    {resetSending ? 'Sending reset email...' : 'Forgot your password?'}
                  </button>
                </div>
              )}
            </form>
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