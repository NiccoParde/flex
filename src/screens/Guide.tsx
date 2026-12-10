import { Apple, Bell, ChefHat, Database, Dumbbell, Footprints, GraduationCap, Home, LayoutGrid, Palette, PersonStanding, Trophy, User, Utensils, X, type LucideIcon } from 'lucide-react'
import { useRef } from 'react'
import { useNav } from '../nav'
import { GRADE_IDS, GRADES, type GradeId } from '../lib/grade'
import { APP_NAME } from '../lib/version'
import { GradeBadge } from '../ui/Grade'
import { Btn, Card, Header, Tile } from '../ui/kit'
import { startTour } from '../ui/Tour'

interface Part {
  id: string
  title: string
  icon: LucideIcon
  color: string
  image?: string
  points: string[]
}

const GRADE_HINT: Record<GradeId, string> = {
  A: 'equilibrato e coerente con il piano',
  B: 'con lievi mancanze',
  C: 'accettabile occasionalmente',
  D: 'da migliorare',
  E: 'sbilanciato',
  F: 'molto distante dall’obiettivo',
}

const PARTS: Part[] = [
  {
    id: 'oggi',
    title: 'Oggi',
    icon: Home,
    color: '#4f8cff',
    image: 'oggi',
    points: [
      'In alto l’anello delle attività: passi o minuti di allenamento, alimentazione e sonno. Toccando «Sonno» si apre la registrazione in Corpo.',
      'Seguono le calorie rimanenti con la loro ruota, carboidrati, proteine e grassi.',
      'Il pulsante «Layout», in alto in Home e in ogni scheda, sposta (trascinandole), nasconde e ripristina le sezioni.',
      'Le calorie degli allenamenti del giorno si aggiungono a quelle rimanenti. Se il livello di attività del Profilo comprende già gli allenamenti, conviene sceglierne uno più basso.',
      'Azioni rapide: pasto, allenamento, peso e sezione Corpo.',
      'In fondo acqua, riquadro Corpo, andamento della settimana, ricette e lista della spesa.',
    ],
  },
  {
    id: 'allena',
    title: 'Allenamento',
    icon: Dumbbell,
    color: '#ff6b5a',
    image: 'allena',
    points: [
      'Si avvia un allenamento libero o uno dei programmi salvati.',
      '«Cardio e sport» registra corsa, judo, nuoto e altre discipline con durata, intensità e, dove ha senso, distanza. Si può salvare tra i propri allenamenti e registrarla di nuovo con «Registra».',
      'Le calorie di una seduta sono una stima: toccando il riquadro «Calorie» si possono correggere.',
      'Gli esercizi sono divisi per categoria, indicata dall’icona; il pallino ha il colore del muscolo principale. Nella ricerca si possono scegliere più muscoli e più attrezzi insieme.',
      'Toccando un esercizio si apre la scheda con i fotogrammi del movimento, se disponibili: si scaricano al momento, quindi serve la connessione.',
      'Gli esercizi di cardio non si dividono per muscolo: hanno la categoria «Cardio», con il cuore.',
      'Per ogni serie si indica ciò che l’esercizio richiede: chili e ripetizioni, sole ripetizioni, durata o distanza. Il recupero parte automaticamente e continua anche riducendo l’allenamento.',
      'Ogni esercizio può avere il proprio recupero; gli altri usano quello delle Impostazioni.',
      '«Nuovo», nella scelta degli esercizi, ne crea uno proprio: si sceglie cosa registrare tra peso e ripetizioni, solo ripetizioni, durata, peso e durata, distanza e durata.',
      'In alto la barra mostra le serie completate. Toccando volume, serie o esercizi si aprono la mappa dei muscoli allenati e il dettaglio.',
      'Tenendo premuto il nome di un esercizio lo si trascina in un’altra posizione.',
      'Corsa, bici, vogatore e simili si misurano a distanza e tempo; pugilato, corda, allungamenti, plank e le altre tenute a tempo. Il pulsante di avvio sulla serie cronometra il singolo esercizio.',
      'A fine allenamento si può aggiungere una foto, scattata sul momento o presa dalla galleria: si ritaglia e si sceglie se mostrarvi i risultati e quali. Toccandola si può modificare di nuovo.',
      'Le calorie degli esercizi a tempo o a distanza usano i consumi medi del Compendium of Physical Activities, il peso e la durata. Nelle routine compare la stima media.',
      'Toccando il numero della serie si scelgono tipo, sforzo percepito (RPE) e lato, destro o sinistro.',
      'Il pulsante con il sole attiva pulsanti grandi e contrasto elevato, con la serie successiva completabile dal fondo dello schermo.',
      'Il timer offre cronometro, intervalli, EMOM e AMRAP.',
      'Nella scheda di un esercizio, la parte «Galleria» conserva foto e video; la fotocamera mostra in trasparenza la ripresa precedente.',
      '«Recupero stimato» indica quanto è riposato ogni muscolo in base a serie e frequenza: è un’indicazione, non una misura.',
      'Dallo storico si apre una seduta per condividerla (immagine o testo) o modificarla.',
    ],
  },
  {
    id: 'passi',
    title: 'Passi',
    icon: Footprints,
    color: '#2fd27a',
    points: [
      'Il conteggio avviene sul telefono e richiede il permesso «Attività fisica».',
      'Con Health Connect collegato si leggono anche i passi di orologi e altre app: per ogni giorno si tiene il valore più alto.',
      '«Origine dei passi» mostra se la lettura funziona.',
      'Parte dalla concessione del permesso; i dati restano sul dispositivo, senza account.',
      'Toccando il riquadro si aprono grafici, distanza e calorie stimate, obiettivo giornaliero.',
      'È necessario Google Play services aggiornato.',
    ],
  },
  {
    id: 'cibo',
    title: 'Nutrizione',
    icon: Utensils,
    color: '#ffa53d',
    image: 'cibo',
    points: [
      '«Cerca» riconosce uno o più alimenti scritti a testo e li cerca sul telefono e in rete; si può anche inquadrare il codice a barre o scegliere tra i pasti fuori casa.',
      '«Piatto composto» calcola i valori per 100 g da ingredienti crudi e peso finale cotto.',
      'In alto la ruota delle calorie, come nel widget.',
      'Un alimento registrato oggi prende l’ora attuale: dopo più di 45 minuti dall’ultimo dello stesso pasto se ne apre uno nuovo. Toccando l’orario lo si cambia.',
      'Sono riportati carboidrati, proteine, grassi, fibre, zuccheri, saturi e sale.',
      '«Confronto alimenti», in fondo, affianca due prodotti scelti dal database o con il codice a barre.',
    ],
  },
  {
    id: 'voto',
    title: 'Voto dei pasti',
    icon: GraduationCap,
    color: '#1c8a4b',
    image: 'voto',
    points: [
      'Ogni pasto riceve un voto da A a F; toccando la riga se ne leggono i motivi.',
      'Contano proteine, fibre, frutta e verdura, zuccheri, grassi saturi, sale, dolci e alcol.',
      'Le calorie sono confrontate con l’obiettivo di definizione, mantenimento o massa.',
      'Sono regole fisse e non costituiscono un parere medico.',
    ],
  },
  {
    id: 'ricette',
    title: 'Ricette e spesa',
    icon: ChefHat,
    color: '#ff9f2f',
    image: 'ricette',
    points: [
      'Le ricette si consultano su Giallo Zafferano, Fatto in casa da Benedetta, Tavolartegusto, Il Cucchiaio d’Argento e Buonissimo: serve la connessione. L’etichetta colorata indica il sito, dove si legge il procedimento.',
      'Le proposte mettono per prime quelle dei gusti indicati, poi ne alternano altre; «Altre ricette» ne carica ancora. Cibi non graditi, dieta e intolleranze le escludono.',
      'La dispensa accetta una data di scadenza e la dicitura «quasi esaurito».',
      'Si parte sempre da una porzione, fino a 12: dosi, peso e lista della spesa si adattano.',
      'La lista della spesa riunisce gli ingredienti mancanti delle ricette pianificate e gli alimenti in esaurimento. «Articolo» cerca e aggiunge una voce; scorrendo a sinistra si elimina.',
      'Valori e peso sono quelli del sito oppure stime di Flex.',
    ],
  },
  {
    id: 'corpo',
    title: 'Corpo',
    icon: PersonStanding,
    color: '#8f5cf7',
    image: 'corpo',
    points: [
      'Il modello 3D si ruota con il dito o si porta in vista frontale, laterale o posteriore; la fiamma attiva la mappa del carico muscolare.',
      '«Misurazione» registra peso, circonferenze (anche destra e sinistra), composizione e foto.',
      'Dentro «Misurazione», «Dove misurare» mostra il punto esatto di ogni circonferenza.',
      'Il grafico del peso e delle misure si vede ad area o a linea; quello del peso include le medie a 7 e 14 giorni.',
      '«Sonno» si registra con − e +, a passi di mezz’ora: il 100% corrisponde alle ore medie indicate. Il grafico, a barre, linea o area, mostra 7, 30 o 90 giorni con le medie mobili; i dati letti da Health Connect riportano «Registrato in automatico».',
      '«Registrazione automatica» stima la notte da quando il telefono resta inattivo: richiede l’accesso ai dati di utilizzo. È una stima: un valore scritto a mano o letto da Health Connect ha la precedenza.',
      'Con almeno due settimane di diario e di pesate Flex stima il dispendio reale, utilizzabile per gli obiettivi.',
      'Un avviso segnala un peso fermo da settimane o un calo troppo rapido.',
      '«Prima e ora» confronta le foto affiancate o con un cursore.',
    ],
  },
  {
    id: 'profilo',
    title: 'Profilo, obiettivi e riepiloghi',
    icon: User,
    color: '#22c3a6',
    points: [
      'Dati personali, obiettivo, ritmo e intolleranze.',
      'Fabbisogno, calorie e macronutrienti sono calcolati da Flex e modificabili a mano, anche nella configurazione iniziale.',
      'I profili «Viaggio» e «Infortunio», nelle impostazioni, adattano gli obiettivi senza toccare lo storico.',
      'I riepiloghi di settimana, mese e anno si condividono in PDF, immagine PNG, testo o CSV; «Figura corpo» aggiunge la figura con i muscoli allenati.',
      'Gli obiettivi coprono allenamenti, forza, passi, alimentazione, cucina e corpo, con livelli crescenti.',
    ],
  },
  {
    id: 'aspetto',
    title: 'Aspetto e widget',
    icon: Palette,
    color: '#d65cff',
    points: [
      'Impostazioni → Colore: colore principale, sfondi scuri e chiari, testi e colore di ogni nutriente. «Tema del sistema» segue il chiaro o scuro del telefono.',
      'L’icona dell’app si può cambiare nel disegno e nel colore.',
      'In «Preset» si salva l’insieme di colori, suoni e preferenze; «Default» ripristina quelle iniziali.',
      'Sono disponibili cinque widget: Giornata, Calorie, Macro, Passi e Azioni rapide.',
      'Tenendo premuta l’icona compaiono «Registra pasto», «Avvia allenamento» e «Peso».',
    ],
  },
  {
    id: 'avvisi',
    title: 'Notifiche e salute',
    icon: Bell,
    color: '#ffd60a',
    points: [
      'In Impostazioni si scelgono gli avvisi: recupero, pasti, acqua, pesata, allenamento, obiettivi e riepiloghi.',
      'Health Connect importa peso, massa grassa, passi e sonno da altre app.',
      '«Scrivi su Health Connect» vi copia peso, massa grassa, sonno, acqua, allenamenti e pasti degli ultimi 30 giorni.',
      '«Volume delle notifiche» regola soltanto il suono degli avvisi, fino a «Muto».',
    ],
  },
  {
    id: 'dati',
    title: 'Dati e privacy',
    icon: Database,
    color: '#338ced',
    points: [
      'I dati restano sul telefono: nessun account e nessuna intelligenza artificiale.',
      'La connessione serve per le ricette e per la ricerca dei prodotti in rete.',
      'Il blocco privacy protegge l’app con PIN, impronta o volto.',
      'È consigliato esportare periodicamente un backup: disinstallando l’app i dati vengono persi.',
      'Per cambiare telefono: sul vecchio «Esporta backup» dalle Impostazioni, si porta il file sul nuovo e al primo avvio si sceglie «Ripristina un backup».',
      'Ogni eliminazione richiede una conferma.',
      'Si possono importare file CSV da Hevy, Strong, Samsung Health, SnapCalorie e altri diari: dal Profilo oppure condividendo il file direttamente con Flex. Se le colonne non sono riconosciute si associano a mano.',
      'Le esportazioni CSV, anche dei Riepiloghi, permettono di scegliere il periodo.',
    ],
  },
]

const TABS: { icon: LucideIcon; color: string; name: string; text: string }[] = [
  { icon: Home, color: '#4f8cff', name: 'Oggi', text: 'riepilogo della giornata' },
  { icon: Dumbbell, color: '#ff6b5a', name: 'Allena', text: 'passi, allenamenti, esercizi' },
  { icon: Apple, color: '#ffa53d', name: 'Cibo', text: 'diario, acqua, ricette' },
  { icon: PersonStanding, color: '#8f5cf7', name: 'Corpo', text: 'modello 3D, peso e misure' },
  { icon: User, color: '#22c3a6', name: 'Profilo', text: 'obiettivi, riepiloghi, impostazioni' },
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

        <Btn
          icon={GraduationCap}
          className="mt-4 w-full"
          onClick={() => {
            nav.popAll()
            startTour()
          }}
        >
          Avvia il tutorial interattivo
        </Btn>

        <Card className="mt-3">
          <div className="flex items-center gap-2.5">
            <Tile icon={LayoutGrid} color="#8a8a8a" size={30} />
            <h2 className="text-[17px] font-semibold">Struttura di {APP_NAME}</h2>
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
                  <Trophy size={15} /> Un avviso segnala ogni obiettivo raggiunto.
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
