/**
 * Riepiloghi settimanali, mensili e annuali, anche da mostrare a nutrizionista, fisioterapista o coach.
 * Gli stessi blocchi diventano schermata, PDF e testo; il CSV ha una riga per giorno.
 */
import { addDays, dayKey, dayTotals, fmtN, fromKey, weekStart, wSets, wVolume, nutrientCount } from './calc'
import { fmtKm, sportOf, workoutKcal, workText } from './sports'
import { currentWeight } from '../store'
import { heatColor, muscleSets, SETS_FOR_MAX } from './heatmap'
import { MUSCLE_IT, MUSCLES, type PrimaryMuscle } from './muscles'
import { detectPRs } from './training'
import type { PdfBlock } from './pdf'
import type { State } from '../store'
import type { Exercise, Workout } from './types'

export type Period = 'week' | 'month' | 'year'
export type Section = 'profilo' | 'allenamento' | 'alimentazione' | 'corpo' | 'figura' | 'attivita'

export const SECTIONS: { id: Section; label: string }[] = [
  { id: 'profilo', label: 'Profilo' },
  { id: 'allenamento', label: 'Allenamento' },
  { id: 'alimentazione', label: 'Alimentazione' },
  { id: 'corpo', label: 'Corpo' },
  { id: 'figura', label: 'Figura corpo' },
  { id: 'attivita', label: 'Passi, acqua e sonno' },
]

const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const long = (k: string) => {
  const d = fromKey(k)
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}
const short = (k: string) => {
  const d = fromKey(k)
  return `${d.getDate()}/${d.getMonth() + 1}`
}

export interface Range {
  from: string
  /** ultimo giorno incluso */
  to: string
  label: string
}

/** offset 0 = periodo in corso, -1 = precedente… */
export function periodRange(p: Period, offset: number, today = dayKey()): Range {
  if (p === 'week') {
    const from = addDays(weekStart(today), offset * 7)
    const to = addDays(from, 6)
    const a = fromKey(from)
    const b = fromKey(to)
    return { from, to, label: a.getMonth() === b.getMonth() ? `${a.getDate()} – ${long(to)}` : `${a.getDate()} ${MONTHS[a.getMonth()]} – ${long(to)}` }
  }
  const t = fromKey(today)
  if (p === 'month') {
    const a = new Date(t.getFullYear(), t.getMonth() + offset, 1)
    const b = new Date(a.getFullYear(), a.getMonth() + 1, 0)
    return { from: dayKey(a), to: dayKey(b), label: `${cap(MONTHS[a.getMonth()])} ${a.getFullYear()}` }
  }
  const y = t.getFullYear() + offset
  return { from: `${y}-01-01`, to: `${y}-12-31`, label: String(y) }
}

export type ReportData = Pick<State, 'profile' | 'targets' | 'workouts' | 'log' | 'body' | 'water' | 'steps' | 'sleep'>

const inRange = (k: string, r: Range) => k >= r.from && k <= r.to
const avg = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0)
const signed = (n: number, d = 1) => `${n > 0 ? '+' : ''}${fmtN(n, d)}`
const minutes = (w: Workout) => Math.round(((w.end ?? w.start) - w.start) / 60000)
const daysBetween = (a: string, b: string) => Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86400000)

