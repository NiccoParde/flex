/** Tutte le novità, versione per versione: il testo è quello di CHANGELOG.md. */
import TEXT from '../../CHANGELOG.md?raw'
import { Header } from '../ui/kit'

interface Group {
  title: string
  lines: string[]
}
interface Version {
  name: string
  groups: Group[]
}

/** "1.4-alpha — Flex" → "Alpha 1.4"; "1.0.0 — Forma" → "1.0.0" */
const versionName = (h: string) => h.split(' — ')[0].replace(/^([\d.]+)-alpha$/, 'Alpha $1')

/** via i riferimenti ai file, che servono solo a chi sviluppa */
const plain = (s: string) =>
  s
    .replace(/\s*\(`[^`]*`\)/g, '')
    .replace(/[`*]/g, '')
    .trim()

function parse(text: string): Version[] {
  const out: Version[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (line.startsWith('## ')) out.push({ name: versionName(line.slice(3)), groups: [] })
    const v = out[out.length - 1]
    if (!v || !line || line.startsWith('## ')) continue
    if (line.startsWith('**')) v.groups.push({ title: plain(line), lines: [] })
    else {
      if (!v.groups.length) v.groups.push({ title: '', lines: [] })
      v.groups[v.groups.length - 1].lines.push(plain(line.replace(/^- /, '')))
    }
  }
  return out
}

const VERSIONS = parse(TEXT)

export default function Changelog() {
  return (
    <div className="pb-16">
      <Header title="Novità" sub={`${VERSIONS.length} versioni`} />
      <div className="px-5 select-text">
        {VERSIONS.map((v) => (
          <section key={v.name} className="border-b border-line py-5 last:border-0">
            <h2 className="num text-[20px] font-bold tracking-tight">{v.name}</h2>
            {v.groups.map((g, i) => (
              <div key={i} className="mt-3">
                {g.title && <h3 className="text-[14px] font-semibold">{g.title}</h3>}
                <ul className="mt-1 flex flex-col gap-1">
                  {g.lines.map((l, j) => (
                    <li key={j} className="flex gap-2 text-[13px] leading-snug text-mute">
                      <span aria-hidden>·</span>
                      <span>{l}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}
