import { existsSync } from 'node:fs'
import { join } from 'node:path'
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? ''
/** The page simply leaves the film out when the file has not been rendered. */
export const film = existsSync(join(process.cwd(), 'public/film/agenda.mp4')) ? { src: `${base}/film/agenda.mp4`, poster: `${base}/film/poster.jpg` } : null
