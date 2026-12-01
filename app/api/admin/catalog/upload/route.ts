import { NextRequest, NextResponse } from 'next/server'
import { upsertCatalogFromRows } from '@/lib/catalog-store'
import type { CsvRow } from '@/lib/types'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const rows: CsvRow[] = body.rows

    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json({ error: 'No rows found in file.' }, { status: 400 })
    }

    const result = await upsertCatalogFromRows(rows)
    return NextResponse.json({ result })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Failed to process upload.' }, { status: 500 })
  }
}
