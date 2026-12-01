'use client'

import { useCallback, useRef } from 'react'

/**
 * Screen Wake Lock hook to prevent the display from sleeping during active
 * voice sessions. Falls back silently on unsupported browsers.
 */
export function useWakeLock() {
  const wakeLockRef = useRef<WakeLockSentinel | null>(null)

  const requestWakeLock = useCallback(async () => {
    if (typeof window === 'undefined' || !('wakeLock' in navigator)) return
    if (wakeLockRef.current) return
    try {
      wakeLockRef.current = await navigator.wakeLock.request('screen')
      wakeLockRef.current.addEventListener('release', () => {
        wakeLockRef.current = null
      })
    } catch {
      // Ignore permission/battery-saver rejections
    }
  }, [])

  const releaseWakeLock = useCallback(async () => {
    if (!wakeLockRef.current) return
    try {
      await wakeLockRef.current.release()
    } catch {
      // Ignore already-released errors
    } finally {
      wakeLockRef.current = null
    }
  }, [])

  return { requestWakeLock, releaseWakeLock }
}
