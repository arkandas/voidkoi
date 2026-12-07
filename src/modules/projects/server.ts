import { prisma } from '@/lib/prisma';
import { catchUpPictures, removeStored } from '@/modules/projects/lib/files';
import type { AppServer } from '@/modules/types';

let started = false;

export const server: AppServer = {
  /** The files of the account's projects. The projects themselves go with its rows. */
  async collectAccountFiles(userId) {
    const files = await prisma.projectFile.findMany({ where: { project: { user_id: userId } }, select: { storage_key: true } });
    return () => removeStored(files.map(file => file.storage_key));
  },
  /** At startup: the small pictures that are missing. */
  startJobs() {
    if (started) return;
    started = true;
    void catchUpPictures()
      .then(made => {
        if (made > 0) console.log(`Projects: made ${made} missing picture(s)`);
      })
      .catch(error => console.error('Projects: catching up on pictures failed:', error));
  },
};
