import { NextRequest, NextResponse } from 'next/server';
import { OnlineError, runAction } from '@/game/online/server';

const COOKIE = 'astra_online_session';
const headers = { 'Cache-Control': 'no-store, private' };
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');
  if (origin && (!host || ![req.nextUrl.origin, `https://${host}`, `http://${host}`].includes(origin))) {
    return NextResponse.json({ error: 'Origem não permitida.' }, { status: 403, headers });
  }
  let action: unknown;
  try {
    if (!req.headers.get('content-type')?.startsWith('application/json')) throw new Error();
    const raw = await req.text();
    if (raw.length > 2048) throw new Error();
    action = JSON.parse(raw);
    if (!action || typeof action !== 'object' || Array.isArray(action)) throw new Error();
  } catch {
    return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400, headers });
  }
  try {
    const result = await runAction(action as Record<string, unknown>, req.cookies.get(COOKIE)?.value);
    const response = NextResponse.json(result.view, { headers });
    if (result.session) response.cookies.set(COOKIE, result.session, {
      httpOnly: true, sameSite: 'strict', secure: req.nextUrl.protocol === 'https:',
      path: '/api/online', maxAge: 60 * 60 * 24 * 400,
    });
    return response;
  } catch (error) {
    const known = error instanceof OnlineError;
    return NextResponse.json({ error: known ? error.message : 'A arena está indisponível. Tente novamente em instantes.' },
      { status: known ? error.status : 503, headers });
  }
}
