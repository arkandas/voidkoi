import { spawn } from 'node:child_process'
import { MEDIA_DEMUXERS } from '@/lib/media-input'

/**
 * The command-line tools the suite runs on people's files: whether one is on
 * the server, running one with a time limit, and a frame from a video.
 */

/** Frames and pages are taken this big at most: twice a thumbnail, for sharp screens. */
export const FRAME_EDGE = 960

const TIMEOUT_MS = 30_000
/** A picture a tool prints is read up to this size. */
export const MAX_IMAGE_BYTES = 32 * 1024 * 1024

const tools = new Map<string, Promise<boolean>>()

/** Whether a command-line tool can be run. Asked once each: they don't come or go while the server runs. */
export function has(command: string, versionFlag: string): Promise<boolean> {
  let found = tools.get(command)
  if (!found) {
    found = new Promise(resolve => {
      const child = spawn(command, [versionFlag], { stdio: 'ignore' })
      child.on('error', () => resolve(false))
      child.on('close', code => resolve(code === 0))
    })
    tools.set(command, found)
  }
  return found
}

/** Run a tool with a time limit. What it printed when it succeeded, else null. */
export function run(command: string, args: string[]): Promise<Buffer | null> {
  return new Promise(resolve => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'ignore'] })
    const chunks: Buffer[] = []
    let size = 0
    const timer = setTimeout(() => child.kill('SIGKILL'), TIMEOUT_MS)
    child.stdout.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_IMAGE_BYTES) child.kill('SIGKILL')
      else chunks.push(chunk)
    })
    child.on('error', () => {
      clearTimeout(timer)
      resolve(null)
    })
    child.on('close', code => {
      clearTimeout(timer)
      resolve(code === 0 && size <= MAX_IMAGE_BYTES ? Buffer.concat(chunks) : null)
    })
  })
}

async function frameAt(path: string, seconds: string): Promise<Buffer | null> {
  const frame = await run('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-nostdin',
    '-protocol_whitelist', 'file',
    '-format_whitelist', MEDIA_DEMUXERS,
    '-ss', seconds, '-i', path,
    '-frames:v', '1', '-an', '-sn', '-dn',
    '-vf', `scale=${FRAME_EDGE}:${FRAME_EDGE}:force_original_aspect_ratio=decrease`,
    '-f', 'image2pipe', '-c:v', 'png', 'pipe:1',
  ])
  return frame && frame.length > 0 ? frame : null
}

/** A frame a second into a video, or its first one when it is shorter, as PNG. Null without ffmpeg. */
export async function videoFrame(path: string): Promise<Buffer | null> {
  if (!(await has('ffmpeg', '-version'))) return null
  return (await frameAt(path, '1')) ?? (await frameAt(path, '0'))
}
