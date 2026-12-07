import { Apple, Bell, ChefHat, Database, Dumbbell, Footprints, GraduationCap, Home, LayoutGrid, Palette, PersonStanding, Trophy, User, Utensils, X, type LucideIcon } from 'lucide-react'
import { useRef } from 'react'
import { useNav } from '../nav'
import { GRADE_IDS, GRADES, type GradeId } from '../lib/grade'
import { APP_NAME } from '../lib/version'
import { GradeBadge } from '../ui/Grade'
import { Card, Header, Tile } from '../ui/kit'

interface Part {
  id: string
  title: string
  icon: LucideIcon
  color: string
  image?: string
  points: string[]
}

const GRADE_HINT: Record<GradeId, string> = {
  A: 'equilibrato e in linea con il tuo piano',
  B: 'con qualche piccola pecca',
  C: 'va bene ogni tanto',
  D: 'qualcosa da sistemare',
  E: 'sbilanciato',
  F: 'molto lontano dal tuo obiettivo',
}

const PARTS: Part[] = [
  {
    id: 'oggi',
    title: 'Oggi',
    icon: Home,
    color: '#4f8cff',
    image: 'oggi',
    points: [
      'In alto il cerchio attività: passi (o minuti di allenamento), alimentazione e sonno.',
      'Sotto, le calorie rimaste e carboidrati, proteine, grassi.',
      'Pulsanti rapidi: pasto, allenati, peso e Corpo.',
      'Più in basso acqua a bicchieri, riquadro Corpo e andamento della settimana.',
    ],
  },
  {
    id: 'allena',
    title: 'Allenamento',
    icon: Dumbbell,
    color: '#ff6b5a',
    image: 'allena',
    points: [
      'Avvia un allenamento libero o uno dei tuoi programmi.',
      'Per ogni serie segna chili e ripetizioni: il recupero parte da solo.',
      'Se finisci senza serie completate puoi scartare l’allenamento.',
      'Dallo storico apri una seduta: foto grande, condivisione e tasto Modifica (serie, esercizi, data, foto, eliminazione con conferma).',
      'Il libro in alto apre tutti gli esercizi, con istruzioni e record.',
    ],
  },
  {
    id: 'passi',
    title: 'Passi',
    icon: Footprints,
    color: '#2fd27a',
    points: [
      'Il telefono conta i passi da solo: serve il permesso “Attività fisica”.',
      'Il conteggio parte da quando concedi il permesso; restano sul telefono, senza account.',
      'Tocca il riquadro per grafici, distanza e calorie (stimate), obiettivo giornaliero e medaglie.',
      'Serve Google Play services aggiornato.',
    ],
  },
  {
    id: 'cibo',
    title: 'Nutrizione',
    icon: Utensils,
    color: '#ffa53d',
    image: 'cibo',
    points: [
      'Scrivi quello che hai mangiato, cercalo, o inquadra il codice a barre.',
      'Ogni pasto ha un orario; puoi aggiungerne altri oltre ai quattro principali.',
      'Tutti i nutrienti del giorno: carboidrati, proteine, grassi, fibre, zuccheri, saturi e sale.',
      'In fondo acqua, andamento e ricette.',
    ],
  },
  {
    id: 'voto',
    title: 'Voto dei pasti',
    icon: GraduationCap,
    color: '#1c8a4b',
    image: 'voto',
    points: [
      'Ogni pasto ha un voto da A a F: tocca la riga per sapere perché.',
      'Contano proteine, fibre, frutta e verdura, zuccheri, grassi saturi, sale, dolci e alcol.',
      'Le calorie sono confrontate con il tuo obiettivo (definizione, mantenimento, massa).',
      'Sono regole fisse, non un parere medico.',
    ],
  },
  {
    id: 'ricette',
    title: 'Ricette',
    icon: ChefHat,
    color: '#ff9f2f',
    image: 'ricette',
    points: [
      'In fondo a Nutrizione: indica gli alimenti che hai, le calorie massime a porzione e il tempo.',
      'Se nessuna ricetta rispetta i limiti vedi “Ricette non trovate” e il motivo.',
      'Serve internet. Ricette e foto vengono da TheMealDB e sono in inglese.',
      'Tempo, porzioni e macro sono stime di Flex: puoi cambiare le porzioni.',
    ],
  },
  {
    id: 'corpo',
    title: 'Corpo',
    icon: PersonStanding,
    color: '#8f5cf7',
    image: 'corpo',
    points: [
      'Il corpo 3D si ruota col dito; l’icona della fiamma accende la mappa termica.',
      'Scala dello sforzo: grigio nulla, poi giallo, arancione, rosso, vinaccia e viola al massimo.',
      'Con “Peso e misure” registri peso e circonferenze (collo, braccia, vita, gambe…).',
      'Collo e vita (e fianchi per le donne) stimano il grasso, che aggiorna le calorie consigliate.',
      'Il BMI si calcola da peso e altezza; il giudizio accanto considera anche vita e grasso.',
    ],
  },
  {
    id: 'profilo',
    title: 'Profilo e obiettivi',
    icon: User,
    color: '#22c3a6',
    points: [
      'Dati personali, obiettivo, ritmo e intolleranze.',
      'Calorie e macro sono calcolati da Flex; puoi modificarli a mano.',
      'Obiettivi (medaglie) divisi per allenamenti, forza, passi, alimentazione e corpo, con livelli crescenti.',
    ],
  },
  {
    id: 'colore',
    title: 'Colore',
    icon: Palette,
    color: '#d65cff',
    points: [
      'Impostazioni → Colore: colore principale, sfondi scuri e chiari, testi e colori dei nutrienti.',
      'Ogni sezione ha il suo Ripristina, e in fondo c’è Ripristina tutto.',
    ],
  },
  {
    id: 'avvisi',
    title: 'Notifiche e salute',
    icon: Bell,
    color: '#ffd60a',
    points: [
      'In Impostazioni scegli gli avvisi: recupero, pasti, acqua, pesata, allenamento, obiettivi, riepilogo.',
      '“Notifica di prova” controlla che arrivino.',
      'Health Connect importa peso, grasso, passi e sonno da Samsung Health e altre app.',
      'Il widget per la Home mostra calorie, allenamenti e acqua di oggi.',
    ],
  },
  {
    id: 'dati',
    title: 'I tuoi dati',
    icon: Database,
    color: '#338ced',
    points: [
      'Tutto resta sul telefono: niente account, niente intelligenza artificiale.',
      'Internet serve solo per ricette, prodotti confezionati e pacchetti offline.',
      'Esporta un backup ogni tanto: disinstallando l’app i dati si perdono.',
      'Puoi importare CSV da Hevy, Strong, Samsung Health e altre app di diario.',
    ],
  },
]

