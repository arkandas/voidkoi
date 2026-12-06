'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { Spinner, useToast } from '@/components/ui';
import { UploadPanel } from '@/components/upload/upload-panel';
import { ApiError, type ApiErrorCode } from '@/lib/error-codes';
import type { UploadManager } from '@/lib/upload/engine';
import { useApiError } from '@/lib/use-api-error';
import { LoadFailed } from '@/modules/projects/components/load-failed';
import { useProjects } from '@/modules/projects/components/projects-context';
import { api } from '@/modules/projects/lib/api';
import type { FileDto, ProjectDetail } from '@/modules/projects/lib/api-types';
import { PLACE_HREFS } from '@/modules/projects/lib/routes';
import { uploadsOf } from '@/modules/projects/lib/uploads';

interface ProjectContextValue {
  project: ProjectDetail;
  setProject(project: ProjectDetail): void;
  /**
   * Makes a change: the project is shown as the server answers, and a failure
   * is said in a toast. Resolves to whether it worked.
   */
  change(work: () => Promise<ProjectDetail>, failed?: ApiErrorCode): Promise<boolean>;
  /** Uploads files to the project, one after another. Resolves to the ones that arrived: for a log entry, a release or the article, which go on with them. */
  upload(files: File[]): Promise<FileDto[]>;
  /** How many of those files are on their way. */
  uploading: number;
  /** The uploads of the Files section: files and whole folders, a few at a time, with their progress in the panel. */
  uploads: UploadManager<FileDto>;
  /** The header's button asks for the cursor in the log's field, wherever it was pressed. */
  askToWrite(): void;
  /** Whether that was asked since the last time this was called: the log's field takes the cursor once. */
  takeWrite(): boolean;
}

const ProjectContext = createContext<ProjectContextValue | null>(null);

export function useProject(): ProjectContextValue {
  const context = useContext(ProjectContext);
  if (!context) throw new Error('useProject must be used inside a project page');
  return context;
}

/** A wish that is granted once: the header asks, and the log's field takes it when it next shows. */
function writeFlag(): Pick<ProjectContextValue, 'askToWrite' | 'takeWrite'> {
  let asked = false;
  return {
    askToWrite: () => {
      asked = true;
    },
    takeWrite: () => {
      const was = asked;
      asked = false;
      return was;
    },
  };
}

/** One project, loaded once for every part of its page, and the ways to change it. */
export function ProjectProvider({ id, children }: { id: number; children: ReactNode }) {
  const tErrors = useTranslations('errors');
  const router = useRouter();
  const toast = useToast();
  const apiError = useApiError();
  const { refresh, maxUploadBytes } = useProjects();
  const uploads = useMemo(() => uploadsOf(id), [id]);
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [uploading, setUploading] = useState(0);
  const [{ askToWrite, takeWrite }] = useState(writeFlag);

  useEffect(() => {
    let current = true;
    api.detail(id).then(
      loaded => {
        if (!current) return;
        setProject(loaded);
        setFailed(null);
      },
      error => {
        if (!current) return;
        if (error instanceof ApiError && error.status === 404) {
          // Deleted elsewhere, or never this account's: back to the ones it has.
          toast.show(tErrors('notFound'), 'error');
          router.replace(PLACE_HREFS.projects);
          return;
        }
        setFailed(apiError(error, 'loadFailed'));
      },
    );
    return () => {
      current = false;
    };
  }, [id, attempt, toast, tErrors, router, apiError]);

  // A project's files go up whole, each in one request, however big.
  useEffect(() => uploads.setLimits({ maxUploadBytes, directMax: Number.MAX_SAFE_INTEGER }), [uploads, maxUploadBytes]);

  // What arrives through the engine shows once a burst settles: the project is read again.
  useEffect(() => {
    let current = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const reload = (): void => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        api.detail(id).then(
          loaded => {
            if (current) setProject(loaded);
          },
          () => {},
        );
      }, 400);
    };
    const offFiles = uploads.onUploaded(reload);
    const offFolders = uploads.onFolders(reload);
    return () => {
      current = false;
      clearTimeout(timer);
      offFiles();
      offFolders();
    };
  }, [uploads, id]);

  const change = useCallback(
    async (work: () => Promise<ProjectDetail>, fallback: ApiErrorCode = 'saveFailed'): Promise<boolean> => {
      try {
        setProject(await work());
        // The sidebar counts parts to buy and lists what is pinned: either may have changed.
        refresh();
        return true;
      } catch (error) {
        toast.show(apiError(error, fallback), 'error');
        return false;
      }
    },
    [refresh, toast, apiError],
  );

  const upload = useCallback(
    async (files: File[]): Promise<FileDto[]> => {
      const arrived: FileDto[] = [];
      setUploading(count => count + files.length);
      for (const file of files) {
        try {
          const result = await api.upload(id, file);
          arrived.push(result.file);
          setProject(result.project);
        } catch (error) {
          toast.show(`${file.name}: ${apiError(error, 'uploadFailed')}`, 'error');
        } finally {
          setUploading(count => count - 1);
        }
      }
      return arrived;
    },
    [id, toast, apiError],
  );

  const value = useMemo(
    () => (project ? { project, setProject, change, upload, uploading, uploads, askToWrite, takeWrite } : null),
    [project, change, upload, uploading, uploads, askToWrite, takeWrite],
  );

  if (!value) {
    return failed ? (
      <LoadFailed message={failed} onRetry={() => setAttempt(count => count + 1)} className="flex-1" />
    ) : (
      <div className="flex flex-1 items-center justify-center">
        <Spinner />
      </div>
    );
  }
  return (
    <ProjectContext.Provider value={value}>
      {children}
      <UploadPanel manager={uploads} maxUploadBytes={maxUploadBytes} />
    </ProjectContext.Provider>
  );
}
