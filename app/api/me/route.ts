import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ nick: await currentUser() });
}
