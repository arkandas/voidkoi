import { NextResponse } from 'next/server';

import { handle } from '@/lib/api-errors';
import { requireUser } from '@/lib/session';
import { navOf } from '@/modules/projects/lib/projects';

/** What the sidebar shows on every page: the pinned projects and how many parts are still to buy. With the account's currency. */
export async function GET() {
  return handle('loadFailed', async () => NextResponse.json(await navOf(await requireUser())));
}
