'use client'

import React from 'react'

interface TalkToLiraButtonProps {
  className?: string
  children?: React.ReactNode
}

export default function TalkToLiraButton({ className, children }: TalkToLiraButtonProps) {
  const handleClick = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('open-lira'))
    }
  }

  return (
    <button type="button" onClick={handleClick} className={className}>
      {children || 'Talk to Lira'}
    </button>
  )
}
