import { appendFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

/**
 * Minimal submission store. Appends each enquiry / application to a JSON-lines file so nothing is lost.
 * Point DATA_DIR elsewhere in production and keep it outside the web root.
 */
const here = path.dirname(fileURLToPath(import.meta.url))
const dataDir = path.resolve(here, '..', process.env.DATA_DIR || 'data/submissions')
mkdirSync(dataDir, { recursive: true })

let counter = 0
/** Short human reference, e.g. WB-20261124-3F2A1C (careers use the JOB prefix). */
export function newRef(prefix = 'WB') {
  const d = new Date()
  const stamp = d.toISOString().slice(0, 10).replace(/-/g, '')
  const rand = (Date.now().toString(36) + (counter++).toString(36)).toUpperCase().slice(-6)
  return `${prefix}-${stamp}-${rand}`
}

export function save(kind, record) {
  try {
    appendFileSync(path.join(dataDir, `${kind}.jsonl`), JSON.stringify(record) + '\n')
  } catch (err) {
    console.error(`[store] could not save ${kind}:`, err.message)
  }
}
