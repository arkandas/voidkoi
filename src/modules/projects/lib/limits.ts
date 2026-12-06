import { prisma } from '@/lib/prisma';

/** What an administrator sets for every account's projects. */

/** The biggest file a project takes until an administrator says otherwise: 1 GB. */
export const DEFAULT_MAX_UPLOAD_BYTES = 1024 ** 3;

/** The biggest file a project takes, in bytes. Null: any size. */
export async function maxUploadBytes(): Promise<number | null> {
  const settings = await prisma.projectAdminSettings.findUnique({ where: { id: 1 } });
  if (!settings) return DEFAULT_MAX_UPLOAD_BYTES;
  return settings.max_upload_bytes === null ? null : Number(settings.max_upload_bytes);
}

export async function saveMaxUploadBytes(bytes: number | null): Promise<void> {
  const data = { max_upload_bytes: bytes === null ? null : BigInt(bytes) };
  await prisma.projectAdminSettings.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
}
