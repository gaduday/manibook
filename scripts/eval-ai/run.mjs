// Runs the AI import test set (cases.json) against the live DeepSeek API and
// lists every wrong field. Costs a tiny amount of DeepSeek balance.
//
//   DEEPSEEK_KEY_FILE=/path/outside/repo node scripts/eval-ai/run.mjs [--runs 2] [--temperature 0] [--only E1,S2] [--out result.json]
//
// The key is read from the file at run time only. Never put it in the repo.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../..')

const args = process.argv.slice(2)
function arg(name, fallback) {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : fallback
}
const runs = Number(arg('runs', '1'))
const temperature = arg('temperature', undefined)
const only = arg('only', '')
  .split(',')
  .filter(Boolean)
const outFile = arg('out', '')

const keyFile = process.env.DEEPSEEK_KEY_FILE
if (!keyFile) {
  console.error('Set DEEPSEEK_KEY_FILE to a file that holds the DeepSeek API key.')
  process.exit(1)
}
const apiKey = fs.readFileSync(keyFile, 'utf8').trim()

const cases = JSON.parse(fs.readFileSync(path.join(HERE, 'cases.json'), 'utf8')).filter(
  (c) => only.length === 0 || only.includes(c.id),
)

const server = await createServer({
  root: ROOT,
  configFile: false,
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false },
})
const { extractBooking } = await server.ssrLoadModule('/src/ai/extract.ts')

let calls = 0
const fetchImpl = (url, init) => {
  calls++
  if (temperature === undefined) return fetch(url, init)
  const body = JSON.parse(init.body)
  body.temperature = Number(temperature)
  return fetch(url, { ...init, body: JSON.stringify(body) })
}

function parseNow(s) {
  const [d, t] = s.split('T')
  const [y, m, day] = d.split('-').map(Number)
  const [h, min] = t.split(':').map(Number)
  return new Date(y, m - 1, day, h, min)
}

function check(expect, draft) {
  const wrong = []
  for (const [field, want] of Object.entries(expect)) {
    if (field === 'phoneDigitsEnd') {
      const digits = draft.phone.replace(/\D/g, '')
      if (!digits.endsWith(want)) wrong.push(`phone=${JSON.stringify(draft.phone)} want …${want}`)
    } else if (field === 'services') {
      const got = [...draft.services].sort().join(',')
      if (got !== [...want].sort().join(',')) wrong.push(`services=${got} want ${want.join(',')}`)
    } else if (draft[field] !== want) {
      wrong.push(`${field}=${JSON.stringify(draft[field])} want ${JSON.stringify(want)}`)
    }
  }
  return wrong
}

const results = []
let checked = 0
let failedFields = 0
for (const c of cases) {
  for (let r = 0; r < runs; r++) {
    const images = c.image
      ? [
          {
            mediaType: 'image/png',
            data: fs.readFileSync(path.join(HERE, c.image)).toString('base64'),
          },
        ]
      : []
    const t0 = Date.now()
    let draft
    let error
    try {
      draft = await extractBooking(
        { images, text: c.text ?? '', apiKey, now: parseNow(c.now), timeZone: 'Asia/Ho_Chi_Minh' },
        fetchImpl,
      )
    } catch (e) {
      error = `${e?.kind ?? 'error'}: ${e?.message}`
    }
    const secs = ((Date.now() - t0) / 1000).toFixed(1)
    const fields = Object.keys(c.expect).length
    checked += fields
    const wrong = error ? [error] : check(c.expect, draft)
    failedFields += error ? fields : wrong.length
    results.push({ id: c.id, run: r + 1, secs, wrong, draft })
    console.log(`${wrong.length === 0 ? 'ok  ' : 'FAIL'} ${c.id} (${secs}s)${wrong.length ? '  ' + wrong.join('; ') : ''}`)
  }
}
await server.close()

const score = `${checked - failedFields}/${checked} fields right, ${calls} API calls`
console.log(`\n${score}`)
if (outFile) fs.writeFileSync(outFile, JSON.stringify({ score, temperature, runs, results }, null, 2))
