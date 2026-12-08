/**
 * Categorie alimentari e classificatore deterministico (nessuna IA).
 * Ogni alimento ha UNA categoria; l'icona è della categoria, non del singolo cibo.
 * Senza dipendenze (solo sintassi cancellabile): usato dall'app e dagli script Node di build.
 */

export const CATS = [
  { id: 'frutta', label: 'Frutta' },
  { id: 'verdura', label: 'Verdura e ortaggi' },
  { id: 'legumi', label: 'Legumi e soia' },
  { id: 'pasta', label: 'Pasta e riso' },
  { id: 'cereali', label: 'Cereali e farine' },
  { id: 'pane', label: 'Pane e forno' },
  { id: 'carne', label: 'Carne' },
  { id: 'pollame', label: 'Pollo e tacchino' },
  { id: 'salumi', label: 'Salumi' },
  { id: 'pesce', label: 'Pesce e frutti di mare' },
  { id: 'uova', label: 'Uova' },
  { id: 'latte', label: 'Latte e yogurt' },
  { id: 'formaggi', label: 'Formaggi' },
  { id: 'dolci', label: 'Dolci e torte' },
  { id: 'biscotti', label: 'Biscotti e merendine' },
  { id: 'cioccolato', label: 'Cioccolato e caramelle' },
  { id: 'gelato', label: 'Gelati' },
  { id: 'snack', label: 'Snack salati' },
  { id: 'secca', label: 'Frutta secca e semi' },
  { id: 'oli', label: 'Oli e burro' },
  { id: 'salse', label: 'Salse e spezie' },
  { id: 'miele', label: 'Zucchero e marmellate' },
  { id: 'piatti', label: 'Piatti pronti' },
  { id: 'zuppe', label: 'Zuppe e brodi' },
  { id: 'insalate', label: 'Insalate' },
  { id: 'pizza', label: 'Pizza' },
  { id: 'panini', label: 'Panini e street food' },
  { id: 'acqua', label: 'Acqua' },
  { id: 'caffe', label: 'Caffè e tè' },
  { id: 'bibite', label: 'Bibite e succhi' },
  { id: 'birra', label: 'Birra' },
  { id: 'vino', label: 'Vino e spumanti' },
  { id: 'spirits', label: 'Liquori e cocktail' },
  { id: 'integratori', label: 'Integratori' },
  { id: 'altro', label: 'Altro' },
] as const

export type CatId = (typeof CATS)[number]['id']
export const CAT_IDS = new Set<string>(CATS.map((c) => c.id))

