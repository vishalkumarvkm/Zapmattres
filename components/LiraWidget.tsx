'use client'

import { useEffect, useState } from 'react'
import VoiceAssistantPanel from './VoiceAssistantPanel'

export default function LiraWidget() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const openHandler = () => setOpen(true)
    window.addEventListener('open-lira', openHandler)
    return () => window.removeEventListener('open-lira', openHandler)
  }, [])

  return (
    <>
      {/* Floating entry point — present on every page */}
      <button
        onClick={() => setOpen(true)}
        className="group fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-full bg-primary px-5 py-3.5 text-white shadow-fab transition-transform hover:scale-105 active:scale-95 sm:bottom-6 sm:right-6"
        aria-label="Talk to Lira, your AI mattress advisor"
      >
        <span className="relative flex h-6 w-6 items-center justify-center">
          <span className="absolute inline-flex h-full w-full rounded-full bg-white/40 animate-pulseRing" />
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z" />
            <path d="M19 10v2a7 7 0 01-14 0v-2M12 19v4M8 23h8" />
          </svg>
        </span>
        <span className="hidden text-sm font-semibold sm:inline">Talk to Lira</span>
      </button>

      <VoiceAssistantPanel isOpen={open} onClose={() => setOpen(false)} />
    </>
  )
}
