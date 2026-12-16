/**
 * Asset fingerprinting for production. Hashes the built CSS and the client JS, writes copies with the
 * hash in the filename, and records them in public/asset-manifest.json. The server reads the manifest and
 * references the hashed names, so these files can be cached for a year (immutable) and bust automatically
 * when their contents change. Run after the Tailwind build (see package.json "build").
 */
import { readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const hash8 = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 8)

function fingerprint(dir, baseName, ext, publicPrefix) {
  const absDir = path.join(root, 'public', dir)
  // remove any previous hashed copies so the folder never accumulates stale files
  for (const f of readdirSync(absDir)) {
    if (new RegExp(`^${baseName}\\.[0-9a-f]{8}\\.${ext}$`).test(f)) rmSync(path.join(absDir, f), { force: true })
  }
  const srcBuf = readFileSync(path.join(absDir, `${baseName}.${ext}`))
  const h = hash8(srcBuf)
  const hashed = `${baseName}.${h}.${ext}`
  writeFileSync(path.join(absDir, hashed), srcBuf)
  return `${publicPrefix}/${hashed}`
}

const manifest = {
  css: fingerprint('css', 'site', 'css', '/css'),
  js: fingerprint('js', 'site', 'js', '/js'),
  heroViewer: fingerprint('js', 'hero-viewer', 'js', '/js'),
}
writeFileSync(path.join(root, 'public', 'asset-manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
console.log('[assets] fingerprinted:', manifest.css, manifest.js)
