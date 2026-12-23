import { existsSync } from 'node:fs'
import { join } from 'node:path'
/** The page simply leaves the film out when the file has not been rendered. */
export const film = existsSync(join(process.cwd(), 'public/film/agenda.mp4')) ? { src: '/film/agenda.mp4', poster: '/film/poster.jpg' } : null
