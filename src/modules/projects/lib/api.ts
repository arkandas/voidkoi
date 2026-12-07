import { download, request } from '@/lib/api';
import { ApiError, readApiError } from '@/lib/error-codes';
import type {
  ActivityItem,
  ArticleDto,
  Day,
  FileDto,
  Kind,
  OrderItem,
  PartStatus,
  ProjectDetail,
  ProjectsAdminSettingsDto,
  ProjectsNav,
  ProjectsSettingsDto,
  ProjectSummary,
  Stage,
  WrittenKind,
} from '@/modules/projects/lib/api-types';
import type { Place } from '@/modules/projects/lib/projects';

export { download };

export interface ProjectInput {
  name?: string;
  summary?: string;
  about?: string;
  kinds?: Kind[];
  target?: Day | null;
  budget?: number | null;
  tags?: string[];
  pinned?: boolean;
  archived?: boolean;
  coverId?: number | null;
  /** The columns the parts list shows, in order. Empty goes back to the ones with something in them. */
  partColumns?: string[];
}

export interface NewProject extends ProjectInput {
  name: string;
  kinds: Kind[];
  stage?: Stage;
  /** The sender's today, which the stages are dated with. */
  day: Day;
}

export interface MilestoneInput {
  title?: string;
  stage?: Stage;
  due?: Day | null;
  done?: boolean;
  day?: Day;
}

export interface EntryInput {
  kind?: WrittenKind;
  text?: string;
  day?: Day;
  solved?: boolean;
  fileIds?: number[];
}

export interface PartInput {
  name?: string;
  reference?: string;
  footprint?: string;
  quantity?: number;
  unitPrice?: number;
  supplier?: string;
  partNumber?: string;
  manufacturer?: string;
  mpn?: string;
  url?: string | null;
  notes?: string;
  status?: PartStatus;
}

export interface ReleaseInput {
  name?: string;
  kind?: Kind;
  releasedOn?: Day | null;
  plannedOn?: Day | null;
  notes?: string;
  fileIds?: number[];
}

export interface LinkInput {
  label?: string;
  url?: string;
}

/** Sends a file as the body of the request, so it never sits in memory on either side. */
async function upload(projectId: number, file: File): Promise<{ file: FileDto; project: ProjectDetail }> {
  let response: Response;
  try {
    response = await fetch(`/api/projects/${projectId}/files`, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name), 'X-File-Type': file.type },
      body: file,
    });
  } catch {
    throw new ApiError('uploadFailed', 0);
  }
  if (!response.ok) throw await readApiError(response, 'uploadFailed');
  return response.json() as Promise<{ file: FileDto; project: ProjectDetail }>;
}

const project = (id: number, rest = '') => `/projects/${id}${rest}`;

