'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import InstallAppBanner from '@/components/account/InstallAppBanner'
import DealZipAccount from '@/components/account/DealZipAccount'
import BrandLoadingScreen from '@/components/BrandLoadingScreen'
import { stripInviteParam } from '@/lib/account/inviteUrl'
import { clearFamilySession, noteFamilyProfileDeleted, refreshFamily, renameFamilyProfile, saveSelfProfileName } from '@/lib/account/familyStore'
import { clearTips, queueGuide } from '@/lib/account/guideStore'
import { openQuickGuide } from '@/components/app/QuickGuide'
import { normalizeProfileName } from '@/lib/account/profileName'
import { deleteProfileCabinet } from '@/lib/account/syncCabinetHistory'
import { clearLocalAccountData } from '@/lib/scan-preview/previewClient'
import { supabase } from '@/lib/supabase'

type Profile = {
  id: string
  email: string
  date_of_birth: string | null
  is_guardian: boolean | null
  terms_agreed_at: string | null
  privacy_agreed_at: string | null
  subscription_tier: 'free' | 'premium' | null
  plan_status?: 'founding_free' | 'trial' | 'active' | 'expired' | null
  selected_tier_at_signup: 'free' | 'premium' | null
  subscription_started_at: string | null
  created_at: string
}

type FamilyProfile = {
  id: string
  user_id: string
  name: string
  date_of_birth: string | null
  weight_lbs: number | null
  relationship: string | null
  notes: string | null
  is_pregnant: boolean | null
  created_at: string
}

interface AccountDashboardProps {
  userId: string
  userEmail: string
  emailVerified: boolean
  notice?: string
}