export function buildReport(d: ReportData, r: Range, sections: Section[], byId: Record<string, Exercise>, name: (id: string) => string, today = dayKey()): PdfBlock[] {
  const blocks: PdfBlock[] = []
  const last = r.to < today ? r.to : today
  const days = Math.max(1, daysBetween(r.from, last) + 1)
  const weeks = Math.max(1, days / 7)
  const workouts = d.workouts.filter((w) => inRange(dayKey(w.start), r))
  const body = d.body.filter((b) => inRange(b.date, r))
  const entries = d.log.filter(e => inRange(e.date, r))
  const logged = [...new Set(entries.map(e => e.date))].sort()
  const totals = logged.map((k) => ({ date: k, ...dayTotals(d.log, k) }))
  const weight = currentWeight(d.body, d.profile)

  if (sections.includes('profilo')) {
    const p = d.profile
    const goal = p.goal === 'cut' ? 'Dimagrimento' : p.goal === 'bulk' ? 'Aumento di massa' : 'Mantenimento'
    const mode = p.mode === 'viaggio' ? ' (profilo viaggio)' : p.mode === 'infortunio' ? ' (recupero da infortunio)' : ''
    blocks.push({
      title: 'Profilo',
      rows: [
        ['Nome', p.name || '–'],
        ['Età, altezza', `${fromKey(today).getFullYear() - p.birthYear} anni · ${p.height} cm`],
        ['Obiettivo', goal + mode + (p.goalWeight ? ` · peso desiderato ${fmtN(p.goalWeight, 1)} kg` : '')],
        ['Target giornalieri', `${fmtN(d.targets.kcal)} kcal · P ${d.targets.p} g · C ${d.targets.c} g · G ${d.targets.f} g · acqua ${fmtN(d.targets.water / 1000, 1)} L`],
        ...(p.avoid?.length ? [['Alimenti da evitare', p.avoid.join(', ')] as [string, string]] : []),
      ],
    })
  }

  if (sections.includes('allenamento')) {
    const vol = workouts.reduce((a, w) => a + wVolume(w), 0)
    const prs = workouts.flatMap((w) => detectPRs(w, d.workouts.filter((x) => x.start < w.start)).map((e) => ({ ...e, date: dayKey(w.start) })))
    const muscles: Record<string, number> = {}
    for (const w of workouts)
      for (const e of w.exercises) {
        const m = byId[e.exId]?.primaryMuscles[0]
        if (m && m !== 'cardio') muscles[m] = (muscles[m] ?? 0) + e.sets.filter((s) => s.done && s.type !== 'w').length
      }
    const bySport = new Map<string, { n: number; km: number; kcal: number }>()
    for (const w of workouts) {
      if (!w.activity) continue
      const x = bySport.get(w.activity.sport) ?? { n: 0, km: 0, kcal: 0 }
      bySport.set(w.activity.sport, { n: x.n + 1, km: x.km + (w.activity.km ?? 0), kcal: x.kcal + (w.kcal ?? w.activity.kcal) })
    }
    const cardio = [...bySport].map(([id, x]) => `${sportOf(id).name} ${x.n}${x.km ? ` · ${fmtKm(x.km)}` : ''} · ${fmtN(x.kcal)} kcal`)
    const top = Object.entries(muscles)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
    blocks.push({
      title: 'Allenamento',
      rows: [
        ['Sessioni', workouts.length ? `${workouts.length} (${fmtN(workouts.length / weeks, 1)} a settimana)` : 'Nessuna'],
        ['Tempo totale', `${fmtN(workouts.reduce((a, w) => a + minutes(w), 0))} min`],
        ...(cardio.length ? [['Cardio e sport', cardio.join(', ')] as [string, string]] : []),
        ...(workouts.length ? [['Calorie stimate', `${fmtN(workouts.reduce((a, w) => a + workoutKcal(w, weight), 0))} kcal`] as [string, string]] : []),
        ['Volume sollevato', `${fmtN(vol)} kg`],
        ['Serie completate', String(workouts.reduce((a, w) => a + wSets(w), 0))],
        ...(top.length ? [['Serie per muscolo', top.map(([m, n]) => `${MUSCLE_IT[m as PrimaryMuscle]} ${n}`).join(', ')] as [string, string]] : []),
        ...(prs.length ? [['Record personali', prs.slice(-8).map((e) => `${name(e.exId)} (${short(e.date)})`).join(', ')] as [string, string]] : []),
      ],
      // l'elenco delle sessioni solo per i periodi brevi
      table: workouts.length && workouts.length <= 40 ? { head: ['Sessione', 'Data', 'Durata', 'Serie', 'Volume'], rows: workouts.map((w) => [w.name, short(dayKey(w.start)), `${minutes(w)} min`, w.activity ? '—' : String(wSets(w)), w.activity ? '—' : workText(w)]) } : undefined,
    })
  }

  if (sections.includes('alimentazione')) {
    const t = d.targets
    const m = (k: 'kcal' | 'p' | 'c' | 'f' | 'fib' | 'sug' | 'sat' | 'salt') => avg(totals.map((x) => x[k] ?? 0))
    const grams = (key: 'fib' | 'sug' | 'sat' | 'salt') => {
      const count = nutrientCount(entries, key)
      if (!count) return 'N/D'
      return (count < entries.length ? '≥ ' : '') + fmtN(m(key), key === 'salt' ? 2 : 1) + ' g'
    }
    const onTarget = totals.filter((x) => t.kcal > 0 && x.kcal >= t.kcal * 0.9 && x.kcal <= t.kcal * 1.05).length
    blocks.push({
      title: 'Alimentazione',
      rows: totals.length
        ? [
            ['Giorni registrati', `${totals.length} di ${days}`],
            ['Calorie medie', `${fmtN(m('kcal'))} kcal (target ${fmtN(t.kcal)})`],
            ['Proteine medie', `${fmtN(m('p'))} g (target ${t.p})`],
            ['Carboidrati medi', `${fmtN(m('c'))} g (target ${t.c})`],
            ['Grassi medi', `${fmtN(m('f'))} g (target ${t.f}) · saturi ${grams('sat')}`],
            ['Fibre, zuccheri totali, sale', `${grams('fib')} · ${grams('sug')} · ${grams('salt')}`],
            ['Giorni in linea con le calorie', String(onTarget)],
          ]
        : [['Diario', 'Nessun pasto registrato nel periodo']],
      table: totals.length && totals.length <= 31 ? { head: ['Giorno', 'kcal', 'Proteine', 'Carbo', 'Grassi'], rows: totals.map((x) => [short(x.date), fmtN(x.kcal), `${fmtN(x.p)} g`, `${fmtN(x.c)} g`, `${fmtN(x.f)} g`]) } : undefined,
      note: totals.length ? 'Le medie riguardano i giorni con almeno un alimento registrato. ≥ indica una stima parziale, N/D un dato assente.' : undefined,
    })
  }

  if (sections.includes('corpo')) {
    const weighed = body.filter((b) => b.weight)
    const fat = body.filter((b) => b.bf)
    const delta = (list: typeof body, get: (b: (typeof body)[number]) => number, unit: string) =>
      list.length ? `${fmtN(get(list[list.length - 1]), 1)} ${unit}${list.length > 1 ? ` (${signed(get(list[list.length - 1]) - get(list[0]))} ${unit} nel periodo)` : ''}` : '–'
    const keys = ['vita', 'fianchi', 'petto', 'braccio', 'coscia', 'spalle', 'collo', 'avambraccio', 'polpaccio'] as const
    blocks.push({
      title: 'Corpo',
      rows: [
        ['Peso', delta(weighed, (b) => b.weight!, 'kg')],
        ['Massa grassa', delta(fat, (b) => b.bf!, '%')],
        ...keys
          .map((k) => [k, body.filter((b) => b.m[k] != null)] as const)
          .filter(([, list]) => list.length)
          .map(([k, list]) => [cap(k), delta(list, (b) => b.m[k]!, 'cm')] as [string, string]),
      ],
      chart: weighed.length > 1 ? { label: 'Peso (kg)', points: weighed.map((b) => b.weight!) } : undefined,
    })
  }

  if (sections.includes('figura')) {
    const sets = muscleSets(workouts, byId, 0, Number.MAX_SAFE_INTEGER)
    const trained = MUSCLES.filter((m) => sets[m] > 0).sort((a, b) => sets[b] - sets[a])
    blocks.push({
      title: 'Figura corpo',
      rows: trained.length ? [['Serie a settimana', trained.slice(0, 4).map((m) => `${MUSCLE_IT[m]} ${fmtN(sets[m] / weeks, 1)}`).join(', ')]] : [['Allenamento', 'Nessuna serie nel periodo']],
      figure: { fills: Object.fromEntries(trained.map((m) => [m, heatColor(Math.min(1, sets[m] / weeks / SETS_FOR_MAX))])) },
      note: trained.length ? 'Serie medie a settimana, con i muscoli secondari contati a metà: dal giallo (poche) al viola (20 o più); in grigio i muscoli non allenati.' : undefined,
    })
  }

  if (sections.includes('attivita')) {
    const of = (rec: Record<string, number>) => Object.entries(rec).filter(([k, v]) => inRange(k, r) && v > 0)
    const steps = of(d.steps).map(([, v]) => v)
    const water = of(d.water).map(([, v]) => v)
    const sleep = of(d.sleep).map(([, v]) => v)
    blocks.push({
      title: 'Passi, acqua e sonno',
      rows: [
        ['Passi medi', steps.length ? `${fmtN(avg(steps))} al giorno (totale ${fmtN(steps.reduce((a, b) => a + b, 0))})` : 'Nessun dato'],
        ['Acqua media', water.length ? `${fmtN(avg(water) / 1000, 1)} L al giorno` : 'Nessun dato'],
        ['Sonno medio', sleep.length ? `${fmtN(avg(sleep), 1)} h` : 'Nessun dato'],
      ],
    })
  }
  return blocks
}

