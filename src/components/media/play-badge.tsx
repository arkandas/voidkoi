import { Play } from 'lucide-react';

import { cn } from '@/lib/cn';

/** Over a video's thumbnail, so it doesn't pass for a photo. Its parent must be positioned. */
export function PlayBadge({ large = false }: { large?: boolean }) {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <span className={cn('flex items-center justify-center rounded-full bg-black/55 text-white', large ? 'size-11' : 'size-5')}>
        <Play size={large ? 20 : 10} fill="currentColor" className="translate-x-px" />
      </span>
    </span>
  );
}
