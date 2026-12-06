import { NextRequest, NextResponse } from 'next/server';

import { apiError, handle } from '@/lib/api-errors';
import { readJson } from '@/lib/request';
import { requireAdmin } from '@/lib/session';
import type { ProjectsAdminSettingsDto } from '@/modules/projects/lib/api-types';
import { maxUploadBytes, saveMaxUploadBytes } from '@/modules/projects/lib/limits';
import { INVALID, parseLimit } from '@/modules/projects/lib/validate';

/** What an administrator sets for every account's projects. */
export async function GET() {
  return handle('loadFailed', async () => {
    await requireAdmin();
    const settings: ProjectsAdminSettingsDto = { maxUploadBytes: await maxUploadBytes() };
    return NextResponse.json(settings);
  });
}

/** The biggest file a project takes: `{ maxUploadBytes }` in bytes, or null for any size. */
export async function PUT(request: NextRequest) {
  return handle('saveFailed', async () => {
    await requireAdmin();
    const limit = parseLimit((await readJson(request))?.maxUploadBytes ?? null);
    if (limit === INVALID) return apiError('invalidInput', 400);
    await saveMaxUploadBytes(limit);
    const settings: ProjectsAdminSettingsDto = { maxUploadBytes: limit };
    return NextResponse.json(settings);
  });
}
