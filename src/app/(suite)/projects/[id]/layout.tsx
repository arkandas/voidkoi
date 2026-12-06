import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';

import { currentUser } from '@/lib/session';
import { parseId } from '@/lib/validate';
import { ProjectFrame } from '@/modules/projects/components/project/project-frame';
import { projectName } from '@/modules/projects/lib/projects';

type Props = { params: Promise<{ id: string }>; children: ReactNode };

/** The project's name, for the account it belongs to. */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const id = parseId((await params).id);
  const user = id ? await currentUser() : null;
  const name = user && id ? await projectName(user.id, id) : null;
  return name ? { title: name } : {};
}

/** A project's page: its header and tabs stay while its sections change under them. */
export default async function ProjectLayout({ params, children }: Props) {
  const id = parseId((await params).id);
  if (!id) notFound();
  return (
    <ProjectFrame key={id} id={id}>
      {children}
    </ProjectFrame>
  );
}
