// Trasformazioni deterministiche del dataset hasaneyldrm/exercises-dataset:
// nomi italiani (dizionario di palestra), attrezzi, mappatura muscoli → ID della heatmap.

/** attrezzo del dataset → [categoria (spec: Bilanciere, Manubri, Macchina, Corpo libero…), attrezzo specifico] */
export const EQUIP = {
  barbell: ['Bilanciere', 'Bilanciere'],
  'olympic barbell': ['Bilanciere', 'Bilanciere olimpico'],
  'ez barbell': ['Bilanciere', 'Bilanciere EZ'],
  'trap bar': ['Bilanciere', 'Trap bar'],
  dumbbell: ['Manubri', 'Manubri'],
  kettlebell: ['Kettlebell', 'Kettlebell'],
  cable: ['Cavi', 'Cavi'],
  rope: ['Cavi', 'Corda'],
  'leverage machine': ['Macchina', 'Macchina'],
  'smith machine': ['Macchina', 'Multipower'],
  'sled machine': ['Macchina', 'Slitta / leg press'],
  assisted: ['Macchina', 'Assistito'],
  'body weight': ['Corpo libero', 'Corpo libero'],
  weighted: ['Corpo libero', 'Zavorra'],
  band: ['Elastici', 'Elastico'],
  'resistance band': ['Elastici', 'Elastico'],
  'medicine ball': ['Altro', 'Palla medica'],
  'stability ball': ['Altro', 'Fitball'],
  'bosu ball': ['Altro', 'Bosu'],
  roller: ['Altro', 'Foam roller'],
  'wheel roller': ['Altro', 'Ab wheel'],
  hammer: ['Altro', 'Mazza'],
  tire: ['Altro', 'Pneumatico'],
  'upper body ergometer': ['Cardio', 'Ergometro braccia'],
  'skierg machine': ['Cardio', 'SkiErg'],
  'stationary bike': ['Cardio', 'Cyclette'],
  'elliptical machine': ['Cardio', 'Ellittica'],
  'stepmill machine': ['Cardio', 'Stepmill'],
}

/** target del dataset → muscolo primario */
const TARGET = {
  abs: 'abs',
  quads: 'quadriceps',
  lats: 'lats',
  calves: 'calves',
  pectorals: 'chest',
  glutes: 'glutes',
  hamstrings: 'hamstrings',
  adductors: 'quadriceps',
  abductors: 'glutes',
  triceps: 'triceps',
  'cardiovascular system': 'cardio',
  spine: 'lower-back',
  'upper back': 'upper-back',
  biceps: 'biceps',
  forearms: 'forearms',
  traps: 'traps',
  'serratus anterior': 'chest',
  'levator scapulae': 'traps',
}

/** muscoli secondari del dataset → ID heatmap ('shoulders' risolto in base al movimento) */
const SECONDARY = {
  'hip flexors': 'quadriceps',
  'lower back': 'lower-back',
  obliques: 'obliques',
  hamstrings: 'hamstrings',
  glutes: 'glutes',
  biceps: 'biceps',
  rhomboids: 'upper-back',
  forearms: 'forearms',
  triceps: 'triceps',
  core: 'abs',
  back: 'lats',
  quadriceps: 'quadriceps',
  calves: 'calves',
  chest: 'chest',
  'upper chest': 'chest',
  'rear deltoids': 'rear-delt',
  'rotator cuff': 'rear-delt',
  traps: 'traps',
  trapezius: 'traps',
  sternocleidomastoid: 'traps',
  'upper back': 'upper-back',
  brachialis: 'biceps',
  'latissimus dorsi': 'lats',
  lats: 'lats',
  abdominals: 'abs',
  'lower abs': 'abs',
  'wrist flexors': 'forearms',
  'wrist extensors': 'forearms',
  'grip muscles': 'forearms',
  wrists: 'forearms',
  hands: 'forearms',
  ankles: 'calves',
  'ankle stabilizers': 'calves',
  soleus: 'calves',
  feet: 'calves',
  shins: 'calves',
  groin: 'quadriceps',
  'inner thighs': 'quadriceps',
}

const PULL = /row|pulldown|pull-up|pull up|chin|face pull|rear|reverse fly|pullover|shrug|deadlift/
const LATERAL = /lateral|side raise|side lateral|upright row|y-raise|iron cross|cuban/
const REAR = /rear|reverse fly|face pull|bent-over lateral|bent over lateral|lateral bent|lying lateral|prone|external rotation/