export default function AccountDashboard({ userId, userEmail, emailVerified, notice }: AccountDashboardProps) {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [familyProfiles, setFamilyProfiles] = useState<FamilyProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [showAddProfile, setShowAddProfile] = useState(false)
  const [showVerifyBanner, setShowVerifyBanner] = useState(!emailVerified)
  const [cancelPrompt, setCancelPrompt] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [inviteNote, setInviteNote] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [nextPassword, setNextPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [passwordSaved, setPasswordSaved] = useState('')
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteText, setDeleteText] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    const loadData = async () => {
      const invite = new URLSearchParams(window.location.search).get('invite')?.trim()
      setLoading(true)

      const [profileRes, familyRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', userId).single(),
        supabase.from('family_profiles').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
      ])

      const current = profileRes.data as Profile | null
      if (current) setProfile(current)
      if (familyRes.data) setFamilyProfiles(familyRes.data)
      const { data: sessionData } = await supabase.auth.getSession()
      const access = sessionData.session?.access_token
      if (access) {
        const gate = await fetch('/api/master', { headers: { Authorization: `Bearer ${access}` } })
        const body = await gate.json() as { master?: boolean }
        setIsAdmin(Boolean(body.master))
        const { data: userRes } = await supabase.auth.getUser()
        const accepted = userRes.user?.user_metadata?.terms_accepted_at
        if (typeof accepted === 'string') {
          await fetch('/api/account/accept-terms', {
            method: 'POST',
            headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ termsAcceptedAt: accepted }),
          })
        }
        if (invite && current?.plan_status === 'founding_free') {
          stripInviteParam()
        } else if (invite) {
          const redeemed = await fetch('/api/invites/redeem', {
            method: 'POST',
            headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: invite, termsAcceptedAt: typeof accepted === 'string' ? accepted : undefined }),
          })
          const result = await redeemed.json().catch(() => ({})) as { status?: string; error?: string }
          if (redeemed.ok) {
            const refreshed = await supabase.from('profiles').select('*').eq('id', userId).single()
            if (refreshed.data) setProfile(refreshed.data as Profile)
            stripInviteParam()
          } else if (result.status === 'revoked') {
            setInviteNote('That invite was revoked.')
          } else if (result.status === 'missing') {
            setInviteNote('That invite was not found.')
          } else if (result.status === 'used' || redeemed.status === 409) {
            setInviteNote(result.status === 'rejected'
              ? 'That invite has already been used or was revoked.'
              : 'That invite has already been used.')
          } else if (result.error) {
            setInviteNote(result.error)
          }
        }
      }

      setLoading(false)
    }

    loadData()
  }, [userId])

  useEffect(() => {
    if (window.location.hash !== '#add-person') return
    setShowAddProfile(true)
    document.getElementById('family')?.scrollIntoView({ block: 'start' })
  }, [])

  const handleLogOut = async () => {
    clearFamilySession(userId)
    await supabase.auth.signOut()
    window.location.href = '/'
  }

  const handleDeleteAccount = async () => {
    if (deleteText.trim().toUpperCase() !== 'DELETE' || deleting) return
    setDeleteError('')
    setDeleting(true)
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (!token) {
      setDeleting(false)
      setDeleteError('Sign in again, then try deleting the account.')
      return
    }
    const response = await fetch('/api/account/delete', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!response.ok) {
      setDeleting(false)
      setDeleteError('Account could not be deleted. Nothing was removed.')
      return
    }
    clearLocalAccountData()
    clearFamilySession(userId)
    await supabase.auth.signOut()
    window.location.href = '/'
  }

  const handleSendVerification = async () => {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: userEmail,
    })
    if (error) {
      alert('Could not send verification email. ' + error.message)
    } else {
      alert('Verification email sent. Check your inbox.')
    }
  }

  const memberSince = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : ''

  if (loading) {
    return (
      <main className="min-h-screen bg-[#faf7f2]">
        <BrandLoadingScreen />
      </main>
    )
  }

  return (
    <main className="bg-[#fafaf7] overflow-x-clip">
      <div className="max-w-4xl mx-auto w-full box-border px-4 sm:px-6 py-8 pb-12">

        {/* Back link */}
        <Link
          href="/"
          className="inline-flex items-center text-sm text-[#2d4a3e] hover:text-[#1f3329] mb-6 transition-colors"
        >
          ← Back to KnowYourRemedy
        </Link>

        {notice ? (
          <p className="mb-6 text-sm font-semibold text-[#1f5132] bg-[#e8f3ec] border border-[#b8d9c2] rounded-md px-4 py-3">
            {notice}
          </p>
        ) : null}

        {/* Welcome header */}
        <div className="mb-8">
          <h1 className="text-3xl sm:text-4xl font-serif text-[#1a1a1a] mb-1 tracking-tight">
            Welcome back
          </h1>
          <p className="text-sm text-[#6b6b6b]">
            {userEmail}
            {memberSince ? ` · Member since ${memberSince}` : ''}
          </p>
          <p className="mt-3 inline-flex text-sm font-semibold text-[#1f5132] bg-[#e8f3ec] border border-[#b8d9c2] rounded-full px-3 py-1">
            {isAdmin ? 'Admin' : profile?.plan_status === 'founding_free' ? 'Founding Member · Free for life' : 'Early member · 7-day free trial'}
          </p>
          {inviteNote ? <p className="mt-2 text-sm text-[#a04545]">{inviteNote}</p> : null}
        </div>

        {/* Email verification banner */}
        {showVerifyBanner && (
          <div className="mb-6 p-4 bg-[#fef7e6] border-l-4 border-[#e67e22] rounded-r-md flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[#5c4a1f] mb-1">
                📧 Verify your email
              </p>
              <p className="text-xs text-[#5c4a1f] leading-relaxed">
                Verify your email so we can help you recover your account if you forget your password.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={handleSendVerification}
                className="text-xs px-3 py-1.5 bg-[#2d4a3e] text-white rounded-md hover:bg-[#1f3329] transition-colors font-medium"
              >
                Send link
              </button>
              <button
                onClick={() => setShowVerifyBanner(false)}
                className="text-xs text-[#8b8b8b] hover:text-[#5c4a1f] transition-colors"
                aria-label="Dismiss"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        <InstallAppBanner />

        {!isAdmin && profile?.plan_status !== 'founding_free' ? (
        <div className="mb-8 p-5 bg-[#f4f1ea] border border-[#d9d4c5] rounded-xl">
          <p className="text-sm text-[#1a1a1a] leading-relaxed">
            Early member rate: $10/year — locked in as long as you stay subscribed.
          </p>
          <p className="text-sm text-[#3a3a3a] leading-relaxed mt-2">
            7-day free trial. Cancel anytime. Billing will use the Apple App Store and Google Play when the native apps launch.
          </p>
          {cancelPrompt ? (
            <div className="mt-4">
              <p className="text-sm text-[#1a1a1a] leading-relaxed">
                Canceling ends your locked-in price. If you come back later, you’ll pay whatever the price is then.
              </p>
              <div className="flex gap-2 mt-3">
                <button
                  type="button"
                  onClick={() => setCancelPrompt(false)}
                  className="text-xs px-4 py-2 bg-[#2d4a3e] text-white rounded-md font-medium"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setCancelPrompt(false)}
                  className="text-xs px-4 py-2 bg-white border border-[#d4d1c5] text-[#3a3a3a] rounded-md font-medium"
                >
                  Dismiss
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setCancelPrompt(true)}
              className="mt-4 text-xs px-4 py-2 bg-white border border-[#d4d1c5] text-[#3a3a3a] rounded-md font-medium"
            >
              Cancel subscription
            </button>
          )}
        </div>
        ) : null}

        <DealZipAccount />

        {/* Family profiles section */}
        <section id="family" className="mb-10 scroll-mt-24">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div className="min-w-0">
              <h2 className="text-xl font-serif text-[#1a1a1a]">
                Family Profiles
              </h2>
              <p className="text-sm text-[#6b6b6b] mt-1">Add yourself or someone you shop for. Use Edit name for a preferred name or initials.</p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddProfile(true)}
              className="shrink-0 px-4 py-2.5 bg-[#2d4a3e] text-white rounded-md hover:bg-[#1f3329] transition-colors font-semibold text-base"
            >
              Add person
            </button>
          </div>

          {familyProfiles.length === 0 ? (
            <SetYourNameCard userId={userId} onSaved={() => {
              supabase
                .from('family_profiles')
                .select('*')
                .eq('user_id', userId)
                .order('created_at', { ascending: true })
                .then(({ data }) => {
                  if (data) setFamilyProfiles(data)
                })
            }} />
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              {familyProfiles.map((fp) => (
                <FamilyProfileCard
                  key={fp.id}
                  userId={userId}
                  profile={fp}
                  onUpdate={() => {
                    supabase
                      .from('family_profiles')
                      .select('*')
                      .eq('user_id', userId)
                      .order('created_at', { ascending: true })
                      .then(({ data }) => {
                        if (data) setFamilyProfiles(data)
                        void refreshFamily(userId)
                      })
                  }}
                />
              ))}
            </div>
          )}

        </section>

        {/* Account settings */}
        <section className="mb-10 pt-8 border-t border-[#e5e3dc]">
          <h2 className="text-xl font-serif text-[#1a1a1a] mb-4">
            Account Settings
          </h2>
          <button
            type="button"
            onClick={() => {
              clearTips(userId)
              openQuickGuide()
            }}
            className="mb-4 px-4 py-2.5 bg-[#eff6ff] border border-[#1D4ED8] text-[#1e3a8a] text-sm font-semibold rounded-md"
          >
            Show tips again
          </button>
          <div className="bg-white border border-[#e5e3dc] rounded-lg divide-y divide-[#e5e3dc]">

            <div className="px-4 py-3 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-[#1a1a1a]">Email</p>
                <p className="text-xs text-[#6b6b6b]">{userEmail}</p>
              </div>
              <span className={`text-[10px] px-2 py-0.5 rounded-md uppercase tracking-wide font-medium ${
                emailVerified
                  ? 'bg-[#e8f3ec] text-[#1f5132] border border-[#b8d9c2]'
                  : 'bg-[#fef7e6] text-[#5c4a1f] border border-[#f0d99a]'
              }`}>
                {emailVerified ? 'Verified' : 'Not verified'}
              </span>
            </div>

            {isAdmin ? (
              <a href="/master" className="block w-full px-4 py-3 text-sm font-semibold text-[#2d4a3e] hover:bg-[#fafaf7]">
                Master Admin
              </a>
            ) : null}
            <a href="/help" className="block w-full px-4 py-3 text-sm text-[#1a1a1a] hover:bg-[#fafaf7]">
              Help
            </a>
            <div>
              <button
                type="button"
                onClick={() => {
                  setShowPassword((open) => !open)
                  setPasswordError('')
                  setPasswordSaved('')
                }}
                className="w-full px-4 py-3 text-left text-sm text-[#1a1a1a] hover:bg-[#fafaf7] transition-colors"
              >
                Change password
              </button>
              {showPassword ? (
                <form
                  className="px-4 pb-4"
                  onSubmit={async (event) => {
                    event.preventDefault()
                    setPasswordError('')
                    setPasswordSaved('')
                    if (nextPassword.length < 8) {
                      setPasswordError('Use at least 8 characters.')
                      return
                    }
                    if (nextPassword !== confirmPassword) {
                      setPasswordError('Those passwords do not match.')
                      return
                    }
                    setPasswordSaving(true)
                    const { error } = await supabase.auth.updateUser({ password: nextPassword })
                    setPasswordSaving(false)
                    if (error) {
                      setPasswordError(error.message)
                      return
                    }
                    setNextPassword('')
                    setConfirmPassword('')
                    setPasswordSaved('Password updated.')
                  }}
                >
                  <label className="block text-xs font-semibold text-[#3a3a3a] mb-1.5" htmlFor="new-password">New password</label>
                  <input
                    id="new-password"
                    type="password"
                    value={nextPassword}
                    onChange={(event) => setNextPassword(event.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    className="w-full px-3 py-2.5 border border-[#d4d1c5] rounded-md text-base mb-3"
                  />
                  <label className="block text-xs font-semibold text-[#3a3a3a] mb-1.5" htmlFor="confirm-password">Confirm password</label>
                  <input
                    id="confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    className="w-full px-3 py-2.5 border border-[#d4d1c5] rounded-md text-base mb-3"
                  />
                  {passwordError ? <p className="text-xs text-[#a04545] mb-3">{passwordError}</p> : null}
                  {passwordSaved ? <p className="text-xs font-semibold text-[#1f5132] mb-3">{passwordSaved}</p> : null}
                  <button
                    type="submit"
                    disabled={passwordSaving || nextPassword.length < 8 || nextPassword !== confirmPassword}
                    className="px-4 py-2.5 bg-[#2d4a3e] text-white text-sm font-semibold rounded-md disabled:bg-[#c0bdb1] disabled:cursor-not-allowed"
                  >
                    {passwordSaving ? 'Saving...' : 'Update password'}
                  </button>
                </form>
              ) : null}
            </div>

          </div>

          <button
            onClick={handleLogOut}
            className="mt-4 w-full sm:w-auto px-5 py-2.5 bg-white border border-[#d4d1c5] text-[#3a3a3a] text-sm font-medium rounded-md hover:bg-[#fafaf7] hover:border-[#2d4a3e] transition-colors"
          >
            Log out
          </button>
        </section>

        <section className="mt-12 pt-8 border-t border-[#e5e3dc]">
          <h2 className="text-xl font-serif text-[#1a1a1a] mb-2">Delete account</h2>
          <p className="text-sm text-[#5c574e] leading-relaxed mb-4 max-w-xl">
            This permanently deletes your account, profile, saved Cabinet, and scan history. It cannot be undone.
          </p>
          {deleteOpen ? (
            <form
              className="max-w-md bg-[#faf7f2] border border-[#e5e3dc] rounded-lg p-4"
              onSubmit={(event) => {
                event.preventDefault()
                void handleDeleteAccount()
              }}
            >
              <label className="block text-xs font-semibold text-[#3a3a3a] mb-1.5" htmlFor="delete-confirm">
                Type DELETE to confirm
              </label>
              <input
                id="delete-confirm"
                value={deleteText}
                onChange={(event) => setDeleteText(event.target.value)}
                autoComplete="off"
                className="w-full px-3 py-2.5 border border-[#d4d1c5] rounded-md text-base mb-3 bg-white"
              />
              {deleteError ? <p className="text-xs text-[#a04545] mb-3">{deleteError}</p> : null}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDeleteOpen(false)
                    setDeleteText('')
                    setDeleteError('')
                  }}
                  className="px-4 py-2.5 bg-white border border-[#d4d1c5] text-sm font-medium rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deleting || deleteText.trim().toUpperCase() !== 'DELETE'}
                  className="px-4 py-2.5 bg-[#8a3b32] text-white text-sm font-semibold rounded-md disabled:bg-[#c0bdb1] disabled:cursor-not-allowed"
                >
                  {deleting ? 'Deleting...' : 'Delete account'}
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="px-4 py-2.5 bg-white border border-[#e7cfc8] text-[#8a3b32] text-sm font-semibold rounded-md hover:bg-[#fdecea] transition-colors"
            >
              Delete account
            </button>
          )}
        </section>

        {/* Add Profile Modal */}
        {showAddProfile && (
          <AddProfileModal
            userId={userId}
            onClose={() => setShowAddProfile(false)}
            onSaved={(profileId) => {
              if (profileId) queueGuide(`profile:${profileId}`)
              setShowAddProfile(false)
              supabase
                .from('family_profiles')
                .select('*')
                .eq('user_id', userId)
                .order('created_at', { ascending: true })
                .then(({ data }) => {
                  if (data) setFamilyProfiles(data)
                  void refreshFamily(userId)
                })
            }}
          />
        )}

      </div>
    </main>
  )
}

