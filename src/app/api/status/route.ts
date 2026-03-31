import { NextResponse } from 'next/server';
import { getStatus } from '@/lib/storage';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const status = getStatus();
    return NextResponse.json(status);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[status] Error:', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