/** delta generico ("delts"/"shoulders") → front/side/rear in base al nome */
function delt(name) {
  if (REAR.test(name)) return 'rear-delt'
  if (LATERAL.test(name)) return 'side-delt'
  return 'front-delt'
}

export function mapMuscles(e) {
  const name = e.name.toLowerCase()
  const primary = e.target === 'delts' ? delt(name) : TARGET[e.target] ?? 'cardio'
  const sec = new Set()
  for (const s of e.secondary_muscles ?? []) {
    const k = s.toLowerCase()
    let m
    if (k === 'shoulders' || k === 'deltoids') m = PULL.test(name) ? 'rear-delt' : primary === 'side-delt' ? 'front-delt' : delt(name)
    else m = SECONDARY[k]
    if (m && m !== primary) sec.add(m)
  }
  // squat / affondi / leg press: il dataset indica i glutei, in palestra si considerano esercizi da quadricipiti
  if (primary === 'glutes' && /squat|lunge|leg press|step-up|split/.test(name) && !/sumo|hip|bridge/.test(name)) {
    sec.delete('quadriceps')
    sec.add('glutes')
    return { primary: 'quadriceps', secondary: [...sec] }
  }
  // le distensioni sopra la testa coinvolgono anche il deltoide laterale
  if (primary === 'front-delt' && /press|push press|thruster/.test(name)) sec.add('side-delt')
  return { primary, secondary: [...sec] }
}

// ---------------------------------------------------------------- nomi italiani