// ===========================================================================
// FamilyProfileCard — displays a single family member
// ===========================================================================

function SetYourNameCard({ userId, onSaved }: { userId: string; onSaved: () => void }) {
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  return (
    <form
      className="p-4 bg-white border border-dashed border-[#d9d4c5] rounded-lg"
      onSubmit={(event) => {
        event.preventDefault()
        if (!normalizeProfileName(draft)) {
          setError('Use a name or initials, up to 40 characters.')
          return
        }
        setSaving(true)
        void saveSelfProfileName(userId, draft).then((id) => {
          setSaving(false)
          if (!id) {
            setError('Could not save that name.')
            return
          }
          onSaved()
        })
      }}
    >
      <p className="text-sm text-[#1a1a1a] font-medium">Set your name</p>
      <p className="text-xs text-[#6b6b6b] mt-1 mb-3">This replaces “You” on the header. Your cabinet stays with this profile.</p>
      <input
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Name or initials"
        autoComplete="nickname"
        className="w-full px-3 py-2.5 border border-[#d4d1c5] rounded-md focus:outline-none focus:border-[#2d4a3e]"
        style={{ fontSize: 16 }}
      />
      {error ? <p className="text-xs text-[#8a3b32] mt-2">{error}</p> : null}
      <button
        type="submit"
        disabled={saving}
        className="mt-3 px-4 py-2.5 bg-[#2d4a3e] text-white rounded-md font-semibold disabled:opacity-60"
        style={{ fontSize: 16 }}
      >
        {saving ? 'Saving...' : 'Save name'}
      </button>
    </form>
  )
}

