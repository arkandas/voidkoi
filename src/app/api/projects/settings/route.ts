import { NextRequest, NextResponse } from 'next/server';

import { apiError, handle } from '@/lib/api-errors';
import { prisma } from '@/lib/prisma';
import { readJson } from '@/lib/request';
import { requireUser } from '@/lib/session';
import type { ProjectsSettingsDto } from '@/modules/projects/lib/api-types';
import { isCurrency } from '@/modules/projects/lib/money';
import { currencyOf } from '@/modules/projects/lib/projects';

/** The currency parts are priced in: the one picked, or the usual one for the account's language. */
export async function GET() {
  return handle('loadFailed', async () => {
    const settings: ProjectsSettingsDto = { currency: await currencyOf(await requireUser()) };
    return NextResponse.json(settings);
  });
}

/** Picks the currency: `{ currency }`. Prices keep their numbers, only the sign beside them changes. */
export async function PUT(request: NextRequest) {
  return handle('saveFailed', async () => {
    const user = await requireUser();
    const currency = (await readJson(request))?.currency;
    if (!isCurrency(currency)) return apiError('invalidCurrency', 400);
    await prisma.projectSettings.upsert({ where: { user_id: user.id }, create: { user_id: user.id, currency }, update: { currency } });
    const settings: ProjectsSettingsDto = { currency };
    return NextResponse.json(settings);
  });
}