/** frasi del movimento principale (la più lunga vince) */
const HEAD = [
  ['close-grip bench press', 'Panca presa stretta'],
  ['incline bench press', 'Panca inclinata'],
  ['decline bench press', 'Panca declinata'],
  ['bench press', 'Panca piana'],
  ['chest press', 'Chest press'],
  ['incline chest press', 'Chest press inclinata'],
  ['floor press', 'Floor press'],
  ['incline press', 'Distensioni inclinate'],
  ['decline press', 'Distensioni declinate'],
  ['shoulder press', 'Lento avanti'],
  ['military press', 'Military press'],
  ['overhead press', 'Lento sopra la testa'],
  ['push press', 'Push press'],
  ['arnold press', 'Arnold press'],
  ['bradford press', 'Bradford press'],
  ['hammer press', 'Distensioni presa neutra'],
  ['press', 'Distensioni'],
  ['reverse fly', 'Croci inverse'],
  ['rear delt fly', 'Alzate posteriori'],
  ['rear fly', 'Alzate posteriori'],
  ['rear delt raise', 'Alzate posteriori'],
  ['rear lateral raise', 'Alzate posteriori'],
  ['incline fly', 'Croci inclinate'],
  ['decline fly', 'Croci declinate'],
  ['cross-over', 'Croci ai cavi'],
  ['crossover', 'Croci ai cavi'],
  ['fly', 'Croci'],
  ['pullover', 'Pullover'],
  ['push-up', 'Piegamenti'],
  ['pike push up', 'Piegamenti pike'],
  ['pull-up', 'Trazioni'],
  ['chin-up', 'Trazioni supine'],
  ['lat pulldown', 'Lat machine'],
  ['pulldown', 'Lat machine'],
  ['inverted row', 'Rematore inverso'],
  ['upright row', 'Tirate al mento'],
  ['rear delt row', 'Rematore deltoidi posteriori'],
  ['bent over row', 'Rematore'],
  ['seated row', 'Pulley basso'],
  ['t bar row', 'Rematore T-bar'],
  ['row', 'Rematore'],
  ['face pull', 'Face pull'],
  ['shrug', 'Scrollate'],
  ['romanian deadlift', 'Stacco rumeno'],
  ['stiff leg deadlift', 'Stacco a gambe tese'],
  ['sumo deadlift', 'Stacco sumo'],
  ['single leg deadlift', 'Stacco a una gamba'],
  ['deadlift', 'Stacco da terra'],
  ['good morning', 'Good morning'],
  ['hyperextension', 'Hyperextension'],
  ['back extension', 'Hyperextension'],
  ['bulgarian split squat', 'Squat bulgaro'],
  ['split squat', 'Split squat'],
  ['front squat', 'Front squat'],
  ['goblet squat', 'Goblet squat'],
  ['hack squat', 'Hack squat'],
  ['sumo squat', 'Squat sumo'],
  ['jump squat', 'Squat jump'],
  ['full squat', 'Squat'],
  ['squat', 'Squat'],
  ['walking lunge', 'Affondi in camminata'],
  ['rear lunge', 'Affondi indietro'],
  ['reverse lunge', 'Affondi indietro'],
  ['side lunge', 'Affondi laterali'],
  ['lunge', 'Affondi'],
  ['step-up', 'Step-up'],
  ['leg press', 'Leg press'],
  ['leg extension', 'Leg extension'],
  ['lying leg curl', 'Leg curl sdraiato'],
  ['seated leg curl', 'Leg curl seduto'],
  ['leg curl', 'Leg curl'],
  ['hip thrust', 'Hip thrust'],
  ['glute bridge', 'Ponte glutei'],
  ['hip raise', 'Ponte glutei'],
  ['hip adduction', 'Adduttori'],
  ['hip abduction', 'Abduttori'],
  ['adduction', 'Adduttori'],
  ['abduction', 'Abduttori'],
  ['calf raise', 'Calf raise'],
  ['calf press', 'Calf press'],
  ['lateral raise', 'Alzate laterali'],
  ['front raise', 'Alzate frontali'],
  ['y-raise', 'Alzate a Y'],
  ['hammer curl', 'Curl a martello'],
  ['preacher curl', 'Curl alla panca Scott'],
  ['concentration curl', 'Curl di concentrazione'],
  ['reverse curl', 'Curl inverso'],
  ['wrist curl', 'Curl per polsi'],
  ['drag curl', 'Drag curl'],
  ['spider curl', 'Spider curl'],
  ['zottman curl', 'Curl Zottman'],
  ['biceps curl', 'Curl bicipiti'],
  ['bicep curl', 'Curl bicipiti'],
  ['curl', 'Curl'],
  ['lying triceps extension', 'French press'],
  ['skull crusher', 'French press'],
  ['triceps extension', 'Estensioni tricipiti'],
  ['tricep extension', 'Estensioni tricipiti'],
  ['overhead triceps extension', 'Estensioni tricipiti sopra la testa'],
  ['pushdown', 'Push down'],
  ['kickback', 'Kickback'],
  ['triceps dip', 'Dip tricipiti'],
  ['chest dip', 'Dip petto'],
  ['dip', 'Dip'],
  ['hanging leg raise', 'Leg raise alla sbarra'],
  ['leg raise', 'Leg raise'],
  ['russian twist', 'Russian twist'],
  ['mountain climber', 'Mountain climber'],
  ['side plank', 'Plank laterale'],
  ['plank', 'Plank'],
  ['sit-up', 'Sit-up'],
  ['crunch', 'Crunch'],
  ['v-up', 'V-up'],
  ['rollout', 'Rollout'],
  ['power clean', 'Girata al petto'],
  ['hang clean', 'Girata dalla sospensione'],
  ['clean and press', 'Girata e slancio'],
  ['clean', 'Girata'],
  ['snatch', 'Strappo'],
  ['jerk', 'Slancio'],
  ['thruster', 'Thruster'],
  ['swing', 'Swing'],
  ['windmill', 'Windmill'],
  ['burpee', 'Burpee'],
  ['jumping jack', 'Jumping jack'],
  ['stretch', 'Stretching'],
  ['run', 'Corsa'],
  ['walk', 'Camminata'],
  ['farmers walk', 'Farmer walk'],
  ['jump rope', 'Salto della corda'],
  ['push up', 'Piegamenti'],
  ['pull up', 'Trazioni'],
  ['chin up', 'Trazioni supine'],
  ['sit up', 'Sit-up'],
  ['bridge', 'Ponte'],
  ['twist', 'Torsioni'],
  ['rotation', 'Rotazioni'],
  ['toe touch', 'Tocco delle punte'],
  ['jump', 'Salti'],
  ['knee raise', 'Knee raise'],
  ['leg lift', 'Leg raise'],
  ['raise', 'Alzate'],
  ['extension', 'Estensioni'],
  ['pull', 'Tirate'],
  ['lift', 'Sollevamento'],
  ['hold', 'Tenuta isometrica'],
  ['kick', 'Slanci'],
  ['flexion', 'Flessioni'],
  ['circles', 'Circonduzioni'],
  ['bike', 'Bici'],
]
  .map(([en, it]) => [en.split(' '), it])
  .sort((a, b) => b[0].length - a[0].length)

