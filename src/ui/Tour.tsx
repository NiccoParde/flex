/**
 * Tutorial interattivo: porta nelle sezioni, illumina l'elemento di cui parla e propone piccole prove.
 * Gli elementi si segnano nelle schermate con data-tour="nome".
 */
import { BicepsFlexed, ChevronLeft, ChevronRight, Dumbbell, GraduationCap, House, PartyPopper, User, UtensilsCrossed, X, type LucideIcon } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { create } from 'zustand'
import { useNav, type Tab } from '../nav'
import { useStore } from '../store'
import { success, tap } from '../lib/native'
import { playSound } from '../lib/sound'
import { cx } from './kit'

export const useTour = create<{ step: number | null; go: (step: number | null) => void }>((set) => ({ step: null, go: (step) => set({ step }) }))
export const startTour = () => useTour.getState().go(0)

interface Step {
  tab?: Tab
  target?: string
  title: string
  text: string
  demo?: 'porzioni' | 'acqua'
}

const STEPS: Step[] = [
  { tab: 'oggi', title: 'Benvenuto in Flex', text: 'Il tutorial illustra le funzioni principali, sezione per sezione. Puoi scorrere con il cursore o interromperlo in qualsiasi momento.' },
  { tab: 'oggi', target: 'anelli', title: 'La giornata', text: 'Attività, alimentazione e sonno in un colpo d’occhio, con le calorie rimanenti e i macronutrienti.' },
  { tab: 'oggi', target: 'rapide', title: 'Azioni rapide', text: 'Registra un pasto, avvia un allenamento o annota il peso. Le stesse azioni sono nelle scorciatoie dell’icona e nel widget.' },
  { tab: 'oggi', target: 'profilo', title: 'Il tuo profilo', text: 'Dall’immagine in alto si aprono dati personali, obiettivi e impostazioni.' },
  { tab: 'allena', target: 'allena-start', title: 'Allenamento', text: 'Scegli un programma o parti libero. Il recupero si avvia da solo; il sole in alto attiva pulsanti grandi e contrasto elevato.' },
  { tab: 'allena', target: 'timer-btn', title: 'Timer a intervalli', text: 'Cronometro, intervalli, EMOM e AMRAP per cardio e addominali.' },
  { tab: 'allena', target: 'recupero', title: 'Recupero muscolare', text: 'Una stima, muscolo per muscolo, di quanto manca per allenarlo di nuovo.' },
  { tab: 'cibo', target: 'scrivi', title: 'Diario alimentare', text: 'Scrivi ciò che hai mangiato, cerca nei database, inquadra il codice a barre o scegli un pasto fuori casa.' },
  { tab: 'cibo', target: 'ricette', title: 'Ricette e spesa', text: 'Le ricette seguono i tuoi gusti e la dispensa. Le dosi e la lista della spesa si adattano alle porzioni.', demo: 'porzioni' },
  { tab: 'cibo', target: 'acqua', title: 'Idratazione', text: 'Aggiungi l’acqua con un tocco; la capienza del bicchiere si imposta nelle impostazioni.', demo: 'acqua' },
  { tab: 'corpo', target: 'viste', title: 'Modello 3D', text: 'Vista frontale, laterale, posteriore o rotazione. La fiamma in alto mostra i muscoli allenati.' },
  { tab: 'corpo', target: 'misurazione', title: 'Misurazioni', text: 'Peso, circonferenze, composizione e foto. Ogni registrazione si può rivedere e modificare.' },
  { tab: 'corpo', target: 'tendenze', title: 'Tendenze', text: 'Le medie a 7 e 14 giorni filtrano le oscillazioni; con diario e pesate Flex stima il tuo dispendio reale.' },
  { tab: 'profilo', target: 'riepiloghi', title: 'Riepiloghi', text: 'Settimana, mese e anno in PDF, testo o CSV, da condividere con chi ti segue.' },
  { tab: 'profilo', target: 'impostazioni', title: 'Personalizzazione', text: 'Colori, icona dell’app, widget, notifiche, gusti, profilo d’uso e blocco privacy.' },
  { tab: 'oggi', title: 'Tutorial completato', text: 'Puoi ripeterlo da Impostazioni, nella parte «Info». Buon lavoro.' },
]

