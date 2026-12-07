/** What a player knows about a video or audio file before playing it, as the server tells it. */
export interface MediaInfoDto {
  /** False when the server can't read it, like without ffmpeg. */
  playable: boolean
  /** The browser plays the file as it is; otherwise it plays through the server. */
  direct?: boolean
  duration?: number | null
  video?: { width: number; height: number } | null
  /** The type of the server's stream, codecs included. */
  stream?: string
  title?: string | null
  artist?: string | null
  album?: string | null
}