/** modificatori (aggettivi dopo il nome, all'italiana) */
const MOD = {
  incline: 'inclinato',
  decline: 'declinato',
  seated: 'seduto',
  sitted: 'seduto',
  standing: 'in piedi',
  lying: 'sdraiato',
  kneeling: 'in ginocchio',
  prone: 'prono',
  supine: 'supino',
  'one arm': 'a un braccio',
  'single arm': 'a un braccio',
  'one leg': 'a una gamba',
  'single leg': 'a una gamba',
  'two arm': 'a due braccia',
  alternate: 'alternato',
  alternating: 'alternato',
  'wide grip': 'presa larga',
  'wide-grip': 'presa larga',
  'close grip': 'presa stretta',
  'close-grip': 'presa stretta',
  'narrow grip': 'presa stretta',
  'reverse grip': 'presa inversa',
  'reverse-grip': 'presa inversa',
  'neutral grip': 'presa neutra',
  underhand: 'presa supina',
  overhand: 'presa prona',
  'bent over': 'a busto flesso',
  'bent-over': 'a busto flesso',
  overhead: 'sopra la testa',
  side: 'laterale',
  front: 'frontale',
  rear: 'posteriore',
  reverse: 'inverso',
  hanging: 'alla sbarra',
  weighted: 'zavorrato',
  assisted: 'assistito',
  'on exercise ball': 'su fitball',
  'on stability ball': 'su fitball',
  'on bench': 'su panca',
  'on floor': 'a terra',
  floor: 'a terra',
  'with rope': 'con corda',
  rope: 'con corda',
  'v-bar': 'con triangolo',
  'with v-bar': 'con triangolo',
  'with towel': 'con asciugamano',
  'high': 'alto',
  'low': 'basso',
  twisting: 'con torsione',
  'full range of motion': 'completo',
  jump: 'saltato',
  'v. 2': 'v2',
  'v. 3': 'v3',
  'on exercise ball': 'su fitball',
  'exercise ball': 'su fitball',
  'stability ball': 'su fitball',
  'on a bench': 'su panca',
  'on incline bench': 'su panca inclinata',
  'over incline bench': 'su panca inclinata',
  'on bench': 'su panca',
  bench: 'su panca',
  'straight arm': 'a braccia tese',
  'straight leg': 'a gambe tese',
  'straight back': 'a schiena dritta',
  straight: 'a braccia tese',
  'behind head': 'dietro la testa',
  'behind the head': 'dietro la testa',
  'behind neck': 'dietro la nuca',
  wall: 'al muro',
  'against wall': 'al muro',
  'parallel bars': 'alle parallele',
  'on parallel bars': 'alle parallele',
  'on high parallel bars': 'alle parallele',
  'on knees': 'sulle ginocchia',
  knee: 'sulle ginocchia',
  'arm blaster': 'con arm blaster',
  'with arm blaster': 'con arm blaster',
  'rope attachment': 'con corda',
  'with rope attachment': 'con corda',
  'v-bar attachment': 'con triangolo',
  'lat bar': 'con barra lat',
  bar: 'alla sbarra',
  'pull-up bar': 'alla sbarra',
  palms: '',
  'palms down': 'prono',
  'palms up': 'supino',
  'palm up': 'supino',
  arm: '',
  arms: '',
  leg: '',
  legs: '',
  'both arms': 'a due braccia',
  'two legs': 'a due gambe',
  'full': 'completo',
  'half': 'parziale',
  'partial': 'parziale',
  'twisting': 'con torsione',
  'twisted': 'con torsione',
  'cross body': 'incrociato',
  cross: 'incrociato',
  'crossed arms': 'a braccia incrociate',
  'feet elevated': 'piedi rialzati',
  'elevated': 'rialzato',
  'hands elevated': 'mani rialzate',
  'wide': 'larghi',
  narrow: 'stretto',
  close: 'stretto',
  'hip': 'anca',
  'chest': 'petto',
  'shoulder': 'spalla',
  'triceps': 'tricipiti',
  'tricep': 'tricipiti',
  'biceps': 'bicipiti',
  'bicep': 'bicipiti',
  'lat': 'dorsali',
  'hamstring': 'femorali',
  'neck': 'collo',
  'calves': 'polpacci',
  'glute': 'glutei',
  'quads': 'quadricipiti',
  'forward': 'in avanti',
  'backward': 'indietro',
  'lateral': 'laterale',
  'inner': 'interno',
  'outer': 'esterno',
  'upper': 'alto',
  'lower': 'basso',
  'internal': 'interno',
  'external': 'esterno',
  'double': 'doppio',
  'single': 'singolo',
  'one': 'singolo',
  'pov': '',
  '45°': '45°',
  'plyo': 'pliometrico',
  'hands': '',
  'band': 'con elastico',
  'v. 3': 'v3',
}
const MOD_KEYS = Object.keys(MOD)
  .map((k) => [k.split(' '), MOD[k]])
  .sort((a, b) => b[0].length - a[0].length)

