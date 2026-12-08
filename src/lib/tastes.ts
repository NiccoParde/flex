/** Gusti proposti: per ogni voce, la parola con cui si cercano le ricette sui siti. */
export interface Cuisine {
  v: string
  label: string
  q: string
}
export interface FoodTaste {
  v: string
  q: string
}

const c = (v: string, label: string, q = v): Cuisine => ({ v, label, q })
const f = (v: string, q = v.toLowerCase()): FoodTaste => ({ v, q })

export const CUISINE_GROUPS: { title: string; items: Cuisine[] }[] = [
  {
    title: 'Italia',
    items: [
      c('italiana', 'Italiana', 'tradizionale'),
      c('mediterranea', 'Mediterranea'),
      c('siciliana', 'Siciliana'),
      c('napoletana', 'Napoletana'),
      c('romana', 'Romana'),
      c('toscana', 'Toscana'),
      c('emiliana', 'Emiliana'),
      c('pugliese', 'Pugliese'),
      c('sarda', 'Sarda'),
      c('ligure', 'Ligure'),
      c('lombarda', 'Lombarda', 'milanese'),
      c('piemontese', 'Piemontese'),
      c('veneta', 'Veneta'),
      c('calabrese', 'Calabrese'),
      c('trentina', 'Trentina'),
    ],
  },
  {
    title: 'Europa',
    items: [
      c('francese', 'Francese'),
      c('spagnola', 'Spagnola'),
      c('portoghese', 'Portoghese'),
      c('greca', 'Greca'),
      c('tedesca', 'Tedesca'),
      c('austriaca', 'Austriaca'),
      c('britannica', 'Britannica', 'inglese'),
      c('nordica', 'Nordica', 'svedese'),
      c('esteuropa', 'Est europea', 'russa'),
    ],
  },
  {
    title: 'Asia',
    items: [
      c('asiatica', 'Cinese', 'cinese'),
      c('giapponese', 'Giapponese'),
      c('coreana', 'Coreana'),
      c('thailandese', 'Thailandese', 'thai'),
      c('vietnamita', 'Vietnamita'),
      c('indiana', 'Indiana'),
    ],
  },
  {
    title: 'Medio Oriente e Africa',
    items: [c('mediorientale', 'Mediorientale', 'hummus'), c('libanese', 'Libanese'), c('turca', 'Turca'), c('marocchina', 'Marocchina'), c('africana', 'Africana', 'cous cous')],
  },
  {
    title: 'Americhe',
    items: [c('americana', 'Americana'), c('latina', 'Messicana', 'messicana'), c('peruviana', 'Peruviana', 'ceviche'), c('brasiliana', 'Brasiliana'), c('argentina', 'Argentina'), c('caraibica', 'Caraibica', 'cocco')],
  },
]

export const FOOD_TASTE_GROUPS: { title: string; items: FoodTaste[] }[] = [
  {
    title: 'Primi',
    items: [f('Pasta'), f('Pasta fresca'), f('Pasta al forno'), f('Lasagne'), f('Gnocchi'), f('Riso e cereali', 'risotto'), f('Farro e orzo', 'farro'), f('Cous cous'), f('Zuppe', 'zuppa'), f('Vellutate', 'vellutata')],
  },
  {
    title: 'Secondi',
    items: [
      f('Carne rossa', 'manzo'),
      f('Carni bianche', 'pollo'),
      f('Tacchino'),
      f('Maiale'),
      f('Agnello'),
      f('Salumi', 'prosciutto'),
      f('Polpette'),
      f('Pesce'),
      f('Salmone'),
      f('Tonno'),
      f('Gamberi'),
      f('Molluschi', 'vongole'),
      f('Uova'),
      f('Frittate', 'frittata'),
      f('Tofu e seitan', 'tofu'),
    ],
  },
  {
    title: 'Verdure e legumi',
    items: [
      f('Verdure'),
      f('Legumi'),
      f('Ceci'),
      f('Lenticchie'),
      f('Fagioli'),
      f('Insalate', 'insalata'),
      f('Contorni', 'contorno'),
      f('Patate'),
      f('Zucchine'),
      f('Melanzane'),
      f('Peperoni'),
      f('Pomodori'),
      f('Zucca'),
      f('Funghi'),
      f('Carciofi'),
      f('Spinaci'),
      f('Broccoli e cavoli', 'broccoli'),
    ],
  },
  {
    title: 'Latticini',
    items: [f('Formaggi', 'formaggio'), f('Mozzarella'), f('Ricotta'), f('Yogurt'), f('Mascarpone')],
  },
  {
    title: 'Forno e sfizi',
    items: [f('Pizza e lievitati', 'pizza'), f('Pane'), f('Focacce', 'focaccia'), f('Torte salate', 'torta salata'), f('Panini'), f('Antipasti', 'antipasto'), f('Finger food'), f('Fritti', 'fritte'), f('Salse e sughi', 'sugo')],
  },
  {
    title: 'Dolci e colazione',
    items: [
      f('Dolci'),
      f('Torte', 'torta'),
      f('Crostate', 'crostata'),
      f('Biscotti'),
      f('Dolci al cucchiaio', 'crema'),
      f('Cioccolato'),
      f('Gelati', 'gelato'),
      f('Frutta'),
      f('Colazione'),
      f('Pancake e crêpes', 'pancake'),
      f('Frullati', 'frullato'),
      f('Marmellate', 'marmellata'),
    ],
  },
  {
    title: 'Stile',
    items: [
      f('Veloce', 'veloce'),
      f('Piatti unici', 'piatto unico'),
      f('Light'),
      f('Proteico', 'proteico'),
      f('Vegetariano', 'vegetariana'),
      f('Vegano', 'vegano'),
      f('Senza glutine'),
      f('Senza lattosio'),
      f('Senza cottura'),
      f('Al forno'),
      f('Alla griglia', 'griglia'),
      f('Friggitrice ad aria'),
      f('Piccante'),
      f('Delle feste', 'natale'),
    ],
  },
]

export const CUISINES = CUISINE_GROUPS.flatMap((g) => g.items)
export const FOOD_TASTES = FOOD_TASTE_GROUPS.flatMap((g) => g.items)
