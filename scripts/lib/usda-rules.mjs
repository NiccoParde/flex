// Categoria, emoji e porzioni italiane (LARN/SINU) per gli alimenti USDA tradotti.
// Regole deterministiche: la prima che corrisponde vince, per ciascun attributo.

const P = (s) =>
  s.split(',').map((x) => {
    const [label, g] = x.split(':')
    return { label, g: Number(g) }
  })

/** sezione del file usda-it.txt → [categoria app, emoji di default, porzioni di default] */
const SECTION = {
  Verdure: ['Verdure', '🥬', 'porzione:200'],
  Pesce: ['Pesce', '🐟', 'porzione:150'],
  Frutta: ['Frutta', '🍎', 'frutto:150'],
  Maiale: ['Carne', '🥩', 'porzione:100'],
  Pollame: ['Carne', '🍗', 'porzione:100'],
  Manzo: ['Carne', '🥩', 'porzione:100'],
  'Vitello, agnello, selvaggina': ['Carne', '🥩', 'porzione:100'],
  'Latticini e uova': ['Uova e latticini', '🧀', 'porzione:100'],
  'Frutta secca e semi': ['Frutta secca', '🥜', 'porzione:30'],
  Legumi: ['Legumi', '🫘', 'porzione:150'],
  'Cereali e pasta': ['Cereali', '🌾', 'porzione:80'],
  'Erbe e spezie': ['Condimenti', '🌿', 'cucchiaino:2'],
  'Grassi e condimenti': ['Condimenti', '🫒', 'cucchiaio:10'],
  'Zuppe e brodi': ['Primi', '🍲', 'piatto:250'],
  'Salumi e insaccati': ['Salumi', '🥓', 'porzione:50'],
  'Prodotti da forno': ['Cereali', '🍞', 'porzione:50'],
  'Dolci e zuccheri': ['Dolci', '🍬', 'porzione:30'],
  Bevande: ['Bevande', '🥤', 'bicchiere:200'],
  Snack: ['Snack', '🍿', 'porzione:30'],
}

