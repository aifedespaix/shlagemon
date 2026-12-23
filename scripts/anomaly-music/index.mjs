/**
 * Renders the synthesized music of the anomaly cinematic
 * (`src/utils/anomalyScore.ts`) into the two files of the Splotireichy player.
 *
 *   node scripts/anomaly-music/index.mjs   (needs playwright and ffmpeg)
 */
import { Buffer } from 'node:buffer'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { build } from 'esbuild'

const { chromium } = createRequire(import.meta.url)('playwright')

const RATE = 44100
const BEAT = 60 / 96
const TRACKS = {
  // The tragedy of the cinematic, growing from the first intensity to the last.
  tragedie: {
    seconds: 16 * 4 * BEAT + 2,
    score: 'for (let i = 0; i < 4; i++) score.music(4, i + 1, 0, i * 16)',
  },
  // The victory fanfare of the party.
  fanfare: {
    seconds: 8 * 4 * BEAT + 2.5,
    score: 'score.anthem(8)',
  },
}

const bundle = await build({
  entryPoints: ['src/utils/anomalyScore.ts'],
  bundle: true,
  write: false,
  format: 'iife',
  globalName: 'anomaly',
})

const work = mkdtempSync(join(tmpdir(), 'anomaly-music-'))
const browser = await chromium.launch()
const page = await browser.newPage()
await page.addScriptTag({ content: bundle.outputFiles[0].text })

for (const [name, track] of Object.entries(TRACKS)) {
  const pcm = await page.evaluate(async ({ seconds, score, rate }) => {
    const ctx = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate)
    const made = window.anomaly.createAnomalyScore(ctx, ctx.destination, () => 0.6, () => 0.6)
    // eslint-disable-next-line no-new-func
    new Function('score', score)(made)
    const audio = await ctx.startRendering()
    const channels = [
      audio.getChannelData(0),
      audio.getChannelData(1),
    ]
    const bytes = new Uint8Array(new Float32Array(audio.length * 2).map((_, i) => channels[i % 2][i >> 1]).buffer)
    let text = ''
    for (let i = 0; i < bytes.length; i += 0x8000)
      text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    return btoa(text)
  }, { ...track, rate: RATE })
  const raw = join(work, `${name}.f32`)
  writeFileSync(raw, Buffer.from(pcm, 'base64'))
  const out = `public/audio/musics/anomaly/${name}.ogg`
  execFileSync('ffmpeg', [
    '-y',
    '-v',
    'error',
    '-f',
    'f32le',
    '-ar',
    String(RATE),
    '-ac',
    '2',
    '-i',
    raw,
    '-af',
    'loudnorm=I=-16:TP=-1.5',
    '-ar',
    String(RATE),
    '-c:a',
    'libvorbis',
    '-q:a',
    '4',
    out,
  ])
  process.stdout.write(`${out}\n`)
}

await browser.close()
rmSync(work, { recursive: true, force: true })
