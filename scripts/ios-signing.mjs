// Run locally with Xcode closed. Leave the Android ID and URL scheme intact.
import { readFileSync, writeFileSync } from 'node:fs'

const id = process.argv[2]
if (!id || !/^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*){2,}$/.test(id)) {
  throw new Error('Usa un identificativo come it.ibaggia.flex1234')
}
const project = 'ios/App/App.xcodeproj/project.pbxproj'
const files = [
  project,
  'ios/App/App/App.entitlements',
  'ios/App/Live/Live.entitlements',
  'ios/App/App/WorkoutAttributes.swift',
  'src/lib/health.ts',
]
const original = files.map(file => readFileSync(file, 'utf8'))
const old = original[0].match(/PRODUCT_BUNDLE_IDENTIFIER = ([\w.]+);/g)
  ?.map(line => line.split(' = ')[1].slice(0, -1)).sort((a, b) => a.length - b.length)[0]
if (!old) throw new Error('Bundle ID assente')
const updated = original.map((text, i) => {
  const match = i === 0 ? 'PRODUCT_BUNDLE_IDENTIFIER = ' + old : i === 4 ? "const iosSource = '" + old + "'" : 'group.' + old
  if (!text.includes(match)) throw new Error('Verifica gli identificativi in ' + files[i])
  return text.replaceAll(match, match.replace(old, id))
})
updated.forEach((text, i) => writeFileSync(files[i], text))
console.log('App', id, '\nFlexLive', id + '.live', '\nApp Groups', 'group.' + id)