const SECTION: Record<Tab, { label: string; icon: LucideIcon; color: string }> = {
  oggi: { label: 'Oggi', icon: House, color: '#4f8cff' },
  allena: { label: 'Allenamento', icon: Dumbbell, color: '#ff6b5a' },
  cibo: { label: 'Nutrizione', icon: UtensilsCrossed, color: '#ffa53d' },
  corpo: { label: 'Corpo', icon: BicepsFlexed, color: '#8f5cf7' },
  profilo: { label: 'Profilo', icon: User, color: '#22c3a6' },
}

/** prova: le dosi seguono le porzioni, le calorie per porzione restano uguali */
function PortionsDemo() {
  const [n, setN] = useState(1)
  return (
    <div className="mt-3 rounded-2xl bg-s3 p-3">
      <div className="num flex justify-between text-[12.5px] font-semibold">
        <span>
          {n} {n === 1 ? 'porzione' : 'porzioni'}
        </span>
        <span className="text-mute">
          Riso {80 * n} g · {290 * n} kcal
        </span>
      </div>
      <input aria-label="Prova le porzioni" type="range" min={1} max={12} value={n} onChange={(e) => setN(Number(e.target.value))} className="mt-2 h-2 w-full accent-[var(--color-accent)]" />
    </div>
  )
}

function WaterDemo() {
  const [n, setN] = useState(3)
  const ml = useStore((s) => s.settings.glassMl)
  const goal = useStore((s) => s.targets.water)
  return (
    <div className="mt-3 rounded-2xl bg-s3 p-3">
      <div className="num flex justify-between text-[12.5px] font-semibold">
        <span>
          {n} {n === 1 ? 'bicchiere' : 'bicchieri'}
        </span>
        <span className="text-water">{((n * ml) / 1000).toFixed(1).replace('.', ',')} L</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-black">
        <div className="h-full rounded-full bg-water transition-[width] duration-300" style={{ width: `${Math.min(100, ((n * ml) / goal) * 100)}%` }} />
      </div>
      <input aria-label="Prova i bicchieri" type="range" min={0} max={12} value={n} onChange={(e) => setN(Number(e.target.value))} className="mt-2 h-2 w-full accent-[var(--color-water)]" />
    </div>
  )
}

interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export default function Tour() {
  const step = useTour((s) => s.step)
  const go = useTour((s) => s.go)
  if (step == null) return null
  return <Overlay step={step} go={go} />
}

