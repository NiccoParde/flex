/** I widget di Flex per la schermata Home, con un'anteprima e il pulsante per aggiungerli. */
import { Dumbbell, Plus, Scale, Utensils } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { isIOS, isNative, pinWidget, type WidgetName } from '../lib/flex'
import { MC } from '../lib/theme'
import { tap } from '../lib/native'
import { Card, Header, Ring } from '../ui/kit'

const box = 'flex items-center justify-center rounded-[22px] border border-[#242424] bg-[#0d0d0d] text-[#fff]'

const small = (value: string, unit: string, color: string, part: number) => (
  <div className={`${box} h-[112px] w-[112px]`}>
    <Ring value={part} max={1} size={92} stroke={8} color={color}>
      <div className="text-center">
        <div className="num text-[17px] leading-none font-bold">{value}</div>
        <div className="mt-1 text-[9px] text-[#9a9a9a]">{unit}</div>
      </div>
    </Ring>
  </div>
)

const line = (color: string, label: string, value: string) => (
  <div className="mt-1 flex items-center gap-1.5 text-[11px]">
    <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
    <span className="flex-1 text-[#9a9a9a]">{label}</span>
    <span className="num font-semibold">{value}</span>
  </div>
)

const WIDGETS: { id: WidgetName; name: string; size: string; preview: ReactNode }[] = [
  {
    id: 'day',
    name: 'Giornata',
    size: '4 × 2',
    preview: (
      <div className={`${box} h-[112px] w-full gap-4 px-4`}>
        <Ring value={0.55} max={1} size={84} stroke={7} color="#ffffff">
          <div className="text-center">
            <div className="num text-[15px] leading-none font-bold">1.250</div>
            <div className="mt-0.5 text-[8px] text-[#9a9a9a]">kcal rimaste</div>
          </div>
        </Ring>
        <div className="flex-1">
          {line('#e5484d', 'Proteine', '92 g')}
          {line('#22b8f0', 'Acqua', '1,4 L')}
          {line('#2fd27a', 'Passi', '6.240')}
          {line('#ffa53d', 'Allenamenti', '2/3')}
        </div>
      </div>
    ),
  },
  { id: 'kcal', name: 'Calorie', size: '2 × 2', preview: small('1.250', 'kcal rimaste', '#ffffff', 0.55) },
  { id: 'steps', name: 'Passi', size: '2 × 2', preview: small('6.240', 'passi', '#2fd27a', 0.78) },
  {
    id: 'macro',
    name: 'Macro',
    size: '4 × 2',
    preview: (
      <div className={`${box} h-[112px] w-full flex-col !items-stretch gap-2 px-4`}>
        {(
          [
            ['Proteine', '92 / 150 g', MC.p, 61],
            ['Carboidrati', '140 / 260 g', MC.c, 54],
            ['Grassi', '41 / 70 g', MC.f, 59],
          ] as const
        ).map(([l, v, c, p]) => (
          <div key={l}>
            <div className="num flex justify-between text-[10.5px]">
              <span className="text-[#9a9a9a]">{l}</span>
              <span className="font-semibold">{v}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#262626]">
              <div className="h-full rounded-full" style={{ width: `${p}%`, background: c }} />
            </div>
          </div>
        ))}
      </div>
    ),
  },
  {
    id: 'actions',
    name: 'Azioni rapide',
    size: '4 × 1',
    preview: (
      <div className={`${box} h-[72px] w-full gap-2 p-2`}>
        {(
          [
            [Utensils, 'Pasto'],
            [Dumbbell, 'Allenamento'],
            [Scale, 'Peso'],
          ] as const
        ).map(([I, l]) => (
          <div key={l} className="flex h-full flex-1 flex-col items-center justify-center gap-1 rounded-2xl bg-[#1c1c1c]">
            <I size={18} />
            <span className="text-[10px]">{l}</span>
          </div>
        ))}
      </div>
    ),
  },
]

export default function Widgets() {
  const [msg, setMsg] = useState<{ id: WidgetName; text: string } | null>(null)
  const add = async (id: WidgetName) => {
    tap()
    const ok = await pinWidget(id)
    setMsg({ id, text: ok ? 'Conferma l’aggiunta nella finestra che si è aperta.' : isNative ? 'Tieni premuto sulla Home, poi Widget e Flex.' : 'I widget si aggiungono dall’app Android.' })
  }
  return (
    <div className="min-h-full pb-12">
      <Header title="Widget" />
      <div className="flex flex-col gap-2.5 px-5">
        {isIOS && <p className="py-3 text-sm text-mute">Tieni premuta la schermata Home, tocca Modifica → Aggiungi widget e cerca Flex. Con il blocco privacy i valori vengono nascosti al prossimo aggiornamento di iOS.</p>}
        {WIDGETS.map((w) => (
          <Card key={w.id}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <div className="text-[15px] font-semibold">{w.name}</div>
                <div className="num text-[12px] text-mute">{isIOS ? (w.id === 'kcal' || w.id === 'steps' ? 'Piccolo' : 'Medio') : w.size}</div>
              </div>
              {!isIOS && <button onClick={() => void add(w.id)} className="press flex items-center gap-1.5 rounded-full bg-s3 px-3.5 py-2 text-[13px] font-semibold">
                <Plus size={15} /> Aggiungi
              </button>}
            </div>
            <div className="flex justify-center">{w.preview}</div>
            {msg?.id === w.id && <div className="mt-2 text-[12.5px] text-warn">{msg.text}</div>}
          </Card>
        ))}
        <div className="px-1 text-[12.5px] leading-relaxed text-mute">I widget si aggiornano quando usi Flex. Dopo mezzanotte chiedono di aprire l’app.</div>
      </div>
    </div>
  )
}
