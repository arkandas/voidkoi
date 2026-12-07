import { isDrawing as isSvg, previewKind, typeFor } from '@/lib/file-types';

/** The groups a project's files are shown in, in order. */
export const FILE_GROUPS = ['photos', 'videos', 'design', 'firmware', 'documents'] as const;
export type FileGroup = (typeof FILE_GROUPS)[number];

/** Boards, schematics, drawings and models, by the programs that make them. */
const DESIGN = new Set([
  'kicad_pro', 'kicad_sch', 'kicad_pcb', 'kicad_mod', 'kicad_sym', 'kicad_prl', 'kicad_dru', 'sch', 'brd', 'lbr', 'pcbdoc', 'schdoc', 'fzz',
  'gbr', 'gtl', 'gbl', 'gts', 'gbs', 'gto', 'gbo', 'gko', 'gm1', 'drl', 'xln',
  'step', 'stp', 'stl', '3mf', 'obj', 'iges', 'igs', 'f3d', 'f3z', 'fcstd', 'scad', 'sldprt', 'sldasm', 'blend', 'skp',
  'dxf', 'dwg', 'svg', 'ai', 'psd', 'xcf', 'fig', 'sketch', 'afdesign',
]);

/** What goes onto a chip or a board. */
const FIRMWARE = new Set(['uf2', 'hex', 'bin', 'elf', 'dfu', 'fw', 'srec', 's19', 'mcs', 'bit', 'jed']);

/** Everything after the last dot, lower case. Unlike a file's shown extension, it may be long or have an underscore. */
function ending(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot <= 0 ? '' : name.slice(dot + 1).toLowerCase();
}

/** The group a file belongs in, from its name and type. */
export function fileGroup(name: string, mime: string | null): FileGroup {
  const extension = ending(name);
  if (DESIGN.has(extension)) return 'design';
  if (FIRMWARE.has(extension)) return 'firmware';
  const type = typeFor(name, mime);
  if (type.startsWith('image/')) return 'photos';
  if (type.startsWith('video/')) return 'videos';
  return 'documents';
}

/** Whether the page can show it as a picture. */
export function isPicture(file: { mime: string | null; thumbnail: boolean }): boolean {
  return file.thumbnail && (file.mime ?? '').startsWith('image/');
}

/** Whether the page plays it as a video. */
export function isVideo(file: { mime: string | null; name: string }): boolean {
  return previewKind(file.mime, file.name) === 'video';
}

/** Whether the page plays it as a sound. */
export function isAudio(file: { mime: string | null; name: string }): boolean {
  return previewKind(file.mime, file.name) === 'audio';
}

/** Whether it opens in the page's viewer: a picture to look at, or a video or a sound to play. */
export function isViewable(file: { mime: string | null; name: string; thumbnail: boolean }): boolean {
  return isPicture(file) || isVideo(file) || isAudio(file);
}

/** Whether the page has a small picture to show for it: a picture, or a video with a frame. */
export function hasMiniature(file: { mime: string | null; name: string; thumbnail: boolean }): boolean {
  return file.thumbnail && (isPicture(file) || isVideo(file));
}

/** Whether it is a drawing that scales to any size, an SVG. The page shows one whole and on white, where a photo fills its box. */
export function isDrawing(file: { mime: string | null }): boolean {
  return isSvg(file.mime);
}
