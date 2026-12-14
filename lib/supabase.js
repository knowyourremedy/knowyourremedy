import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

function authStorage() {
  const memory = new Map()
  const fallback = {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => { memory.set(key, value) },
    removeItem: (key) => { memory.delete(key) },
  }
  if (typeof window === 'undefined') return undefined
  try {
    const probe = '__kyr_storage__'
    window.localStorage.setItem(probe, '1')
    window.localStorage.removeItem(probe)
    return window.localStorage
  } catch {
    return fallback
  }
}

const storage = authStorage()
const REQUEST_TIMEOUT_MS = 12000

function requestUrl(input) {
  if (typeof input === 'string') return input
  if (input instanceof URL) return input.href
  return input.url
}

function requestMethod(input, init) {
  const method = init?.method || (typeof Request !== 'undefined' && input instanceof Request ? input.method : 'GET')
  return String(method || 'GET').toUpperCase()
}

function isStorageUpload(input, init) {
  const method = requestMethod(input, init)
  if (method !== 'POST' && method !== 'PUT' && method !== 'PATCH') return false
  return requestUrl(input).includes('/storage/v1/object')
}

function fetchWithTimeout(input, init) {
  if (typeof fetch !== 'function') return fetch(input, init)
  if (isStorageUpload(input, init)) return fetch(input, init)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  const caller = init?.signal
  if (caller) {
    if (caller.aborted) controller.abort()
    else caller.addEventListener('abort', () => controller.abort(), { once: true })
  }
  return fetch(input, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer))
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: { fetch: fetchWithTimeout },
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    ...(storage ? { storage } : {}),
  },
})