const TABS: { icon: LucideIcon; color: string; name: string; text: string }[] = [
  { icon: Home, color: '#4f8cff', name: 'Oggi', text: 'il riassunto della giornata' },
  { icon: Dumbbell, color: '#ff6b5a', name: 'Allena', text: 'passi, allenamenti, esercizi' },
  { icon: Apple, color: '#ffa53d', name: 'Cibo', text: 'diario, acqua, ricette' },
  { icon: PersonStanding, color: '#8f5cf7', name: 'Corpo', text: 'modello 3D, peso e misure' },
  { icon: User, color: '#22c3a6', name: 'Profilo', text: 'obiettivi, piano, impostazioni' },
]

export default function Guide() {
  const nav = useNav()
  const refs = useRef<Record<string, HTMLDivElement | null>>({})
  return (
    <div className="min-h-full pb-12">
      {/* sempre in vista: si esce quando si vuole */}
      <Header
        title="Guida"
        right={
          <button onClick={nav.pop} aria-label="Chiudi guida" className="press flex h-10 w-10 items-center justify-center rounded-full bg-s2">
            <X size={20} />
          </button>
        }
      />
      <div className="px-5">
        <div className="no-scrollbar -mx-5 mt-1 flex gap-2 overflow-x-auto px-5">
          {PARTS.map((p) => (
            <button
              key={p.id}
              onClick={() => refs.current[p.id]?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="press shrink-0 rounded-full bg-s2 px-3.5 py-2 text-[13px] font-semibold"
            >
              {p.title}
            </button>
          ))}
        </div>

        <Card className="mt-4">
          <div className="flex items-center gap-2.5">
            <Tile icon={LayoutGrid} color="#8a8a8a" size={30} />
            <h2 className="text-[17px] font-semibold">Com’è fatta {APP_NAME}</h2>
          </div>
          <div className="mt-1 text-[13px] text-mute">Cinque sezioni nella barra in basso.</div>
          <ul className="mt-3 flex flex-col gap-2.5">
            {TABS.map((t) => (
              <li key={t.name} className="flex items-center gap-3">
                <Tile icon={t.icon} color={t.color} size={28} />
                <span className="text-[14px]">
                  <b className="font-semibold">{t.name}</b> <span className="text-mute">· {t.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>

        {PARTS.map((p) => (
          <div key={p.id} ref={(el) => void (refs.current[p.id] = el)} className="scroll-mt-[calc(56px+env(safe-area-inset-top))] pt-3">
            <Card>
              <div className="flex items-center gap-2.5">
                <Tile icon={p.icon} color={p.color} size={30} />
                <h2 className="text-[17px] font-semibold">{p.title}</h2>
              </div>
              {p.image && (
                <img
                  src={`${import.meta.env.BASE_URL}guide/${p.image}.jpg`}
                  alt={`Schermata ${p.title}`}
                  loading="lazy"
                  width={375}
                  height={812}
                  className="mx-auto mt-3 h-auto w-[64%] rounded-[22px] border border-line"
                />
              )}
              <ul className="mt-3 flex flex-col gap-2">
                {p.points.map((x) => (
                  <li key={x} className="flex gap-2.5 text-[14px] leading-snug">
                    <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: p.color }} />
                    <span>{x}</span>
                  </li>
                ))}
              </ul>
              {p.id === 'voto' && (
                <div className="mt-3 flex flex-col gap-2 border-t border-line pt-3">
                  {GRADE_IDS.map((g) => (
                    <div key={g} className="flex items-center gap-3">
                      <GradeBadge grade={g} size={28} />
                      <span className="text-[13.5px]">
                        <b className="font-semibold">{GRADES[g].label}</b> <span className="text-mute">· {GRADE_HINT[g]}</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {p.id === 'profilo' && (
                <div className="mt-3 flex items-center gap-2 border-t border-line pt-3 text-[12.5px] text-mute">
                  <Trophy size={15} /> Un avviso ti dice quando ne raggiungi uno.
                </div>
              )}
            </Card>
          </div>
        ))}

        <div className="mt-4 px-1 text-[11.5px] leading-relaxed text-dim">
          Le schermate usano dati di esempio. Modello anatomico: BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 Japan.
        </div>
      </div>
    </div>
  )
}