/** "Frutta" → frutta, "Uova e latticini" → latte … : etichette della prima versione del database */
const LEGACY: Record<string, CatId> = {
  frutta: 'frutta',
  verdure: 'verdura',
  legumi: 'legumi',
  cereali: 'cereali',
  carne: 'carne',
  pesce: 'pesce',
  salumi: 'salumi',
  dolci: 'dolci',
  bevande: 'bibite',
  condimenti: 'salse',
  'frutta secca': 'secca',
  'uova e latticini': 'latte',
  primi: 'piatti',
  piatti: 'piatti',
  snack: 'snack',
  integratori: 'integratori',
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’`]/g, "'")

// L'ordine conta: le regole più specifiche stanno per prime.
const RULES: [CatId, RegExp][] = [
  ['integratori', /proteine (in polvere|whey|isolate)|\bwhey|caseina|creatina|\bbcaa|aminoacid|integrator|barretta proteic|protein bar|maltodestrin|\bgainer|pre.?workout|multivitamin|\bomega ?3 capsule/],
  ['pesce', /pesce latte|persico|pesce persico/],
  ['salse', /aceto|noce moscata|curry in polvere|dragoncello|salsa di soia|soy sauce|\btahini/],
  ['carne', /hamburger di|burger di|macinato|polpette? di (manzo|carne)/],
  ['zuppe', /zupp|minestr|brodo|vellutat|\bpassato di|crema di (verdur|legum|pomodor|funghi|zucca|piselli|ceci)|ribollita|pasta e (fagioli|ceci)|bisque|gazpacho|consomm|miso soup|\bsoup\b|\bbroth\b/],
  ['insalate', /insalat|caprese|insalatona|\bpoke\b|tabbouleh|\bsalad\b/],
  ['miele', /^(miele|marmellat|confettur|sciroppo|zucchero|zuccheri|dolcificant|stevia|melassa|fruttosio|eritritolo|agave|composta di|honey|jam)/],
  ['latte', /bevanda (di|a base di|vegetale|al(la)? (soia|avena|mandorla|riso|cocco))|latte (di|vegetale) |latte (di )?(soia|avena|mandorla|riso|cocco)|panna (da|spray|montata|fresca|liquida|vegetale)|\bsoya|soy milk|oat milk|almond milk/],
  ['acqua', /^acqua\b|^water\b|\bacqua (minerale|frizzante|gassata|naturale|tonica|di cocco)/],
  ['spirits', /liquor|(?<!cacao )\bamaro\b|\bamari\b|superalcolic|grappa|whisk|vodka|\brum\b|\bgin\b|tequila|cognac|brandy|sambuca|limoncello|aperol|campari|spritz|cocktail|\bmartini|distillat|liqueur|vermouth|baileys|amaretto|\bmojito|\bnegroni|\bnocino|\bmirto|\bsoju/],
  ['caffe', /\bcaffe\b|caffellatte|caffelatte|\bespresso|cappuccino|macchiato|\bte\b|\bthe\b|\btea\b|tisana|infuso|camomilla|orzo solubile|ginseng|\bcoffee|\bmoka\b/],
  ['gelato', /\bgelat[oi]\b|gelateria|sorbett|ghiacciol|ice.?cream|semifredd|\bmagnum|\bsundae|frozen yogurt|\bgranita|cialda per gelato/],
  ['birra', /\bbirr|\bbeer\b|\blager\b|\bstout\b|\bipa\b/],
  ['vino', /\bvin[oi]\b|prosecco|spumante|champagne|lambrusco|chianti|barolo|barbera|merlot|chardonnay|\bwine\b|sangiovese|vermentino|\brosato|pinot|cabernet|riesling|sauvignon|moscato|\bsherry|\bmarsala|\bfranciacorta|\bnebbiolo|\bprimitivo|\bnegroamaro|gewurztraminer|\bsyrah|shiraz|zinfandel|grenache|malbec|tempranillo|\bpassito|\bbrunello|\bamarone/],
  ['bibite', /\bcoca\b|\bcola\b|pepsi|\bfanta\b|sprite|aranciata|limonata|chinotto|gazzosa|bibita|\bsoda\b|^succo|^spremuta|^nettare|\benergy|red bull|monster|gatorade|powerade|isotonic|sport drink|smoothie|centrifugat|\btonic|ginger (beer|ale)|ice tea|estathe|bevanda|\bkombucha|frullato|orzata|\bdrink\b|\bjuice|\bsoft drink|\blemonade/],
  ['pizza', /^(pizz(?!occher)|calzone|pinsa|farinata)|\bpizza (al|margherita|margarita|marinara|napoletana)/],
  ['panini', /\bpanin|\bburger\b|\bhamburger|cheeseburger|kebab|\bwrap\b|tramezzin|\btoast\b|hot.?dog|piadin|\btacos?\b|burrito|sandwich|arancin|suppl[iì]|falafel|crocchett|\bnuggets?\b|fish and chips|\bfajita|\bquesadilla|\bgyros?\b/],
  ['piatti', /lasagn|cannelloni|ravioli|tortellin|tortelli|risott|cacio e pepe|carbonara|amatriciana|\bragu|bolognese|arrabbiat|puttanesca|parmigiana|polpett|cotolett|scaloppin|saltimbocca|frittata|omelette|tortino|sformato|involtin|ossobuco|vitello tonnato|fritto misto|paella|\bcurry\b|\bsushi|nigiri|\bmaki\b|pad thai|\bchili\b|moussaka|piatto pronto|ready meal|pure di patate|patate (fritte|al forno|arrosto|lesse)|patatine fritte|french fries|\bfritt[oi]\b.*(misto)|pasta (al|alla|allo|con|ai|alle|agli|in|e) |riso (al|alla|con|ai|alle|in) |spaghetti (al|alla|ai|alle|cac|con)|penne (al|alla|all)|\bpesto\b.*pasta|\bgnocchi (al|alla|ai)|\bcouscous (con|alle|ai)|\bstufato di|\bpolpo (alla|in)|\bbaccala (alla|in|mantecato)|\bcalamari (fritt|ripien)|\bmelanzane (alla|ripien)|\bpeperoni ripien|\bverdure (grigliate|gratinate|ripiene)|\bminestrone/],
  ['verdura', /patate dolci|patata dolce|mais dolce|peperoncin|\brucola|cavolo riccio|\bfunghi\b/],
  ['dolci', /tiramis|panettone|pandoro|colomba|\btort[ae]\b|cheesecake|cannol|\bsfogliatell|\bbaba\b|pasticc|crema (pasticcera|catalana)|budino|panna cotta|\bmousse|strudel|\bcornett[oi]|croissant|brioche|krapfen|bomboloni?|ciambell|donut|muffin|brownie|pancake|waffle|frittelle|crepes|\bcrepe|castagnaccio|zeppol|\bcenci|chiacchier|torrone|panforte|\bbigne|profiterol|macaron|zabaione|zuccotto|(?<!acqua )\bdolce\b|\bdolci\b|\bdessert|pasta frolla|creme caramel|\bpie\b|pudding|danish|\bgelatina\b|\bpastiera|\bsbrisolona|\bcrostata|\bamaretti|\bbab[aà]\b|\bcake\b|\bcupcake|\bfrollin[oi] ripien|\bcobbler/],
  ['biscotti', /biscott|\bfrollin|wafer|merendin|plumcake|pan di stelle|\boreo|\bcookie|savoiardi|cantucci|\bamaretti|baci di dama|krumiri|tegolin|\bcrackers? dolc|barretta (ai |di |d')?(cereali|avena|muesli|frutta)|\bgranola bar|cereali (soffiati )?(al cioccolato|glassati)|\bcereal bar/],
  ['snack', /popcorn|\bpatatin|\bchips\b|pretzel/],
  ['cioccolato', /cioccolat|\bcacao|nutella|crema (spalmabile|alle nocciole|gianduia)|gianduia|\bcaramell(e|a|o)\b|\bcandy|gommos|liquirizia|zucchero filato|marshmallow|\bpralin|\bbaci\b|\bconfett|chewing|gomme da masticare|\bmentine|bonbon|cioccolatin|\bkinder|\bferrero|\bsnickers|\bmars\b|\bbounty|\btwix|\bm&m|\bchocolate|\bsweets\b|\bcaramel|\blollipop|\blecca/],
  ['integratori', /\bbarretta\b/],
  ['salumi', /affettat|prosciutt|\bsalam[ei]\b|\bsalami\b|bresaol|mortadell|\bspeck|pancett|guanciale|\bcoppa\b|\bnduja|\blardo|wurstel|wuerstel|salsicc|cotechino|zampone|\bbacon\b|soppressat|capocollo|culatello|porchetta|finocchiona|kielbasa|bratwurst|chorizo|pastrami|pepperoni|salumi|luncheon|\bpate\b|foie gras|\blardons|\bhot dog|fesa di tacchino|\bham\b|\bsausage/],
  ['formaggi', /formagg|edamer|mozzarell|parmigian|\bgrana\b|pecorin|ricott|gorgonzol|mascarpon|provol|scamorz|fontina|asiago|taleggio|stracchin|crescenza|burrata|emmental|gouda|\bbrie\b|camembert|cheddar|\bedam\b|\bfeta\b|philadelphia|caprino|robiola|stracciatell|\bcacio\b|quartirolo|montasio|\bswiss cheese|cottage|fiocchi di latte|halloumi|paneer|sottilett|galbanino|bel paese|creme fraiche|\bquark|primosale|caciocavallo|\bcheese|\bgruyere|\broquefort|\bgrana padano|\bpecorino|\bmanchego|\bparmesan|\bmonterey|\bcolby|\bprovolone|\bmuenster|\bneufchatel|\bfromage/],
  ['snack', /patatin|\bchips|popcorn|\bsnack|salatini|\bpuffs?\b|cheetos|doritos|pringles|\bnachos|pellicce|soffiat|pretzel|\btarall|\bcorn snack|\bcracker/],
  ['pane', /\bpane\b|\bpani\b|baguette|\bfilone|grissin|crackers?\b|fett[ae] biscottat|focacc|ciabatt|michett|rosett|pancarr|bauletto|schiacciat|bruschett|crostini|bagel|\bpita\b|tortilla|\bwasa\b|gallett[ae]|pangrattato|pan grattato|pasta (brisee|fillo|phyllo|sfoglia)|sfoglia|\bbread\b|\bbun\b|\broll\b|\bpanbrioche|\bpan carr|\bmatzo|\bcrisp ?bread|\bpiadina? vuot|\blievito|\bimpasto/],
  ['pasta', /\bpast[ae]\b|spaghett|\bpenne|fusill|rigaton|maccheron|linguin|farfall|tagliatell|pappardell|fettuccin|bucatin|paccheri|orecchiett|trofie|gnocch|cous ?cous|\bris[oi]\b|basmati|carnaroli|arborio|vialone|noodle|spaetzle|vermicell|tortiglion|canneroni|conchigli|pastin[ae]\b|fregola|\brice\b|\bpasta\b|\bmacaroni/],
  ['uova', /\buov[ao]\b|\buova\b|\balbume|\btuorlo|\bovetto|\begg\b|\beggs\b|\bomelette|\bfrittata/],
  ['latte', /\blatte\b|yogurt|yoghurt|\bkefir|\bskyr|\bpanna\b|crema di latte|latticini|\bcondensato|besciamella|panna acida|\bgreco\b|\bwhipped cream|\bcream\b|\bmilk\b|\bbuttermilk|\bsiero\b|\bkefir/],
  ['oli', /(?<!sott')\bolio|\bburro\b(?! di (arachidi|mandorle|anacardi|noci|nocciol))|margarina|strutto|\bghee|\bgrasso\b|\boil\b|\bbutter\b|\bshortening/],
  ['secca', /\bmandorl|\bnoce\b|\bnoci\b|\bnocciol|\bpistacch|anacardi|\barachid|noccioline|\bpinoli|\bsemi\b|\bsemi di|\bcastagn|\bdatteri|\buvetta|fichi secchi|prugne secche|frutta secca|frutta (essiccata|disidratata)|albicocche secche|mirtilli secchi|\bgoji|\bcocco\b|noci (pecan|brasile|macadamia)|burro di (arachidi|mandorle|anacardi|noci|nocciol)|crema di (mandorle|arachidi)|\bchia\b|\blino\b|sesamo|\bpapavero|girasole|\bcanapa|\bpecan|macadamia|\bnuts?\b|\bpeanut|\balmond|\bwalnut|\bcashew|\bsesame|\bflaxseed|\braisins?\b|\bdates?\b|\bcoconut/],
  ['legumi', /\blegum|\bcec[ie]\b|\bfagiol|lenticch|\bpisell|\bfav[ae]\b|\bsoia\b|\btofu|\btempeh|\bseitan|edamame|hummus|cicerchi|\broveja|\blupin|borlott|cannellin|\bbeans?\b|chickpea|\blentil|\bpeas\b|farina di ceci|\bsoy\b|\bsoybean|\bnatto/],
  ['cereali', /\bcereal|\bfarin|fiocchi d'|fiocchi di|\bavena\b|\bmuesli|\bgranola|corn ?flakes|kellogg|special k|\bcrusca|germe di grano|\bamido|\bfecola|maizena|\bpolenta|\bsemola|\borzo\b|\bfarro\b|quinoa|bulgur|amaranto|\bmiglio\b|\bgrano\b|\bsegale|\bmais\b|frumento|kamut|\bspelta|\bsorgo|\bteff|saraceno|\boat\b|\boats\b|\bwheat|\bbarley|\brye\b|\bcorn\b|\bcornmeal|\bcouscous|\bbicarbonato/],
  ['salse', /ketchup|maionese|mayonnaise|senape|\bsals[ae]|\bsugo|^pesto|^sale\b|^sali\b|\bsale (fino|grosso|marino|iodato|rosa)|\bsalamoia|^pepe\b|\bpepe (nero|bianco|rosa|in polvere)|spezi|paprik|curcuma|cannella|origano|basilico|prezzemolo|rosmarino|\btimo\b|salvia|chiod[io] di garofano|zenzero in polvere|dado|erbe aromatiche|\berbe\b|aglio in polvere|peperoncino|tabasco|worcestershire|wasabi|passata|polpa di pomodoro|concentrato di pomodoro|\bcapperi|\bsauce\b|\bsalt\b|\bpepper\b|\bmustard|\bvinaigrette|\bdressing|\bcondiment|\balloro|\baneto|\bmenta\b|\bnoce moscata|\bzafferano|\bcumino|\bcoriandolo|\bfinocchietto|\bcurry in polvere|\bvanill|\blievito|\bbicarbonato|\bgelatina in fogli|\bagar\b|\bpectin/],
  ['pollame', /\bpoll[oi]\b|\btacchin|\banatr|\boca\b|faraon|\bquagli|piccion|\bcappone|\bgallin|petto di (pollo|tacchino)|cosc[ei]a? di poll|\bali di poll|\bwings|\bturkey|\bchicken|\bgalline|\bstruzzo|\bfagiano|\bpollast|\bcosciotti? di/],
  ['pesce', /\bpesce|\bsalmon|\btonno|merluzz|baccal[aà]|stoccafiss|acciug|\balic[ie]\b|sardin|sgombr|\btrot[ae]|\borata|branzin|spigola|sogliol|palamit|\bspada\b|dentice|cernia|trigli|nasello|platessa|halibut|merlano|\baringa|\bcarpa|persico|siluro|anguill|calamar|\bseppi|\bpolp[oi]\b|gamber|\bscamp|mazzancoll|aragost|astice|granchi|\bcozz|vongol|ostric|capesant|molluschi|crostace|frutti di mare|surimi|bastoncini di pesce|caviale|tilapia|pangasio|\bcod\b|shrimp|lobster|\bcrab\b|oyster|\bclam|mussel|squid|octopus|scorfano|\blucci[oi]|sarag|squal|canestrell|latterin|\bfish\b|\bseafood|\bmahi|\bpollock|\bcatfish|\bbass\b|\bcarp\b|\bperch\b|\bherring|\bmackerel|\bsturgeon|\bsmelt|\bwhiting|\bflounder|\bsnapper|\bgrouper|\bhaddock|\bswordfish|\bbonito|\bcrayfish|\bnova\b|\blox\b|\bturbot|\bpike\b/],
  ['carne', /\bmanzo|\bvitell|\bmaial|\bsuin|\bagnell|\bcapretto|\bmontone|\bcavallo|\bcarne\b|bistecc|\bfilett|\bfettina|\bcostol|\bcostat|\blonza|\bcarre\b|\bconiglio|\blepre|cinghial|\bcervo|\balce\b|\bbisonte|selvaggina|\bfegato|\brene\b|\breni\b|\bcuore\b|\btrippa|\blingua|\bbeef|\bpork|\blamb\b|\bsteak|\bveal|giblet|interiora|cervella|\bstinco|\bcodino|\bfesa\b|\bgirello|\bscamone|entrecote|\brump|tagliata|\bgoat|\bvenison|\brabbit|\bmutton|\bhorse|\bcaribou|\bantilope|\bcoda di bue|\bbue\b|\bpolpa di (manzo|maiale|vitello)|\bspalla\b|\bcoscia\b|spezzatin|\bpancetta di|\bghianda|\bmidollo|\bpiedino|\bosso\b|\bossa\b/],
  ['frutta', /\bmel[ae]\b|\bmele\b|\bper[ae]\b|\bpere\b|banan|\baranci[ae]\b|\baranc[ei]\b|mandarin|clementin|\blimon|pompelm|\bcedr|bergamott|fragol|lampon|mirtill|\bmore\b|ribes|cilieg|amaren|visciol|\bpesch|nettarin|albicocc|susin|\bprugn|\buva\b|\buve\b|\bfich[ei]\b|\bcach[ie]\b|\bkaki|melagran|\bkiwi|ananas|\bmang[oh]|papaia|avocado|melone|cocomer|anguria|passion|maracuj|guava|litchi|nespol|\bfrutta\b|macedonia|frutti di bosco|frutti rossi|\bpomelo|dragon fruit|pitaya|pitahaya|durian|rabarbaro|corbezzol|\bsorb[ae]\b|giuggiol|cotogn|carambola|\bapples?\b|\bpears?\b|\bbanana|\bgrapes?\b|\bpeach|\bplum|\bcherr|\bberr|\bmelon|\borange|\blemon|\bfruit/],
  ['verdura', /verdur|lattug|radicchi|cicori|spinac|biet[ae]|rucol|valerian|\bcavol|broccol|\bverza|cappuc|germogl|carot|zucchin|\bzucca\b|melanzan|peperon|pomodor|cetriol|sedan|finocch|carcio|asparag|\bporr[io]|cipoll|\baglio\b|scalogn|\bfunghi\b|\bfungo\b|champignon|porcini|\bpatat|barbabietol|ravanell|\brape\b|cime di rapa|fagiolini|crauti|\bolive\b|\boliva\b|zenzero|mais dolce|\bcardi\b|\bcardo\b|cicoria|endivia|scarola|bok choy|\bkale\b|topinambur|giardiniera|sottaceti|pelati|\bpeperoncin|daikon|salicorn|panzanell|\bvegetable|\blettuce|\bspinach|\bcabbage|\bcarrot|\btomato|\bpotato|\bonion|\bgarlic|\bmushroom|\bcucumber|\bpepper|\bzucchini|\bsquash|\bbeet|\bcelery|\bartichoke|\basparagus|\bradish|\bturnip|\bpumpkin|\beggplant|\bbroccoli|\bcauliflower|\bsprout|\bleek|\bokra|\bchard|\bcollard|\bcress|\bendive|\bparsnip|\brutabaga|\bjicama|\bseaweed|\balghe?\b|\bcicorie|\bagretti|\bborragine|\bortic|\bsedano|\bcavolfior|\bbietola/],
]

/** Nomi che le regole non classificano bene (bevande composte, piatti con più ingredienti nel nome…) */
const OVERRIDE = new Map<string, CatId>()
const setCat = (id: CatId, names: string[]) => names.forEach((n) => OVERRIDE.set(norm(n), id))
setCat('acqua', ['Seltz', 'Acqua e aceto di mele'])
setCat('bibite', ['Cedrata', 'Bitter lemon', 'Sanbittèr', 'Crodino', 'Aperitivo analcolico', 'Ginger beer', 'Tè freddo zero', 'Succo multivitaminico', 'Estratto di verdure', 'Cioccolata calda', 'Cioccolata calda con panna'])
setCat('latte', ['Latte al cioccolato', 'Ayran', 'Lassi', 'Milkshake'])
setCat('caffe', ['Marocchino', 'Cappuccino con latte di soia', 'Matcha latte', 'Chai latte'])
setCat('birra', ['Guinness', 'Radler'])
setCat('vino', ['Porto', 'Vin brulé', 'Sangria', 'Sidro'])
setCat('spirits', ['Hugo', 'Bellini', 'Moscow Mule', 'Cuba libre', 'Margarita', 'Daiquiri', 'Cosmopolitan', 'Piña colada', 'Long Island', 'Fernet', 'Averna', 'Montenegro', 'Jägermeister'])
setCat('pasta', ['Pizzoccheri alla valtellinese', 'Casoncelli', 'Passatelli', 'Strozzapreti alla romagnola', 'Spaghetti aglio olio e peperoncino', 'Bigoli in salsa', 'Spätzle', 'Pierogi', 'Pelmeni'])
setCat('piatti', ['Canederli', 'Maltagliati e fagioli', 'Risi e bisi', 'Polenta taragna', 'Polenta e funghi', 'Mozzarella in carrozza', 'Tortilla de patatas', 'Patatas bravas', 'Bacalhau à Brás', 'Quiche lorraine', 'Käsespätzle', 'Rösti', 'Currywurst', "Shepherd's pie", 'Yorkshire pudding', 'Full English breakfast', 'Spanakopita', 'Dolma', 'Goulash'])
setCat('zuppe', ['Pappa al pomodoro', 'Borscht'])
setCat('insalate', ['Panzanella'])
setCat('verdura', ['Caponata', 'Verdure grigliate', 'Spinaci al burro', 'Cicoria ripassata', 'Ratatouille'])
setCat('carne', ['Brasato al Barolo', 'Bollito misto', 'Boeuf bourguignon'])
setCat('pesce', ['Sarde a beccafico', 'Moules marinières'])
setCat('pane', ['Gnocco fritto', 'Tigella', 'Brezel', 'Knäckebröd'])
setCat('dolci', ['Cassata siciliana', 'Zuppa inglese', 'Churros', 'Pastel de nata', 'Pain au chocolat', 'Sachertorte', 'Scone', 'Baklava', 'Halva', 'Blini'])
setCat('salumi', ['Jamón ibérico'])
setCat('panini', ['Croque monsieur'])
setCat('salse', ['Tzatziki', 'Baba ganoush'])
setCat('biscotti', ['Stroopwafel'])
setCat('cereali', ["Porridge d'avena con latte"])

// alimenti di base che il nome da solo non colloca (valgono anche con "crudo", "cotto"...)
setCat('frutta', ['Pesca', 'Pesche noci', 'Mapo', 'Alchechengi', 'Kumquat', 'Lime', 'Melograno', 'Papaya', 'Platano da cuocere'])
setCat('verdura', ['Tarassaco', 'Piattoni', 'Manioca', 'Tartufo nero', 'Alga nori', 'Alga wakame', 'Bietole', 'Finferli', 'Indivia', 'Indivia belga', 'Pak choi', 'Pastinaca', 'Rafano', 'Spugnole', 'Taccole'])
setCat('pesce', ['Ricciola', 'Pagello', 'Sarde fresche', 'Moscardini', 'Cannocchie', 'Fasolari', 'Ricci di mare', 'Coregone', 'Bottarga', 'Totani', 'Uova di lompo', 'Lampuga', 'Molva', 'Ombrina', 'Palombo', 'Rana pescatrice', 'Rombo', 'Sashimi', 'Storione', 'Tonnetto striato'])
setCat('carne', ['Fiorentina', 'Arrosticini', 'Arrosto', 'Rognone', 'Capra'])
setCat('salumi', ['Lonzino', 'Ciccioli', 'Salamino piccante', 'Sanguinaccio'])
setCat('formaggi', ['Squacquerone', 'Bitto', 'Piave', 'Caciotta', 'Groviera', 'Limburger', 'Munster', 'Raclette'])
setCat('pane', ['Friselle', 'Chapati', 'Rosetta'])
setCat('pasta', ['Cuscus', 'Soba', 'Somen secchi', 'Riso per risotti'])
setCat('dolci', ['Pan di Spagna', 'Pan di Spagna confezionato'])
setCat('salse', ['Pasta di acciughe', "Sugo all'arrabbiata", 'Salsa allo yogurt', 'Guacamole', 'Tahina', 'Miso'])
setCat('cereali', ['Cereali al cioccolato', 'Triticale', 'Tapioca'])
setCat('altro', ['Lievito di birra', 'Colla di pesce'])
setCat('integratori', ['Omega 3', 'Proteine vegetali'])
setCat('spirits', ['Bitter', 'Sakè'])
setCat('bibite', ['Gassosa'])
setCat('latte', ['Latticello'])
setCat('piatti', ['Gyoza', 'Ramen'])

const cache = new Map<string, CatId>()

/** Classifica per nome (e sinonimi). `fallback` = etichetta/ID già noto, usato solo se il nome non basta. */
export function classify(name: string, fallback?: string | null): CatId {
  const key = name + '\u0001' + (fallback ?? '')
  const hit = cache.get(key)
  if (hit) return hit
  const t = norm(name)
  const forced = OVERRIDE.get(t) ?? OVERRIDE.get(t.replace(/ (crud[oaie]|cott[oaie]|lessat[oaie]|arrosto|fritto|affumicato|secchi)$/, ''))
  if (forced) return forced
  let out: CatId | undefined
  for (const [id, re] of RULES) {
    if (re.test(t)) {
      out = id
      break
    }
  }
  if (!out && fallback) {
    const fb = fallback.trim()
    if (CAT_IDS.has(fb)) out = fb as CatId
    else out = LEGACY[fb.toLowerCase()]
  }
  const r = out ?? 'altro'
  if (cache.size > 6000) cache.clear()
  cache.set(key, r)
  return r
}

/** Prodotto Open Food Facts: prima il nome, poi i tag di categoria (en:biscuits-and-cakes …) */
export function catFromOff(name: string, tags: string[] = []): CatId {
  const byName = classify(name)
  if (byName !== 'altro') return byName
  const t = tags.map((x) => x.replace(/^[a-z]{2}:/, '').replace(/-/g, ' ')).join(' ')
  return classify(t)
}

/** Categoria di un alimento: ID salvato se valido, altrimenti dedotta dal nome. */
export function catOf(f: { name: string; cat?: string; aliases?: string }): CatId {
  if (f.cat && CAT_IDS.has(f.cat)) return f.cat as CatId
  return classify(f.name, f.cat)
}