/** [sezione (regex o null), nome (regex), { cat?, emoji?, por? }] */
const RULES = [
  // ---- verdure
  [/Verdure/, /pomodor|passata|sugo/, { emoji: '🍅' }],
  [/Verdure/, /salsa di pomodoro|purea di pomodoro/, { por: 'porzione:100' }],
  [/Verdure/, /carot/, { emoji: '🥕' }],
  [/Verdure/, /patat|pur[eè]/, { emoji: '🥔' }],
  [/Verdure/, /melanzan/, { emoji: '🍆' }],
  [/Verdure/, /peperoncino|jalape/, { emoji: '🌶️', por: 'peperoncino:15' }],
  [/Verdure/, /peperon|friggitell/, { emoji: '🫑' }],
  [/Verdure/, /mais/, { emoji: '🌽', por: 'porzione:100' }],
  [/Verdure/, /broccol|cavol|cime di rapa|verza|pak choi|crauti/, { emoji: '🥦' }],
  [/Verdure/, /funghi|finferli|spugnole/, { emoji: '🍄' }],
  [/Verdure/, /cipoll|scalogn|porr/, { emoji: '🧅' }],
  [/Verdure/, /aglio/, { emoji: '🧄' }],
  [/Verdure/, /zucchin|cetriol/, { emoji: '🥒' }],
  [/Verdure/, /zucca/, { emoji: '🎃' }],
  [/Verdure/, /pisell|fave|fagiolini|taccole/, { emoji: '🫛' }],
  [/Verdure/, /erba cipollina|coriandolo|germogli/, { emoji: '🌿', por: 'cucchiaio:5' }],
  [/Verdure/, /zenzero/, { emoji: '🫚' }],
  [/Verdure/, /lattuga|valerianella|rucola|indivia|radicchio/, { por: 'porzione:80' }],
  // ---- pesce
  [/Pesce/, /gamber/, { emoji: '🦐' }],
  [/Pesce/, /astice/, { emoji: '🦞' }],
  [/Pesce/, /granch/, { emoji: '🦀' }],
  [/Pesce/, /polpo/, { emoji: '🐙' }],
  [/Pesce/, /calamar/, { emoji: '🦑' }],
  [/Pesce/, /cozze|vongole|ostriche|capesante|lumache/, { emoji: '🦪' }],
  [/Pesce/, /tonno.*(naturale|olio)/, { por: 'scatoletta:80' }],
  [/Pesce/, /acciughe sott'olio/, { por: 'porzione:20' }],
  [/Pesce/, /sardine/, { por: 'scatoletta:90' }],
  [/Pesce/, /salato|affumicato/, { por: 'porzione:50' }],
  // ---- frutta
  [/Frutta$/, /banan|platano/, { emoji: '🍌' }],
  [/Frutta$/, /aranc|mandarin|clementin|kumquat/, { emoji: '🍊' }],
  [/Frutta$/, /limon|lime/, { emoji: '🍋' }],
  [/Frutta$/, /fragol/, { emoji: '🍓' }],
  [/Frutta$/, /anguria/, { emoji: '🍉', por: 'fetta:300' }],
  [/Frutta$/, /melone/, { emoji: '🍈', por: 'fetta:200' }],
  [/Frutta$/, /uva/, { emoji: '🍇' }],
  [/Frutta$/, /pesch|nettarin|albicocc/, { emoji: '🍑' }],
  [/Frutta$/, /ciliegi|amarene/, { emoji: '🍒' }],
  [/Frutta$/, /pere|pera/, { emoji: '🍐' }],
  [/Frutta$/, /ananas/, { emoji: '🍍' }],
  [/Frutta$/, /kiwi/, { emoji: '🥝', por: 'kiwi:80' }],
  [/Frutta$/, /mango|papaya/, { emoji: '🥭' }],
  [/Frutta$/, /avocado/, { emoji: '🥑', por: 'mezzo avocado:70' }],
  [/Frutta$/, /mirtill|more|lampon|ribes|uva spina|gelsi/, { emoji: '🫐', por: 'porzione:125' }],
  [/Frutta$/, /olive/, { emoji: '🫒', por: '10 olive:30' }],
  [/Frutta$/, /succo/, { emoji: '🧃', por: 'bicchiere:200' }],
  [/Frutta$/, /secch|datteri/, { por: 'porzione:30' }],
  // ---- carne
  [/Pollame/, /anatra|oca|faraona|fagiano|quaglia|struzzo/, { emoji: '🍖' }],
  [/Maiale|Manzo|Vitello/, /bacon|pancetta|lardo/, { emoji: '🥓', por: 'porzione:30' }],
  [/Manzo/, /hamburger/, { emoji: '🍔', por: 'hamburger:120' }],
  [/Pollame/, /fegat|paté/, { por: 'porzione:50' }],
  // ---- latticini e uova
  [/Latticini/, /albume in polvere/, { por: 'cucchiaio:10' }],
  [/Latticini/, /albume/, { por: 'albume:33' }],
  [/Latticini/, /uova di quaglia/, { por: 'uovo:9' }],
  [/Latticini/, /uovo d'anatra/, { por: 'uovo:70' }],
  [/Latticini/, /uovo d'oca/, { por: 'uovo:145' }],
  [/Latticini/, /uov|albume|tuorlo/, { emoji: '🥚', por: 'uovo:50,2 uova:100' }],
  [/Latticini/, /burro/, { emoji: '🧈', por: 'porzione:10' }],
  [/Latticini/, /yogurt/, { emoji: '🥛', por: 'vasetto:125' }],
  [/Latticini/, /latte in polvere|proteine|siero di latte in polvere/, { emoji: '💪', por: 'misurino:30' }],
  [/Latticini/, /latte condensato/, { emoji: '🥛', por: 'cucchiaio:20' }],
  [/Latticini/, /panna/, { emoji: '🥛', por: 'cucchiaio:15' }],
  [/Latticini/, /grattugiat/, { por: 'cucchiaio:10' }],
  // formaggi freschi prima del latte: "Mozzarella di latte intero" non è una bevanda
  [/Latticini/, /mozzarella|ricotta|fiocchi|caprino|primo sale|feta|spalmabile|cremoso/, { emoji: '🧀', por: 'porzione:100' }],
  [/Latticini/, /^(latte|latticello|siero)/, { emoji: '🥛', por: 'bicchiere:200' }],
  [/Latticini/, /./, { por: 'porzione:50' }],
  // ---- frutta secca
  [/Frutta secca/, /cocco/, { emoji: '🥥' }],
  [/Frutta secca/, /latte di cocco/, { por: 'porzione:100' }],
  [/Frutta secca/, /acqua di cocco/, { por: 'bicchiere:200' }],
  [/Frutta secca/, /castagne/, { emoji: '🌰', por: 'porzione:100' }],
  [/Frutta secca/, /mandorl|nocciol|pistacch|anacard|noci|pinoli|macadamia/, { emoji: '🌰' }],
  [/Frutta secca/, /semi/, { emoji: '🌻', por: 'cucchiaio:10' }],
  [/Frutta secca/, /burro|tahina/, { por: 'cucchiaio:15' }],
  // ---- legumi
  [/Legumi/, /^(?!.*less).*(secch|secca)|lenticchie rosse/, { por: 'porzione:50' }],
  [/Legumi/, /burro di arachidi/, { emoji: '🥜', por: 'cucchiaio:15' }],
  [/Legumi/, /arachidi/, { emoji: '🥜', por: 'porzione:30' }],
  [/Legumi/, /tofu|tempeh|natto/, { emoji: '🧈', por: 'porzione:100' }],
  [/Legumi/, /soia tostata/, { por: 'porzione:30' }],
  [/Legumi/, /miso/, { por: 'cucchiaio:18' }],
  [/Legumi/, /bevanda di soia/, { emoji: '🥛', por: 'bicchiere:200' }],
  [/Legumi/, /proteine/, { emoji: '💪', por: 'misurino:30' }],
  [/Legumi/, /farina/, { emoji: '🌾', por: 'porzione:50' }],
  [/Legumi/, /hummus|falafel/, { emoji: '🧆', por: 'porzione:50' }],
  // ---- cereali e pasta
  [/Cereali/, /noodles|soba|somen|spaghetti di riso/, { emoji: '🍜' }],
  [/Cereali/, /pasta|spaghetti|soba|somen|noodles/, { emoji: '🍝' }],
  [/Cereali/, /riso/, { emoji: '🍚' }],
  [/Cereali/, /mais|polenta/, { emoji: '🌽' }],
  [/Cereali/, /cott[oaie]|fritti/, { por: 'porzione:180' }],
  [/Cereali/, /farina|amido|crusca|germe|glutine|semola/, { por: 'cucchiaio:10,porzione:100' }],
  [/Cereali/, /fiocchi d'avena|granola|crema di frumento/, { emoji: '🥣', por: 'porzione:40' }],
  [/Cereali/, /soffiat/, { emoji: '🥣', por: 'porzione:30' }],
  // ---- spezie
  [/Erbe/, /pepe|noce moscata|chiodi|zafferano/, { emoji: '🧂', por: 'pizzico:0.5,cucchiaino:2' }],
  [/Erbe/, /fresc|basilico|rosmarino|menta|aneto/, { emoji: '🌿', por: 'foglie:3,cucchiaio:5' }],
  [/Erbe/, /aceto/, { emoji: '🫙' }],
  [/Erbe/, /sale/, { emoji: '🧂' }],
  [/Erbe/, /vaniglia/, { por: 'cucchiaino:4' }],
  [/Erbe/, /rafano/, { por: 'cucchiaio:15' }],
  // ---- grassi e condimenti
  [/Grassi/, /strutto|sego|grasso|margarina/, { emoji: '🧈' }],
  [/Grassi/, /olio|strutto|sego|grasso|margarina/, { emoji: '🫒', por: 'cucchiaio:10,cucchiaino:5' }],
  [/Grassi/, /sugo|marinara/, { emoji: '🍅', por: 'porzione:100' }],
  [/Grassi/, /pesto/, { emoji: '🌿', por: 'porzione:30' }],
  [/Grassi/, /pizza/, { emoji: '🍕', por: 'porzione:80' }],
  [/Grassi/, /salsa|condimento|preparato/, { emoji: '🫙', por: 'cucchiaio:15' }],
  // ---- zuppe
  [/Zuppe/, /dado/, { emoji: '🧂', por: 'dado:10' }],
  [/Zuppe/, /brodo/, { por: 'tazza:250' }],
  // ---- salumi
  [/Salumi/, /würstel|bratwurst|kielbasa|salsiccia/, { emoji: '🌭' }],
  [/Salumi/, /würstel/, { por: 'würstel:50' }],
  [/Salumi/, /salsiccia|bratwurst|kielbasa|chorizo/, { por: 'porzione:100' }],
  [/Salumi/, /paté/, { emoji: '🫙', por: 'porzione:30' }],
  [/Salumi/, /pollo|tacchino|roast beef|pastrami/, { emoji: '🍗' }],
  // ---- forno
  [/forno/, /croissant/, { emoji: '🥐', por: 'cornetto:60' }],
  [/forno/, /bagel/, { emoji: '🥯', por: 'bagel:100' }],
  [/forno/, /pita|naan|chapati|pane azzimo/, { emoji: '🫓' }],
  [/forno/, /pita/, { por: 'pita:60' }],
  [/forno/, /naan/, { por: 'naan:90' }],
  [/forno/, /chapati/, { por: 'chapati:40' }],
  [/forno/, /^pan[ei] |^pane$|pancarr|pumpernickel|focaccia/, { emoji: '🍞', por: 'fetta:30,porzione:50' }],
  [/forno/, /panino|rosetta/, { emoji: '🍞', por: 'panino:60' }],
  [/forno/, /pangrattato|crostini|croutons/, { por: 'cucchiaio:10,porzione:15' }],
  [/forno/, /cracker|knäckebrot/, { emoji: '🍘', por: 'pacchetto:25' }],
  [/forno/, /biscott|savoiardi|wafer|frolla/, { cat: 'Dolci', emoji: '🍪', por: 'biscotto:10,porzione:30' }],
  [/forno/, /krapfen|ciambella|bign/, { cat: 'Dolci', emoji: '🍩', por: 'pezzo:70' }],
  [/forno/, /muffin/, { cat: 'Dolci', emoji: '🧁', por: 'muffin:110' }],
  [/forno/, /torta|brownies|pan di spagna|strudel/, { cat: 'Dolci', emoji: '🍰', por: 'fetta:100' }],
  [/forno/, /sfoglia|girella/, { cat: 'Dolci', emoji: '🥐', por: 'pezzo:80' }],
  [/forno/, /pancake/, { cat: 'Dolci', emoji: '🥞', por: 'pancake:40' }],
  [/forno/, /cialda/, { cat: 'Dolci', emoji: '🍦', por: 'cono:12' }],
  [/forno/, /lievito|bicarbonato/, { emoji: '🧂', por: 'cucchiaino:4' }],
  [/forno/, /pasta fillo|brisée/, { por: 'porzione:30' }],
  // ---- dolci
  [/Dolci/, /cioccolat/, { emoji: '🍫', por: 'quadretto:5,porzione:30' }],
  [/Dolci/, /caramell|mou/, { emoji: '🍬', por: 'caramella:5' }],
  [/Dolci/, /gomma/, { por: 'gomma:2' }],
  [/Dolci/, /budino|crème caramel/, { emoji: '🍮', por: 'vasetto:125' }],
  [/Dolci/, /gelatina di frutta$/, { emoji: '🍮', por: 'porzione:100' }],
  [/Dolci/, /gelato/, { emoji: '🍨', por: 'coppetta:100' }],
  [/Dolci/, /marmellata|confettura|gelatina/, { emoji: '🍓', por: 'cucchiaino:10,porzione:20' }],
  [/Dolci/, /miele|sciroppo/, { emoji: '🍯', por: 'cucchiaino:7,cucchiaio:20' }],
  [/Dolci/, /zucchero|fruttosio/, { emoji: '🍬', por: 'cucchiaino:5' }],
  [/Dolci/, /saccarina/, { por: 'bustina:1' }],
  [/Dolci/, /cacao/, { emoji: '🍫', por: 'cucchiaino:5' }],
  [/Dolci/, /crema spalmabile/, { emoji: '🍫', por: 'cucchiaino:10,porzione:15' }],
  [/Dolci/, /marshmallow/, { por: 'porzione:20' }],
  // ---- bevande
  [/Bevande/, /caffè solubile/, { por: 'cucchiaino:2' }],
  [/Bevande/, /caffè/, { emoji: '☕', por: 'tazza:150' }],
  [/Bevande/, /tè|tisana/, { emoji: '🍵', por: 'tazza:250' }],
  [/Bevande/, /acqua minerale/, { emoji: '💧', por: 'bicchiere:200,bottiglietta:500' }],
  [/Bevande/, /birra/, { emoji: '🍺', por: 'piccola:200,lattina:330,media:400' }],
  [/Bevande/, /vino bianco|chardonnay|pinot grigio|sauvignon|riesling|gewürz|moscato/, { emoji: '🥂', por: 'bicchiere:125' }],
  [/Bevande/, /vino|sangiovese|barbera|pinot nero|cabernet|merlot|syrah/, { emoji: '🍷', por: 'bicchiere:125' }],
  [/Bevande/, /dessert/, { emoji: '🍷', por: 'bicchierino:75' }],
  [/Bevande/, /superalcolico|vodka|rum|whisky|liquore/, { emoji: '🥃', por: 'bicchierino:40' }],
  [/Bevande/, /sakè/, { emoji: '🍶', por: 'bicchierino:60' }],
  [/Bevande/, /bevanda di (mandorla|riso)|bevanda al cocco/, { emoji: '🥛', por: 'bicchiere:200' }],
  [/Bevande/, /preparato per cioccolata|cacao solubile/, { por: 'cucchiaio:10' }],
  [/Bevande/, /cioccolata|cacao/, { emoji: '☕', por: 'tazza:250' }],
  [/Bevande/, /proteine/, { emoji: '💪', por: 'misurino:30' }],
  [/Bevande/, /energy/, { emoji: '⚡', por: 'lattina:250' }],
  [/Bevande/, /cola|aranciata|gassosa|ginger|tonica|soda|limonata|bevanda/, { por: 'lattina:330,bicchiere:200' }],
  [/Bevande/, /hard lemonade/, { por: 'bottiglia:330' }],
  // ---- snack
  [/Snack/, /popcorn/, { emoji: '🍿' }],
  [/Snack/, /pretzel|salatini/, { emoji: '🥨' }],
  [/Snack/, /patatine|snack di mais/, { emoji: '🥔', por: 'pacchetto:25' }],
  [/Snack/, /gallette/, { emoji: '🍘', por: 'galletta:8' }],
  [/Snack/, /barretta/, { emoji: '🍫', por: 'barretta:25' }],
  [/Snack/, /chips di banana/, { emoji: '🍌' }],
]

export function usdaDefaults(section, name) {
  const [cat0, emo0, por0] = SECTION[section] ?? ['Altro', '🍽️', 'porzione:100']
  const n = name.toLowerCase()
  let cat, emoji, por
  for (const [sec, re, v] of RULES) {
    if (sec && !sec.test(section)) continue
    if (!re.test(n)) continue
    cat ??= v.cat
    emoji ??= v.emoji
    por ??= v.por
    if (cat && emoji && por) break
  }
  return { category: cat ?? cat0, emoji: emoji ?? emo0, portions: P(por ?? por0) }
}
