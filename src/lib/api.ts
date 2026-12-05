import { NextResponse } from 'next/server';
import { getUserId } from './auth';
export const json = (data: any, status = 200) => NextResponse.json(data, { status });
export async function requireUser() {
  const id = await getUserId();
  if (!id) throw new NextResponse(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { 'content-type': 'application/json' } });
  return id;
}
export function guard(fn: (req: Request, ctx: any) => Promise<Response>) {
  return async (req: Request, ctx: any) => {
    try { return await fn(req, ctx); }
    catch (e: any) {
      if (e instanceof Response) return e;
      console.error(e);
      return json({ error: e?.message || 'Server error' }, 500);
    }
  };
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: string) => UUID.test(s);
