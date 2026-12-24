// Runs the AI import test set (cases.json) against a live AI and lists every
// wrong field. Costs a few cents at most.
//
//   GEMINI_KEY_FILE=/path/outside/repo node scripts/eval-ai/run.mjs [--ai gemini] [--runs 2] [--parallel 6]
//     [--only E1,S2] [--out result.json] [--thinking low (Gemini)] [--temperature 0 (DeepSeek)]
//   DEEPSEEK_KEY_FILE=/path/outside/repo node scripts/eval-ai/run.mjs --ai deepseek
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
const ai = arg('ai', 'gemini')
const runs = Number(arg('runs', '1'))
const parallel = Number(arg('parallel', '6'))
const thinking = arg('thinking', undefined)
const temperature = arg('temperature', undefined)
const only = arg('only', '')
  .split(',')
  .filter(Boolean)
const outFile = arg('out', '')

const keyVar = `${ai.toUpperCase()}_KEY_FILE`
const keyFile = process.env[keyVar]
if (!keyFile) {
  console.error(`Set ${keyVar} to a file that holds the ${ai} API key.`)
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
  if (temperature === undefined && thinking === undefined) return fetch(url, init)
  const body = JSON.parse(init.body)
  if (temperature !== undefined) body.temperature = Number(temperature)
  if (thinking !== undefined) body.generationConfig.thinkingConfig.thinkingLevel = thinking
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

async function runCase(c, run) {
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
      { images, text: c.text ?? '', ai, apiKey, now: parseNow(c.now), timeZone: 'Asia/Ho_Chi_Minh' },
      fetchImpl,
    )
  } catch (e) {
    error = `${e?.kind ?? 'error'}: ${e?.message}`
  }
  const secs = (Date.now() - t0) / 1000
  const fields = Object.keys(c.expect).length
  const wrong = error ? [error] : check(c.expect, draft)
  console.log(`${wrong.length === 0 ? 'ok  ' : 'FAIL'} ${c.id} (${secs.toFixed(1)}s)${wrong.length ? '  ' + wrong.join('; ') : ''}`)
  return { id: c.id, run, secs, fields, failed: error ? fields : wrong.length, wrong, draft }
}

const jobs = Array.from({ length: runs }, (_, r) => cases.map((c) => [c, r + 1])).flat()
const results = []
await Promise.all(
  Array.from({ length: parallel }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) results.push(await runCase(...job))
  }),
)
await server.close()

const total = (key) => results.reduce((sum, r) => sum + r[key], 0)
const times = results.map((r) => r.secs).sort((a, b) => a - b)
const score =
  `${ai}: ${total('fields') - total('failed')}/${total('fields')} fields right, ${calls} API calls, ` +
  `median ${times[Math.floor(times.length / 2)].toFixed(1)}s, slowest ${times.at(-1).toFixed(1)}s`
console.log(`\n${score}`)
if (outFile) fs.writeFileSync(outFile, JSON.stringify({ score, temperature, thinking, runs, results }, null, 2))
