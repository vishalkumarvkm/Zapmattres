import { NextResponse } from 'next/server'
import { GoogleGenAI } from '@google/genai'

export const dynamic = 'force-dynamic'

export async function POST() {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return NextResponse.json(
      { error: 'GEMINI_API_KEY is not configured on the server.' },
      { status: 500 }
    )
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: 'v1alpha' },
    })

    const now = Date.now()
    const token = await ai.authTokens.create({
      config: {
        uses: 1,
        expireTime: new Date(now + 30 * 60 * 1000).toISOString(),
        newSessionExpireTime: new Date(now + 5 * 60 * 1000).toISOString(),
      },
    })

    return NextResponse.json({ token: token.name })
  } catch (err: any) {
    console.error('[api/voice/token] Failed to create ephemeral token:', err)
    return NextResponse.json(
      { error: err?.message || 'Failed to create voice session token.' },
      { status: 500 }
    )
  }
}
