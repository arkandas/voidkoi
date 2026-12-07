'use client';

import { VideoPlayer as Player } from '@/components/media/video-player';
import type { ViewerSource } from '@/modules/files/components/viewer';
import type { ItemDto } from '@/modules/files/lib/api-types';

import { useAudioPlayer } from './audio-player';

/**
 * A video of Files in the suite's player, from wherever its viewer reads:
 * someone's own files or a link. One thing plays at a time, so the song in the
 * mini player stops when the video starts.
 */
export function VideoPlayer({ item, source, compact = false }: { item: ItemDto; source: ViewerSource; compact?: boolean }) {
  const music = useAudioPlayer();
  return (
    <Player
      source={{
        mime: item.mime,
        content: source.content(item),
        download: source.content(item, true),
        media: source.media(item),
        stream: start => source.stream(item, start),
        poster: item.hasThumbnail ? source.thumbnail(item) : undefined,
      }}
      compact={compact}
      onPlay={() => music?.pause()}
    />
  );
}