function FamilyProfileCard({ userId, profile, onUpdate }: { userId: string; profile: FamilyProfile; onUpdate: () => void }) {
  const [showMenu, setShowMenu] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(profile.name)
  const [nameError, setNameError] = useState('')
  const [savingName, setSavingName] = useState(false)

  const age = profile.date_of_birth
    ? Math.floor((new Date().getTime() - new Date(profile.date_of_birth).getTime()) / (1000 * 60 * 60 * 24 * 365.25))
    : null

  const handleDelete = async () => {
    if (!confirm(`Delete profile for ${profile.name}? This cannot be undone.`)) return
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (token) await deleteProfileCabinet(token, profile.id)
    await supabase.from('family_profiles').delete().eq('id', profile.id)
    noteFamilyProfileDeleted(profile.id)
    onUpdate()
  }

  return (
    <div className="bg-white border border-[#e5e3dc] rounded-lg p-4 relative">
      <div className="flex items-start justify-between mb-2">
        <div>
          {editing ? (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                if (!normalizeProfileName(draft)) {
                  setNameError('Use a name or initials, up to 40 characters.')
                  return
                }
                setSavingName(true)
                void renameFamilyProfile(userId, profile.id, draft).then((saved) => {
                  setSavingName(false)
                  if (!saved) {
                    setNameError('Could not save that name.')
                    return
                  }
                  setEditing(false)
                  setShowMenu(false)
                  onUpdate()
                })
              }}
            >
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                aria-label={`Name for ${profile.name}`}
                className="w-full px-2 py-1.5 border border-[#d4d1c5] rounded-md"
                style={{ fontSize: 16 }}
              />
              <div className="flex gap-2 mt-2">
                <button type="submit" disabled={savingName} className="text-xs font-semibold text-white bg-[#2d4a3e] rounded px-2 py-1">
                  Save
                </button>
                <button
                  type="button"
                  className="text-xs text-[#6b6b6b]"
                  onClick={() => {
                    setEditing(false)
                    setDraft(profile.name)
                    setNameError('')
                  }}
                >
                  Cancel
                </button>
              </div>
              {nameError ? <p className="text-xs text-[#8a3b32] mt-1">{nameError}</p> : null}
            </form>
          ) : (
            <p className="text-base font-medium text-[#1a1a1a]">{profile.name}</p>
          )}
          {profile.relationship && (
            <p className="text-xs text-[#6b6b6b] capitalize">{profile.relationship}</p>
          )}
        </div>
        <button
          onClick={() => setShowMenu(!showMenu)}
          className="text-[#8b8b8b] hover:text-[#3a3a3a] text-lg leading-none"
          aria-label="Profile options"
        >
          ⋯
        </button>
      </div>

      <div className="text-xs text-[#6b6b6b] space-y-0.5">
        {age !== null && <p>Age: {age}</p>}
        {profile.is_pregnant && (
          <p className="text-[#2d4a3e] font-medium">🤰 Currently pregnant</p>
        )}
      </div>

      {showMenu && (
        <div className="absolute top-10 right-3 bg-white border border-[#e5e3dc] rounded-md shadow-md z-10 min-w-[120px]">
          <button
            onClick={() => {
              setDraft(profile.name)
              setNameError('')
              setEditing(true)
              setShowMenu(false)
            }}
            className="w-full px-3 py-2 text-left text-xs text-[#2d4a3e] hover:bg-[#f3f7f4] transition-colors"
          >
            Edit name
          </button>
          <button
            onClick={handleDelete}
            className="w-full px-3 py-2 text-left text-xs text-[#c0392b] hover:bg-[#fdecea] transition-colors"
          >
            Delete profile
          </button>
        </div>
      )}
    </div>
  )
}