/** Projects' calls to its routes under /api/projects. A change to a project answers with the project as it is now. */
export const api = {
  nav: () => request<ProjectsNav>('GET', '/projects/nav', undefined, 'loadFailed'),
  list: (place: Place = 'active') => request<ProjectSummary[]>('GET', `/projects?place=${place}`, undefined, 'loadFailed'),
  create: (input: NewProject) => request<ProjectDetail>('POST', '/projects', input, 'saveFailed'),
  detail: (id: number) => request<ProjectDetail>('GET', project(id), undefined, 'loadFailed'),
  update: (id: number, input: ProjectInput) => request<ProjectDetail>('PATCH', project(id), input, 'saveFailed'),
  /** Into the trash. */
  trash: (id: number) => request<unknown>('DELETE', project(id), undefined, 'deleteFailed'),
  setStage: (id: number, stage: Stage, day: Day) => request<ProjectDetail>('PUT', project(id, '/stage'), { stage, day }, 'saveFailed'),
  setHold: (id: number, hold: boolean, day: Day, reason = '') => request<ProjectDetail>('PUT', project(id, '/hold'), { hold, reason, day }, 'saveFailed'),

  addMilestone: (id: number, input: MilestoneInput) => request<ProjectDetail>('POST', project(id, '/milestones'), input, 'saveFailed'),
  updateMilestone: (id: number, itemId: number, input: MilestoneInput) =>
    request<ProjectDetail>('PATCH', project(id, `/milestones/${itemId}`), input, 'saveFailed'),
  deleteMilestone: (id: number, itemId: number) => request<ProjectDetail>('DELETE', project(id, `/milestones/${itemId}`), undefined, 'deleteFailed'),

  addEntry: (id: number, input: EntryInput) => request<ProjectDetail>('POST', project(id, '/entries'), input, 'saveFailed'),
  updateEntry: (id: number, itemId: number, input: EntryInput) => request<ProjectDetail>('PATCH', project(id, `/entries/${itemId}`), input, 'saveFailed'),
  deleteEntry: (id: number, itemId: number) => request<ProjectDetail>('DELETE', project(id, `/entries/${itemId}`), undefined, 'deleteFailed'),

  addPart: (id: number, input: PartInput) => request<ProjectDetail>('POST', project(id, '/parts'), input, 'saveFailed'),
  importParts: (id: number, parts: PartInput[]) => request<ProjectDetail>('POST', project(id, '/parts/import'), { parts }, 'saveFailed'),
  updatePart: (id: number, itemId: number, input: PartInput) => request<ProjectDetail>('PATCH', project(id, `/parts/${itemId}`), input, 'saveFailed'),
  deletePart: (id: number, itemId: number) => request<ProjectDetail>('DELETE', project(id, `/parts/${itemId}`), undefined, 'deleteFailed'),
  /** The same change to many parts: any field but the name. */
  updateParts: (id: number, ids: number[], changes: Omit<PartInput, 'name'>) => request<ProjectDetail>('PATCH', project(id, '/parts'), { ids, changes }, 'saveFailed'),
  deleteParts: (id: number, ids: number[]) => request<ProjectDetail>('DELETE', project(id, '/parts'), { ids }, 'deleteFailed'),

  upload,
  renameFile: (id: number, itemId: number, name: string) => request<ProjectDetail>('PATCH', project(id, `/files/${itemId}`), { name }, 'saveFailed'),
  /** Puts a file in a folder, or at the top of the project's files with null. */
  moveFile: (id: number, itemId: number, folderId: number | null) => request<ProjectDetail>('PATCH', project(id, `/files/${itemId}`), { folderId }, 'saveFailed'),
  deleteFile: (id: number, itemId: number) => request<ProjectDetail>('DELETE', project(id, `/files/${itemId}`), undefined, 'deleteFailed'),

  addFolder: (id: number, name: string, parentId: number | null) => request<ProjectDetail>('POST', project(id, '/folders'), { name, parentId }, 'saveFailed'),
  updateFolder: (id: number, itemId: number, changes: { name?: string; parentId?: number | null }) =>
    request<ProjectDetail>('PATCH', project(id, `/folders/${itemId}`), changes, 'saveFailed'),
  deleteFolder: (id: number, itemId: number) => request<ProjectDetail>('DELETE', project(id, `/folders/${itemId}`), undefined, 'deleteFailed'),

  addRelease: (id: number, input: ReleaseInput) => request<ProjectDetail>('POST', project(id, '/releases'), input, 'saveFailed'),
  updateRelease: (id: number, itemId: number, input: ReleaseInput) =>
    request<ProjectDetail>('PATCH', project(id, `/releases/${itemId}`), input, 'saveFailed'),
  deleteRelease: (id: number, itemId: number) => request<ProjectDetail>('DELETE', project(id, `/releases/${itemId}`), undefined, 'deleteFailed'),

  addLink: (id: number, input: LinkInput) => request<ProjectDetail>('POST', project(id, '/links'), input, 'saveFailed'),
  updateLink: (id: number, itemId: number, input: LinkInput) => request<ProjectDetail>('PATCH', project(id, `/links/${itemId}`), input, 'saveFailed'),
  deleteLink: (id: number, itemId: number) => request<ProjectDetail>('DELETE', project(id, `/links/${itemId}`), undefined, 'deleteFailed'),

  article: (id: number) => request<ArticleDto>('GET', project(id, '/article'), undefined, 'loadFailed'),
  saveArticle: (id: number, article: { title: string; content: string }) => request<ArticleDto>('PUT', project(id, '/article'), article, 'saveFailed'),

  activity: () => request<ActivityItem[]>('GET', '/projects/activity', undefined, 'loadFailed'),
  toOrder: () => request<OrderItem[]>('GET', '/projects/parts', undefined, 'loadFailed'),

  settings: () => request<ProjectsSettingsDto>('GET', '/projects/settings', undefined, 'loadFailed'),
  saveSettings: (settings: ProjectsSettingsDto) => request<ProjectsSettingsDto>('PUT', '/projects/settings', settings, 'saveFailed'),
  adminSettings: () => request<ProjectsAdminSettingsDto>('GET', '/projects/admin/settings', undefined, 'loadFailed'),
  saveAdminSettings: (settings: ProjectsAdminSettingsDto) => request<ProjectsAdminSettingsDto>('PUT', '/projects/admin/settings', settings, 'saveFailed'),

  restore: (id: number) => request<unknown>('POST', `/projects/trash/${id}/restore`, undefined, 'restoreFailed'),
  deleteForever: (id: number) => request<unknown>('DELETE', `/projects/trash/${id}`, undefined, 'deleteFailed'),
  emptyTrash: () => request<{ deleted: number }>('DELETE', '/projects/trash', undefined, 'deleteFailed'),
};

export const urls = {
  /** A file as the page shows it, and as an article's Markdown names it. */
  file: (id: number) => `/api/projects/files/${id}`,
  fileDownload: (id: number) => `/api/projects/files/${id}?download`,
  thumb: (id: number) => `/api/projects/files/${id}/thumb`,
  /** The copy the page shows of a photo no browser shows as it is. */
  preview: (id: number) => `/api/projects/files/${id}/preview`,
  /** What the player needs to know about a video or a sound. */
  media: (id: number) => `/api/projects/files/${id}/media`,
  /** A video or a sound converted by the server as it plays, from `start` seconds. */
  stream: (id: number, start: number) => `/api/projects/files/${id}/stream${start > 0 ? `?t=${start}` : ''}`,
  articleExport: (projectId: number) => `/api/projects/${projectId}/article/export`,
  allFiles: (projectId: number) => `/api/projects/${projectId}/download`,
  /** A folder as one zip, with the folders inside it. */
  folder: (projectId: number, folderId: number) => `/api/projects/${projectId}/folders/${folderId}/download`,
};
