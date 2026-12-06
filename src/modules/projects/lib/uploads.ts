import { UploadManager } from '@/lib/upload/engine';
import type { FileDto } from '@/modules/projects/lib/api-types';

const managers = new Map<number, UploadManager<FileDto>>();

/**
 * The uploads of one project, through the suite's upload engine. Each project
 * has its own, kept for as long as the app stays open: files carry on going up
 * while the page moves between the project's sections, and their progress is
 * still there on the way back from another project.
 */
export function uploadsOf(projectId: number): UploadManager<FileDto> {
  let manager = managers.get(projectId);
  if (!manager) {
    manager = new UploadManager<FileDto>(`/api/projects/${projectId}`);
    managers.set(projectId, manager);
  }
  return manager;
}
