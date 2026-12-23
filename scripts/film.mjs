// Renders the landing film from real app components.
//   npm run film            the full film
//   npm run film -- 6.5 12  stills at those seconds, for review
import { spawn } from 'node:child_process'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { build } from 'esbuild'

const FPS = 60
const work = join(process.cwd(), 'film/out')
await mkdir(work, { recursive: true })
await build({ entryPoints: ['film/film.tsx'], bundle: true, outfile: join(work, 'film.js'), jsx: 'automatic', loader: { '.woff2': 'dataurl' }, define: { 'process.env.NODE_ENV': '"production"' }, minify: true })
const [js, css] = await Promise.all(['film.js', 'film.css'].map((f) => readFile(join(work, f), 'utf8')))
await writeFile(join(work, 'film.html'), `<!doctype html><meta charset="utf-8"><title>Agenda film</title><style>${css}</style><div id="film"></div><script>${js.replaceAll('</script', '<\\/script')}</script>`)

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined })
async function open() {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  page.on('pageerror', (e) => { throw e })
  await page.goto(`file://${join(work, 'film.html')}`)
  await page.evaluate(() => Promise.all([400, 600, 700, 800].map((w) => document.fonts.load(`${w} 40px "Rethink Sans Variable"`))))
  const cdp = await page.context().newCDPSession(page)
  return async (t) => {
    await page.evaluate((s) => window.seek(s), t)
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 96, optimizeForSpeed: true })
    return Buffer.from(data, 'base64')
  }
}
const run = (args) => new Promise((done, fail) => {
  const p = spawn('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: ['pipe', 'inherit', 'inherit'] })
  p.on('close', (code) => (code ? fail(new Error(`ffmpeg ${code}`)) : done()))
  run.stdin = p.stdin
})

const stills = process.argv.slice(2).map(Number)
if (stills.length) {
  const shoot = await open()
  for (const t of stills) await writeFile(join(work, `still-${t}.jpg`), await shoot(t))
} else {
  const { length } = JSON.parse(await readFile('film/timeline.json', 'utf8'))
  const total = 2 * Math.round((length * FPS) / 2)
  const parts = 2
  await Promise.all(Array.from({ length: parts }, async (_, k) => {
    const shoot = await open()
    const done = run(['-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-vf', 'scale=in_range=full:in_color_matrix=bt601:out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', '-c:v', 'libx264', '-preset', 'fast', '-crf', '17', join(work, `part-${k}.mp4`)])
    const pipe = run.stdin
    for (let f = (k * total) / parts; f < ((k + 1) * total) / parts; f++) if (!pipe.write(await shoot(f / FPS))) await new Promise((r) => pipe.once('drain', r))
    pipe.end()
    await done
  }))
  await writeFile(join(work, 'parts.txt'), Array.from({ length: parts }, (_, k) => `file part-${k}.mp4`).join('\n'))
  await run(['-f', 'concat', '-i', join(work, 'parts.txt'), '-c', 'copy', join(work, 'picture.mp4')])
  await Promise.all(Array.from({ length: parts }, (_, k) => rm(join(work, `part-${k}.mp4`))))
  await new Promise((done, fail) => spawn('python3', ['film/score.py', join(work, 'score.wav')], { stdio: 'inherit' }).on('close', (c) => (c ? fail(new Error('The score needs Python 3 with numpy')) : done())))
  await mkdir('public/film', { recursive: true })
  await run(['-i', join(work, 'picture.mp4'), '-i', join(work, 'score.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'volume=-2.2dB,alimiter=limit=0.84:level=false', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', 'public/film/agenda.mp4'])
  await run(['-ss', '14.8', '-i', 'public/film/agenda.mp4', '-frames:v', '1', '-vf', 'scale=in_color_matrix=bt709:in_range=tv:out_color_matrix=bt601:out_range=full,format=yuvj420p', '-q:v', '3', 'public/film/poster.jpg'])
}
await browser.close()