/** parole del nome inglese che indicano l'attrezzo (già mostrato a parte) */
const EQUIP_WORDS = [
  ['ez', 'barbell'],
  ['ez-bar'],
  ['olympic', 'barbell'],
  ['barbell'],
  ['dumbbell'],
  ['cable'],
  ['lever'],
  ['smith'],
  ['band'],
  ['kettlebell'],
  ['sled'],
  ['bodyweight'],
  ['machine'],
  ['medicine', 'ball'],
  ['stability', 'ball'],
  ['bosu', 'ball'],
  ['resistance', 'band'],
  ['roller'],
  ['trap', 'bar'],
]
const FILLER = new Set(['the', 'a', 'on', 'with', 'to', 'and', 'of', '(male)', '(female)', 'male', 'female', 'exercise'])

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)

const startsWithAt = (words, i, pat) => pat.every((p, j) => words[i + j] === p)

/**
 * Traduce un nome inglese del dataset in nome da palestra italiana.
 * Ritorna null se restano parole sconosciute (si tiene l'inglese, comune anche nelle palestre italiane).
 */
export function italianName(rawName) {
  const name = rawName
    .toLowerCase()
    .replace(/в°/g, '°')
    .replace(/\s+/g, ' ')
    .trim()
  const words = name.replace(/[()]/g, ' ').split(/[\s,]+/).filter(Boolean)
  // 1) togli attrezzo
  const w = []
  for (let i = 0; i < words.length; ) {
    const eq = EQUIP_WORDS.find((p) => startsWithAt(words, i, p))
    if (eq) {
      i += eq.length
      continue
    }
    w.push(words[i])
    i++
  }
  // 2) movimento principale: frase più lunga presente
  let head = null
  let at = -1
  for (const [pat, it] of HEAD) {
    for (let i = 0; i <= w.length - pat.length; i++) {
      const ok = pat.every((p, j) => w[i + j] === p || w[i + j] === p + 's' || w[i + j] === p + 'es')
      if (ok) {
        head = [pat, it]
        at = i
        break
      }
    }
    if (head) break
  }
  if (!head) return null
  const rest = [...w.slice(0, at), ...w.slice(at + head[0].length)]
  // 3) modificatori
  const mods = []
  for (let i = 0; i < rest.length; ) {
    const m = MOD_KEYS.find(([pat]) => startsWithAt(rest, i, pat))
    if (!m) {
      if (FILLER.has(rest[i])) {
        i++
        continue
      }
      return null
    }
    if (m[1] && !mods.includes(m[1])) mods.push(m[1])
    i += m[0].length
  }
  // accordo al femminile/plurale per i nomi più comuni
  const it = head[1]
  const fem = /^(Panca|Chest press|Distensioni|Croci|Alzate|Estensioni|Trazioni|Scrollate|Tirate|Girata|Camminata|Corsa)/.test(it)
  const plur = /^(Distensioni|Croci|Alzate|Estensioni|Trazioni|Scrollate|Tirate|Affondi|Piegamenti)/.test(it)
  const agree = (m) => {
    if (!/o$/.test(m.split(' ')[0])) return m
    const [first, ...tail] = m.split(' ')
    const base = first.slice(0, -1)
    const end = plur ? (fem ? 'e' : 'i') : fem ? 'a' : 'o'
    return [base + end, ...tail].join(' ')
  }
  const out = [it, ...mods.filter((m) => !it.toLowerCase().includes(m)).map(agree)].join(' ')
  return cap(out.replace(/\s+/g, ' ').trim())
}

export const titleCase = (s) =>
  s
    .replace(/в°/g, '°')
    .split(' ')
    .map((x) => (x.length > 2 || /^[a-z]\.?$/.test(x) === false ? cap(x) : x))
    .join(' ')
