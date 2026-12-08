#!/usr/bin/env node
// Scrive scripts/data/icon-paths.json: i tracciati (Lucide, licenza ISC) dei disegni tra cui
// scegliere l'icona dell'app, convertiti in soli "path" come richiede Android.
// uso: node scripts/build-icon-paths.mjs && python scripts/build-android-icons.py
import { writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

// id italiano → icona Lucide (stesso ordine di src/lib/appIcon.ts)
const GLYPHS = {
  braccio: 'biceps-flexed', manubrio: 'dumbbell', fiamma: 'flame', fulmine: 'zap', cuore: 'heart',
  battito: 'heart-pulse', attivita: 'activity', trofeo: 'trophy', medaglia: 'medal', corona: 'crown',
  stella: 'star', bersaglio: 'target', montagna: 'mountain', foglia: 'leaf', mela: 'apple',
  carota: 'carrot', razzo: 'rocket', sole: 'sun', luna: 'moon', goccia: 'droplet',
  bici: 'person-cycling', orme: 'footprints', timer: 'timer', scudo: 'shield', diamante: 'gem',
  infinito: 'infinity', cervello: 'brain', onde: 'waves-horizontal', fiocco: 'snowflake', ancora: 'anchor',
}

const NUMBERS = /[+-]?(?:\d*\.\d+|\d+\.?)(?:e[+-]?\d+)?/y
/** riscrive il tracciato con tutti i numeri separati (il parser di Android non legge "011") */
function spaced(d) {
  const out = []
  let cmd = ''
  let n = 0
  let i = 0
  while (i < d.length) {
    const ch = d[i]
    if (/[ ,\s]/.test(ch)) i++
    else if (/[a-z]/i.test(ch)) {
      cmd = ch.toLowerCase()
      n = 0
      out.push(ch)
      i++
    } else if (cmd === 'a' && (n % 7 === 3 || n % 7 === 4)) {
      out.push(ch) // i due flag dell'arco sono una cifra sola
      n++
      i++
    } else {
      NUMBERS.lastIndex = i
      const m = NUMBERS.exec(d)
      if (!m) throw new Error('tracciato illeggibile: ' + d)
      out.push(m[0])
      n++
      i = NUMBERS.lastIndex
    }
  }
  return out.join(' ')
}

function toPath(tag, a) {
  const v = (k) => Number(a[k] ?? 0)
  if (tag === 'path') return a.d
  if (tag === 'line') return `M${v('x1')} ${v('y1')}L${v('x2')} ${v('y2')}`
  if (tag === 'circle' || tag === 'ellipse') {
    const rx = v(tag === 'circle' ? 'r' : 'rx')
    const ry = v(tag === 'circle' ? 'r' : 'ry')
    return `M${v('cx') - rx} ${v('cy')}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`
  }
  if (tag === 'rect') {
    const [x, y, w, h] = [v('x'), v('y'), v('width'), v('height')]
    const r = v('rx') || v('ry')
    if (!r) return `M${x} ${y}h${w}v${h}h${-w}z`
    return `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`
  }
  if (tag === 'polyline' || tag === 'polygon') {
    const p = a.points.trim().split(/[\s,]+/)
    let d = `M${p[0]} ${p[1]}`
    for (let i = 2; i < p.length; i += 2) d += `L${p[i]} ${p[i + 1]}`
    return tag === 'polygon' ? d + 'z' : d
  }
  throw new Error('elemento non gestito: ' + tag)
}

const out = {}
for (const [id, name] of Object.entries(GLYPHS)) {
  const mod = await import(pathToFileURL(join(ROOT, 'node_modules/lucide-react/dist/esm/icons', name + '.mjs')).href)
  out[id] = mod.__iconData.node.map(([tag, attrs]) => spaced(toPath(tag, attrs)))
}
writeFileSync(join(ROOT, 'scripts/data/icon-paths.json'), JSON.stringify(out, null, 1) + '\n')
console.log(`${Object.keys(out).length} disegni`)