export function reportText(title: string, subtitle: string, blocks: PdfBlock[], note: string) {
  const out = [title, subtitle]
  for (const b of blocks) {
    out.push('', b.title.toUpperCase())
    for (const [k, v] of b.rows ?? []) out.push(`${k}: ${v}`)
  }
  if (note.trim()) out.push('', 'NOTE', note.trim())
  out.push('', 'Creato con Flex')
  return out.join('\n')
}

/** una riga per giorno, separatore ";" (Excel in italiano lo apre senza passaggi) */
export function reportCsv(d: ReportData, r: Range, sections: Section[], today = dayKey()) {
  const has = (s: Section) => sections.includes(s)
  const head = ['data']
  if (has('alimentazione')) head.push('kcal', 'proteine_g', 'carboidrati_g', 'grassi_g', 'fibre_g', 'zuccheri_g', 'saturi_g', 'sale_g')
  if (has('allenamento')) head.push('allenamenti', 'serie', 'volume_kg', 'minuti')
  if (has('corpo')) head.push('peso_kg', 'massa_grassa_pct', 'vita_cm')
  if (has('attivita')) head.push('passi', 'acqua_ml', 'sonno_h')
  const n = (v: number | undefined, dec = 1) => (v == null ? '' : String(Math.round(v * 10 ** dec) / 10 ** dec).replace('.', ','))
  const rows = [head.join(';')]
  const last = r.to < today ? r.to : today
  for (let k = r.from; k <= last; k = addDays(k, 1)) {
    const row = [k]
    if (has('alimentazione')) {
      const entries = d.log.filter(e => e.date === k)
      const t = dayTotals(entries, k)
      // I valori incompleti non diventano zeri nelle medie del foglio di calcolo.
      row.push(...(['kcal', 'p', 'c', 'f', 'fib', 'sug', 'sat', 'salt'] as const).map(x =>
        entries.length && nutrientCount(entries, x) === entries.length ? n(t[x], x === 'salt' ? 2 : 1) : ''))
    }
    if (has('allenamento')) {
      const w = d.workouts.filter((x) => dayKey(x.start) === k)
      row.push(String(w.length), String(w.reduce((a, x) => a + wSets(x), 0)), n(w.reduce((a, x) => a + wVolume(x), 0), 0), String(w.reduce((a, x) => a + minutes(x), 0)))
    }
    if (has('corpo')) {
      const b = d.body.find((x) => x.date === k)
      row.push(n(b?.weight), n(b?.bf), n(b?.m.vita))
    }
    if (has('attivita')) row.push(n(d.steps[k], 0), n(d.water[k], 0), n(d.sleep[k]))
    // i giorni senza alcun dato non servono
    if (row.slice(1).some((v) => v !== '' && v !== '0')) rows.push(row.join(';'))
  }
  return '\uFEFF' + rows.join('\r\n')
}
