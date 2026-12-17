import { useSyncExternalStore } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export type Platform = 'ios' | 'android' | 'desktop'

interface InstallState {
  canPrompt: boolean
  installed: boolean
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

export function getPlatform(): Platform {
  const ua = navigator.userAgent
  const isIpadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
  if (/iphone|ipad|ipod/i.test(ua) || isIpadOs) return 'ios'
  if (/android/i.test(ua)) return 'android'
  return 'desktop'
}

// El navegador dispara "beforeinstallprompt" una sola vez y muy temprano,
// por eso se captura aquí, a nivel de módulo, y no dentro de un componente.
let deferred: BeforeInstallPromptEvent | null = null
let installed = isStandalone()
let snapshot: InstallState = { canPrompt: false, installed }
const listeners = new Set<() => void>()

function emit(): void {
  snapshot = { canPrompt: deferred !== null, installed }
  listeners.forEach((l) => l())
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as BeforeInstallPromptEvent
    emit()
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    installed = true
    emit()
  })
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot(): InstallState {
  return snapshot
}

async function promptInstall(): Promise<boolean> {
  if (!deferred) return false
  await deferred.prompt()
  const { outcome } = await deferred.userChoice
  deferred = null
  emit()
  return outcome === 'accepted'
}

export function useInstall() {
  const state = useSyncExternalStore(subscribe, getSnapshot)
  return { ...state, platform: getPlatform(), install: promptInstall }
}
