/**
 * Seeds the aiUsage collection with 30 days of realistic mock data.
 * Usage: node scripts/seed-ai-usage.mjs
 *
 * Safe to run multiple times — adds data each run (for volume testing).
 * Run with --clear to wipe existing docs first.
 */

import { readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const envLines = readFileSync(resolve(__dirname, '..', '.env.local'), 'utf-8').split('\n')
for (const line of envLines) {
  const [key, ...rest] = line.split('=')
  if (key && rest.length) process.env[key.trim()] = rest.join('=').trim()
}

const { initializeApp, cert, getApps } = await import('firebase-admin/app')
const { getFirestore }                  = await import('firebase-admin/firestore')

const app = getApps().length
  ? (await import('firebase-admin/app')).getApp()
  : initializeApp({
      credential: cert(JSON.parse(Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT, 'base64').toString())),
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    })

const db = getFirestore(app)

// ── helpers ───────────────────────────────────────────────────────────────────
const rand  = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min
const pick  = arr => arr[rand(0, arr.length - 1)]
const sleep = ms => new Promise(r => setTimeout(r, ms))

// ── config ────────────────────────────────────────────────────────────────────
const DAYS = 30

// Fetch real practices from Firestore
const practicesSnap = await db.collection('practices').get()
const practices = practicesSnap.docs.map(d => d.id).filter(id => id !== 'default')

if (practices.length === 0) {
  console.log('⚠  No practices found. Create at least one clinic first, then re-run.')
  process.exit(0)
}

console.log(`Seeding AI usage for ${practices.length} practice(s): ${practices.join(', ')}`)

// ── wipe if --clear ───────────────────────────────────────────────────────────
if (process.argv.includes('--clear')) {
  console.log('Clearing existing aiUsage docs…')
  const snap = await db.collection('aiUsage').get()
  const batches = []
  let batch = db.batch()
  let count = 0
  for (const d of snap.docs) {
    batch.delete(d.ref)
    if (++count % 400 === 0) { batches.push(batch.commit()); batch = db.batch() }
  }
  batches.push(batch.commit())
  await Promise.all(batches)
  console.log(`Deleted ${snap.size} docs`)
}

// ── generation constants ──────────────────────────────────────────────────────
const TEXT_FEATURES  = ['chart_note', 'treatment_plan', 'ai_chat']
const VISION_FEATURE = 'xray_analysis'
const AUDIO_FEATURE  = 'transcription'

const TEXT_MODEL   = 'claude-opus-4-6'
const VISION_MODEL = 'gpt-4o'
const AUDIO_MODEL  = 'gpt-4o-transcribe'

const INPUT_TOKEN_COST  = 15 / 1_000_000   // per token
const OUTPUT_TOKEN_COST = 75 / 1_000_000
const VISION_TOKEN_COST = 5  / 1_000_000
const AUDIO_MIN_COST    = 0.006             // per minute

// ── write ─────────────────────────────────────────────────────────────────────
let total = 0
const now = new Date()

for (let day = DAYS - 1; day >= 0; day--) {
  const date = new Date(now)
  date.setDate(date.getDate() - day)
  const dateStr = date.toISOString().slice(0, 10)

  let batch = db.batch()
  let batchCount = 0

  // Each practice generates some activity
  for (const practiceId of practices) {
    const callsThisDay = rand(2, 18)

    for (let i = 0; i < callsThisDay; i++) {
      const hour = rand(8, 20)
      const min  = rand(0, 59)
      const ts   = `${dateStr}T${String(hour).padStart(2,'0')}:${String(min).padStart(2,'0')}:00.000Z`

      const typeRoll = rand(1, 10)
      let doc

      if (typeRoll <= 6) {
        // text
        const inputTokens  = rand(800, 6000)
        const outputTokens = rand(300, 2000)
        doc = {
          practiceId,
          uid: 'seed',
          type: 'text',
          model: TEXT_MODEL,
          feature: pick(TEXT_FEATURES),
          inputTokens,
          outputTokens,
          estimatedCostUSD: inputTokens * INPUT_TOKEN_COST + outputTokens * OUTPUT_TOKEN_COST,
          createdAt: ts,
        }
      } else if (typeRoll <= 8) {
        // vision
        const inputTokens = rand(1200, 5000)
        doc = {
          practiceId,
          uid: 'seed',
          type: 'vision',
          model: VISION_MODEL,
          feature: VISION_FEATURE,
          inputTokens,
          estimatedCostUSD: inputTokens * VISION_TOKEN_COST,
          createdAt: ts,
        }
      } else {
        // audio
        const secs = rand(60, 600)
        doc = {
          practiceId,
          uid: 'seed',
          type: 'audio',
          model: AUDIO_MODEL,
          feature: AUDIO_FEATURE,
          audioDurationSeconds: secs,
          estimatedCostUSD: (secs / 60) * AUDIO_MIN_COST,
          createdAt: ts,
        }
      }

      batch.set(db.collection('aiUsage').doc(), doc)
      total++
      batchCount++

      // Firestore batch limit is 500
      if (batchCount === 490) {
        await batch.commit()
        batch = db.batch()
        batchCount = 0
        await sleep(200)
      }
    }
  }

  if (batchCount > 0) await batch.commit()
  process.stdout.write(`\r  ${dateStr} — ${total} docs written so far`)
}

console.log(`\n\n✅ Done! Seeded ${total} aiUsage documents across ${DAYS} days.\n`)
process.exit(0)
