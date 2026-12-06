import { prisma } from '@/lib/prisma';
import { removeStored } from '@/modules/projects/lib/files';
import type { AppServer } from '@/modules/types';

export const server: AppServer = {
  /** The files of the account's projects. The projects themselves go with its rows. */
  async collectAccountFiles(userId) {
    const files = await prisma.projectFile.findMany({ where: { project: { user_id: userId } }, select: { storage_key: true } });
    return () => removeStored(files.map(file => file.storage_key));
  },
};
