// Rigenerazione facoltativa degli asset inclusi in Git. Richiede Node 24 e sharp.
import { createRequire } from 'node:module'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ICON_GLYPHS, ICON_COLORS } from '../src/lib/appIcon.ts'

const sharp = createRequire(import.meta.url)('sharp')
const project = 'ios/App/App.xcodeproj/project.pbxproj'
const names = []
for (const glyph of ICON_GLYPHS) {
  for (const color of ICON_COLORS) {
    const name = glyph.id + '_' + color.id
    if (name === 'braccio_nero') continue
    names.push(name)
    const dir = 'ios/App/App/Assets.xcassets/' + name + '.appiconset/'
    await mkdir(dir, { recursive: true })
    const svg = renderToStaticMarkup(createElement(glyph.icon, { size: 544, color: color.ink }))
    const logo = await sharp(Buffer.from(svg)).png().toBuffer()
    await sharp({ create: { width: 1024, height: 1024, channels: 3, background: color.bg } })
      .composite([{ input: logo }]).removeAlpha().png({ compressionLevel: 9 }).toFile(dir + 'icon.png')
    await writeFile(dir + 'Contents.json', JSON.stringify({
      images: [{ filename: 'icon.png', idiom: 'universal', platform: 'ios', size: '1024x1024' }],
      info: { author: 'xcode', version: 1 },
    }, null, 2) + '\n')
  }
}
const settings = await readFile(project, 'utf8')
await writeFile(project, settings.replace(/ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;(?:\s*ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES = [^;]*;)?/g,
  'ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;\n\t\t\t\tASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES = "' + names.join(' ') + '";'))