// ===========================================================================
// AddProfileModal — popup form for adding a new family member
// ===========================================================================

function AddProfileModal({
  userId,
  onClose,
  onSaved,
}: {
  userId: string
  onClose: () => void
  onSaved: (profileId: string | null) => void
}) {
  const [name, setName] = useState('')
  const [dob, setDob] = useState('')
  const [weight, setWeight] = useState('')
  const [relationship, setRelationship] = useState('')
  const [isPregnant, setIsPregnant] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSaving(true)

    const { data: inserted, error: insertError } = await supabase
      .from('family_profiles')
      .insert({
        user_id: userId,
        name: name.trim(),
        date_of_birth: dob || null,
        weight_lbs: weight ? parseFloat(weight) : null,
        relationship: relationship || null,
        is_pregnant: isPregnant,
      })
      .select('id')
      .single()

    setSaving(false)

    if (insertError) {
      setError(insertError.message)
    } else {
      onSaved(typeof inserted?.id === 'string' ? inserted.id : null)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-[#e5e3dc]">
          <h3 className="text-lg font-serif text-[#1a1a1a]">Add a profile</h3>
          <p className="text-xs text-[#6b6b6b] mt-1">For yourself or a family member.</p>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-4">

          {error && (
            <div className="p-3 bg-[#fdecea] border border-[#f5c6c1] rounded-md">
              <p className="text-xs text-[#8a2a1f]">{error}</p>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#3a3a3a] mb-1.5 uppercase tracking-wide">
              Name <span className="text-[#c0392b]">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2.5 border border-[#d4d1c5] rounded-md text-base focus:outline-none focus:border-[#2d4a3e]"
              placeholder="e.g. Sarah, Dad, Emma"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#3a3a3a] mb-1.5 uppercase tracking-wide">
              Relationship
            </label>
            <select
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              className="w-full px-3 py-2.5 border border-[#d4d1c5] rounded-md text-base focus:outline-none focus:border-[#2d4a3e] bg-white"
            >
              <option value="">Select...</option>
              <option value="self">Self</option>
              <option value="spouse">Spouse / partner</option>
              <option value="child">Child</option>
              <option value="parent">Parent</option>
              <option value="sibling">Sibling</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#3a3a3a] mb-1.5 uppercase tracking-wide">
              Date of birth
            </label>
            <input
              type="date"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              max={new Date().toISOString().split('T')[0]}
              className="w-full px-3 py-2.5 border border-[#d4d1c5] rounded-md text-base focus:outline-none focus:border-[#2d4a3e]"
            />
            <p className="text-xs text-[#8b8b8b] mt-1">Helps tailor age-appropriate picks.</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#3a3a3a] mb-1.5 uppercase tracking-wide">
              Weight (lbs)
            </label>
            <input
              type="number"
              step="0.1"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className="w-full px-3 py-2.5 border border-[#d4d1c5] rounded-md text-base focus:outline-none focus:border-[#2d4a3e]"
              placeholder="e.g. 35"
            />
            <p className="text-xs text-[#8b8b8b] mt-1">Optional.</p>
          </div>

          <div className="p-3 bg-[#fafaf7] border border-[#e5e3dc] rounded-md">
            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isPregnant}
                onChange={(e) => setIsPregnant(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#2d4a3e]"
              />
              <span className="text-xs text-[#3a3a3a] leading-relaxed">
                Currently pregnant — flag pregnancy-unsafe products for this profile.
              </span>
            </label>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 border border-[#d4d1c5] text-[#3a3a3a] text-sm font-medium rounded-md hover:bg-[#fafaf7] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim() || saving}
              className="flex-1 py-2.5 bg-[#2d4a3e] text-white text-sm font-semibold rounded-md hover:bg-[#1f3329] disabled:bg-[#c0bdb1] disabled:cursor-not-allowed transition-colors"
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>

        </form>
      </div>
    </div>
  )
}