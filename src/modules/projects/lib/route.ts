import type { User } from '@/generated/prisma/client';
import { apiError, handle } from '@/lib/api-errors';
import type { ApiErrorCode } from '@/lib/error-codes';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { parseId } from '@/lib/validate';
import { liveProject } from '@/modules/projects/lib/projects';

export interface ProjectRouteContext {
  params: Promise<{ id: string; itemId?: string }>;
}

interface Found {
  user: User;
  projectId: number;
  /** The id after the project's in the address, for a route about one of its things. 0 when the route has none. */
  itemId: number;
}

/**
 * Runs a route that is about one of the account's projects: signed in, the
 * project its own and not in the trash, and any id after it a real one.
 * Anything else answers 404 before `work` runs.
 */
export function inProject(context: ProjectRouteContext, fallback: ApiErrorCode, work: (found: Found) => Promise<Response>): Promise<Response> {
  return handle(fallback, async () => {
    const user = await requireUser();
    const params = await context.params;
    const projectId = parseId(params.id);
    const itemId = params.itemId === undefined ? 0 : parseId(params.itemId);
    if (!projectId || itemId === null) return apiError('notFound', 404);
    const project = await prisma.project.findFirst({ where: liveProject(user.id, projectId), select: { id: true } });
    if (!project) return apiError('notFound', 404);
    return work({ user, projectId, itemId });
  });
}
