'use client';

import { Download, Loader2, Music, Pause, Play, RotateCcw, RotateCw, Volume1, Volume2, VolumeX } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui';
import { download } from '@/lib/api';
import { playsDirectly } from '@/lib/file-types';

import { formatTime, PlayerButton, SeekBar, storeVolume, storedVolume, useMediaInfo } from './controls';

const STEP = 10;

/** Where a sound comes from, for the player. Each app gives its own addresses. */
export interface SoundSource {
  /** What it is called until the server has read a title from it. */
  name: string;
  /** Its stored type, which tells whether the browser plays it as it is. */
  mime: string | null;
  /** The file as it is, played from its address. */
  content: string;
  /** The file as a download. */
  download: string;
  /** What the server knows about it: its length and its tags. */
  media: string;
  /** The file converted by the server as it plays, from `start` seconds. */
  stream(start: number): string;
}

/**
 * One sound on the dark stage: its title, where it is and its controls. It
 * starts as it opens. What the browser can't play itself plays through the
 * server, converted as it goes: a seek there starts the stream again at that
 * point. `onPlay` tells the app it started, so it can stop whatever else it
 * has playing.
 */
export function SoundPlayer({ source, onPlay }: { source: SoundSource; onPlay?(): void }) {
  const t = useTranslations('player');
  const info = useMediaInfo(source.media);
  const audio = useRef<HTMLAudioElement>(null);
  const playButton = useRef<HTMLButtonElement>(null);
  /** Whether to play once the sound (re)starts. */
  const resume = useRef<{ play: boolean } | null>({ play: true });

  const [streaming, setStreaming] = useState(!playsDirectly(source.mime));
  const [offset, setOffset] = useState(0);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState<number | null>(null);
  const [buffered, setBuffered] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(true);
  const [failed, setFailed] = useState(false);
  const [volume, setVolume] = useState(storedVolume);
  const [muted, setMuted] = useState(false);

  const src = streaming ? source.stream(offset) : source.content;
  const duration = streaming ? (info?.duration ?? null) : (length ?? info?.duration ?? null);

  // The keyboard is the player's: space plays and pauses. After the page around it has placed its own focus.
  useEffect(() => {
    const focus = setTimeout(() => playButton.current?.focus({ preventScroll: true }), 0);
    return () => clearTimeout(focus);
  }, []);

  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    element.volume = volume;
    element.muted = muted;
  }, [volume, muted, src]);

  /** A new stream from `seconds`, playing on if it was. */
  const restream = useCallback((seconds: number, play: boolean) => {
    resume.current = { play };
    setTime(seconds);
    setBuffered(seconds);
    setOffset(seconds);
    setWaiting(true);
  }, []);

  const toggle = useCallback(() => {
    const element = audio.current;
    if (!element) return;
    if (element.ended && streaming && offset > 0) restream(0, true);
    else if (element.paused || element.ended) void element.play().catch(() => {});
    else element.pause();
  }, [streaming, offset, restream]);

  const seek = useCallback(
    (seconds: number) => {
      const element = audio.current;
      if (!element) return;
      const target = Math.round(Math.max(0, duration ? Math.min(seconds, duration - 0.5) : seconds) * 10) / 10;
      if (!streaming) element.currentTime = target;
      else if (target === offset) element.currentTime = 0;
      else restream(target, !element.paused);
    },
    [duration, streaming, offset, restream],
  );

  const title = info?.title || source.name.replace(/\.[^.]+$/, '');
  const details = [info?.artist, info?.album].filter(Boolean).join(' · ');
  const VolumeIcon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  // The server can't read it either when it says so: nothing will play.
  const silent = failed || (streaming && info?.playable === false);

  return (
    <div data-player className="flex w-full max-w-md flex-col items-center text-stage-ink">
      <span className="flex aspect-square w-full max-w-[min(18rem,40dvh)] shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white/10 text-stage-ink-muted shadow-2xl">
        <Music size={56} aria-hidden="true" />
      </span>
      <div className="mt-6 w-full text-center">
        <p className="truncate text-lg font-semibold">{title}</p>
        <p className="mt-0.5 h-5 truncate text-sm text-stage-ink-muted">{details}</p>
      </div>
      {silent ? (
        <>
          <p className="mt-6 text-sm font-medium text-stage-ink-muted">{t('cantPlay')}</p>
          <Button onClick={() => download(source.download)} icon={<Download size={16} />} className="mt-4">
            {t('download')}
          </Button>
        </>
      ) : (
        <>
          <audio
            key={src}
            ref={audio}
            src={src}
            preload="metadata"
            onLoadedMetadata={event => {
              const element = event.currentTarget;
              if (!streaming && Number.isFinite(element.duration)) setLength(element.duration);
              if (resume.current?.play) void element.play().catch(() => setWaiting(false));
              else setWaiting(false);
              resume.current = null;
            }}
            onTimeUpdate={event => setTime(offset + event.currentTarget.currentTime)}
            onProgress={event => {
              const ranges = event.currentTarget.buffered;
              if (ranges.length > 0) setBuffered(offset + ranges.end(ranges.length - 1));
            }}
            onPlay={() => {
              onPlay?.();
              setPlaying(true);
            }}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
            onWaiting={() => setWaiting(true)}
            onPlaying={() => setWaiting(false)}
            onCanPlay={() => setWaiting(false)}
            onError={() => {
              if (!streaming && info?.playable !== false) {
                // The browser couldn't play the file after all: through the server, from where it was.
                resume.current = { play: true };
                setOffset(Math.floor(time));
                setStreaming(true);
                setWaiting(true);
              } else {
                setFailed(true);
              }
            }}
          />
          <div className="mt-5 w-full">
            <SeekBar time={time} duration={duration} buffered={buffered} onSeek={seek} label={t('seek')} />
            <div className="mt-1 flex justify-between text-xs tabular-nums text-stage-ink-muted">
              <span>{formatTime(time)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <PlayerButton label={t('back', { seconds: STEP })} onClick={() => seek(time - STEP)}>
              <RotateCcw size={19} />
            </PlayerButton>
            <PlayerButton ref={playButton} large label={playing ? t('pause') : t('play')} onClick={toggle} className="bg-white text-stage hover:bg-white/90">
              {waiting ? (
                <Loader2 size={24} className="animate-spin" />
              ) : playing ? (
                <Pause size={24} fill="currentColor" />
              ) : (
                <Play size={24} fill="currentColor" className="translate-x-0.5" />
              )}
            </PlayerButton>
            <PlayerButton label={t('forward', { seconds: STEP })} onClick={() => seek(time + STEP)}>
              <RotateCw size={19} />
            </PlayerButton>
          </div>
          <div className="mt-4 flex w-48 items-center gap-2 text-stage-ink-muted">
            <PlayerButton label={muted ? t('unmute') : t('mute')} onClick={() => setMuted(value => !value)} className="size-8">
              <VolumeIcon size={17} />
            </PlayerButton>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              aria-label={t('volume')}
              onChange={event => {
                const value = Number(event.target.value);
                setVolume(value);
                setMuted(value === 0);
                storeVolume(value);
              }}
              className="w-full cursor-pointer accent-white"
            />
          </div>
        </>
      )}
    </div>
  );
}