function Overlay({ step, go }: { step: number; go: (s: number | null) => void }) {
  const nav = useNav()
  const navRef = useRef(nav)
  navRef.current = nav
  const st = STEPS[step]
  const [rect, setRect] = useState<Rect | null>(null)
  const [intro, setIntro] = useState<Tab | null>(null)
  const [ready, setReady] = useState(false)
  const [cardH, setCardH] = useState(220)
  const card = useRef<HTMLDivElement>(null)
  const lastTab = useRef<Tab | undefined>(undefined)
  const last = step === STEPS.length - 1

  const close = () => {
    useStore.getState().setTourSeen()
    go(null)
  }
  const closeRef = useRef(close)
  closeRef.current = close

  useEffect(() => navRef.current.onBack(() => (closeRef.current(), true)), [])

  useEffect(() => {
    let timer = 0
    setReady(false)
    setRect(null)
    navRef.current.popAll()
    if (st.tab) navRef.current.setTab(st.tab)
    // cambiando sezione compare per un attimo il suo nome
    const changed = !!st.tab && lastTab.current !== undefined && st.tab !== lastTab.current
    lastTab.current = st.tab
    setIntro(changed ? st.tab! : null)
    const find = (tries: number) => {
      const el = st.target ? document.querySelector<HTMLElement>(`[data-tour="${st.target}"]`) : null
      if (st.target && !el && tries < 25) {
        timer = window.setTimeout(() => find(tries + 1), 80)
        return
      }
      if (el) {
        const main = el.closest('main')
        const r = el.getBoundingClientRect()
        // si scorre solo il contenuto della sezione, non la finestra
        if (main && getComputedStyle(el).position !== 'fixed') main.scrollTop += r.top - (r.height > window.innerHeight * 0.4 ? 64 : (window.innerHeight - r.height) * 0.28)
        timer = window.setTimeout(() => {
          const b = el.getBoundingClientRect()
          const pad = 6
          setRect({ x: b.left - pad, y: Math.max(4, b.top - pad), w: b.width + pad * 2, h: Math.min(b.height + pad * 2, window.innerHeight * 0.55) })
          setReady(true)
        }, 60)
      } else setReady(true)
    }
    timer = window.setTimeout(
      () => {
        setIntro(null)
        find(0)
      },
      changed ? 900 : 60,
    )
    return () => clearTimeout(timer)
  }, [step])

  useLayoutEffect(() => {
    if (card.current) setCardH(card.current.offsetHeight)
  }, [step, ready])

  const move = (to: number) => {
    tap()
    if (to >= STEPS.length) {
      success()
      playSound('medal')
      close()
    } else go(Math.max(0, to))
  }

  const vh = window.innerHeight
  let top = (vh - cardH) / 2
  if (rect) {
    if (rect.y + rect.h + 12 + cardH <= vh - 8) top = rect.y + rect.h + 12
    else if (rect.y - 12 - cardH >= 8) top = rect.y - 12 - cardH
    else top = vh - cardH - 12
  }

  const Icon = last ? PartyPopper : step === 0 ? GraduationCap : null
  const section = st.tab ? SECTION[st.tab] : null
  const demo: ReactNode = st.demo === 'porzioni' ? <PortionsDemo /> : st.demo === 'acqua' ? <WaterDemo /> : null

  return (
    <div className="fixed inset-0 z-[75]" role="dialog" aria-label="Tutorial">
      {/* il resto dell'app non è toccabile durante il tutorial */}
      {rect ? (
        <div className="tour-spot pointer-events-none absolute rounded-[22px]" style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }} />
      ) : (
        <div className="anim-fade absolute inset-0 bg-[#000]/80" />
      )}

      {intro ? (
        <div key={intro} className="tour-section absolute inset-0 flex flex-col items-center justify-center gap-4 text-[#fff]">
          {(() => {
            const S = SECTION[intro]
            return (
              <>
                <span className="flex h-24 w-24 items-center justify-center rounded-[30px]" style={{ background: S.color }}>
                  <S.icon size={46} />
                </span>
                <span className="text-[28px] font-bold tracking-tight">{S.label}</span>
              </>
            )
          })()}
        </div>
      ) : (
        ready && (
          <div key={step} ref={card} className="anim-pop absolute inset-x-4 mx-auto max-w-[448px] rounded-3xl border border-line bg-s2 p-4 shadow-2xl" style={{ top }}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                {Icon ? (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-on-accent">
                    <Icon size={19} />
                  </span>
                ) : (
                  section && (
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#fff]" style={{ background: section.color }}>
                      <section.icon size={19} />
                    </span>
                  )
                )}
                <div className="min-w-0">
                  <div className="num text-[11px] font-medium text-mute">
                    {step + 1} di {STEPS.length}
                    {section ? ` · ${section.label}` : ''}
                  </div>
                  <div className="truncate text-[16px] font-bold">{st.title}</div>
                </div>
              </div>
              <button aria-label="Chiudi il tutorial" onClick={close} className="press flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-s3">
                <X size={16} />
              </button>
            </div>
            <div className="mt-2.5 text-[13.5px] leading-relaxed text-mute">{st.text}</div>
            {demo}
            <input aria-label="Vai al passaggio" type="range" min={0} max={STEPS.length - 1} value={step} onChange={(e) => go(Number(e.target.value))} className="mt-3 h-1.5 w-full accent-[var(--color-accent)]" />
            <div className="mt-3 flex gap-2">
              <button disabled={step === 0} onClick={() => move(step - 1)} className="press flex h-11 items-center gap-1 rounded-full bg-s3 px-4 text-[14px] font-semibold disabled:opacity-30">
                <ChevronLeft size={17} /> Indietro
              </button>
              <button onClick={() => move(step + 1)} className={cx('press flex h-11 flex-1 items-center justify-center gap-1 rounded-full bg-accent text-[14px] font-semibold text-on-accent')}>
                {last ? 'Termina' : step === 0 ? 'Inizia' : 'Avanti'} {!last && <ChevronRight size={17} />}
              </button>
            </div>
          </div>
        )
      )}
    </div>
  )
}
