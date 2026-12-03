'use client'

import { useSyncExternalStore } from 'react'

const DISMISS_KEY = 'kyr_install_banner_dismissed_v1'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type Platform = 'ios' | 'android' | 'other'

type BannerSnap = {
  hidden: boolean
  platform: Platform
  canInstall: boolean
}

const HIDDEN: BannerSnap = { hidden: true, platform: 'other', canInstall: false }

let deferredPrompt: BeforeInstallPromptEvent | null = null
const listeners = new Set<() => void>()
let listening = false

function emit() {
  listeners.forEach((listener) => listener())
}

function platformOf(): Platform {
  const ua = window.navigator.userAgent
  const iPad = window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1
  if (/iPad|iPhone|iPod/.test(ua) || iPad) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  return 'other'
}

function installedOrDismissed(): boolean {
  const nav = window.navigator as Navigator & { standalone?: boolean }
  if (window.matchMedia('(display-mode: standalone)').matches || Boolean(nav.standalone)) return true
  try {
    return window.localStorage.getItem(DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

let cached: BannerSnap = HIDDEN

function snapshot(): BannerSnap {
  const next: BannerSnap = typeof window === 'undefined' || installedOrDismissed()
    ? HIDDEN
    : { hidden: false, platform: platformOf(), canInstall: deferredPrompt !== null }
  if (
    cached.hidden === next.hidden
    && cached.platform === next.platform
    && cached.canInstall === next.canInstall
  ) return cached
  cached = next
  return cached
}

function ensureListeners() {
  if (listening || typeof window === 'undefined') return
  listening = true
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredPrompt = event as BeforeInstallPromptEvent
    emit()
  })
  window.addEventListener('appinstalled', () => {
    try {
      window.localStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // Private mode can refuse storage. Hide the banner for this page view anyway.
    }
    deferredPrompt = null
    emit()
  })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  ensureListeners()
  return () => listeners.delete(listener)
}

function dismissBanner() {
  try {
      window.localStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // Private mode can refuse storage. Hide the banner for this page view anyway.
    }
  emit()
}

async function installApp() {
  const prompt = deferredPrompt
  if (!prompt) return
  deferredPrompt = null
  emit()
  await prompt.prompt()
  const choice = await prompt.userChoice
  if (choice.outcome === 'accepted') dismissBanner()
}

export default function InstallAppBanner() {
  const snap = useSyncExternalStore(subscribe, snapshot, () => HIDDEN)
  if (snap.hidden) return null
  if (!snap.canInstall && snap.platform === 'other') return null

  return (
    <div className="mb-6 p-4 bg-[#f4f1ea] border border-[#d9d4c5] rounded-xl flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-[#1a1a1a]">Add to Home Screen</p>
        {snap.canInstall ? (
          <button
            type="button"
            onClick={() => { void installApp() }}
            className="mt-3 text-xs px-4 py-2 bg-[#2d4a3e] text-white rounded-md font-semibold hover:bg-[#1f3329] transition-colors"
          >
            Install app
          </button>
        ) : (
          <p className="text-sm text-[#3a3a3a] leading-relaxed mt-1">
            {snap.platform === 'ios'
              ? 'Tap Share in Safari, then Add to Home Screen.'
              : 'In Chrome, tap ⋮ in the top right, then Install app or Add to Home screen.'}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={dismissBanner}
        className="text-sm text-[#8b8b8b] hover:text-[#3a3a3a] leading-none px-1"
        aria-label="Dismiss"
      >
        ✕
      </button>
    </div>
  )
}
