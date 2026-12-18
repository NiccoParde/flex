# Flex iOS 1.3 · Come leggere i risultati della build 8

## Dove cerca Flex

| Archivio | Cosa contiene nella build 8 |
|---|---|
| Archivio generico sul telefono | 797 voci curate a mano con riferimento a CREA/BDA e 853 voci tradotte da USDA FoodData Central SR Legacy |
| Pacchetto italiano incluso | 286 prodotti Open Food Facts con versione del pacchetto 20261205 |
| Archivio personale | Alimenti creati, prodotti già consultati e dati salvati localmente |
| Ricerca in rete | Open Food Facts, con priorità all’Italia e un’opzione per ampliare la ricerca nel mondo |

I conteggi derivano da [seed.sqlite](../public/db/seed.sqlite) e dal [manifesto del pacchetto](../public/packs/manifest.json). Il catalogo generico è una selezione preparata dal [generatore dell’archivio](../scripts/build-seed.mjs). Flex non consulta direttamente i portali CREA e USDA durante la ricerca.

In **Cibo → Cerca**, scrivi prodotto e marca oppure incolla il codice a barre. **Estendi la ricerca nel mondo** amplia l’elenco locale e chiede fino a 100 corrispondenze a Open Food Facts. Flex esclude le schede senza nome, codice o energia utilizzabile. Confronta sempre la confezione, soprattutto per prodotti con ricette aggiornate. Le ricerche in rete inviano al servizio i termini cercati o il codice a barre. [Documentazione di ricerca Open Food Facts](https://openfoodfacts.github.io/documentation/docs/Product-Opener/v2/search/get-search/).

## Dal prodotto al diario

Per 75 g di un alimento da 200 kcal per 100 g, Flex registra **150 kcal**. Ogni nutriente viene moltiplicato per 0,75. Per le bevande verifica la porzione perché il convertitore delle porzioni approssima 1 ml a 1 g.

Flex preferisce l’energia dichiarata, altrimenti divide i kJ per 4,184. Per una verifica approssimativa, proteine e carboidrati apportano circa 4 kcal/g e grassi 9 kcal/g. Fibre, polioli, alcol e arrotondamenti possono spiegare differenze con l’etichetta. [Regolamento UE 1169/2011, allegato XIV](https://eur-lex.europa.eu/legal-content/IT/TXT/?uri=CELEX:32011R1169).

Se manca il sale ma è presente il sodio, Flex moltiplica i grammi di sodio per 2,5. Per esempio 400 mg di sodio equivalgono a 1 g di sale. [Chiarimento della Commissione europea](https://eur-lex.europa.eu/legal-content/EN/TXT/PDF/?uri=OJ%3AC%3A2018%3A196%3AFULL#page=9).

Nel diario **N/D** indica che manca il dato, **≥** che il valore comprende solo le schede disponibili. Questo controllo riguarda fibre, zuccheri, grassi saturi e sale. Nessuna delle 797 voci curate contiene i saturi. Per le schede che riportano le calorie senza tutti i macronutrienti, i campi mancanti di proteine, grassi e carboidrati possono ancora risultare a zero. Anche i vecchi dati salvati possono essere incompleti.

I riepiloghi segnalano i valori parziali anche nelle medie. Nel CSV la cella resta vuota quando il totale giornaliero è incompleto. In un piatto composto Flex indica N/D se manca il valore per almeno un ingrediente.

## Dal profilo all’obiettivo

Le formule sono stime per adulti. I valori manuali hanno la precedenza. Le formule non determinano il fabbisogno individuale durante la crescita, la gravidanza, l’allattamento o in presenza di patologie.

1. **Energia a riposo.** Se la massa grassa è compresa fra il 3% e il 60% esclusi, Flex usa Katch-McArdle, pari a 370 + 21,6 × kg di massa magra. Altrimenti applica Mifflin-St Jeor con peso in kg, altezza in cm ed età ricavata dall’anno di nascita. La formula è 10 × peso + 6,25 × altezza − 5 × età, con +5 per il profilo maschile e −161 per quello femminile. [Studio di Mifflin e colleghi](https://pubmed.ncbi.nlm.nih.gov/2305711/).
2. **Mantenimento.** Flex moltiplica la stima a riposo per il livello di attività. Il calcolo dettagliato combina passi, lavoro e allenamenti con coefficienti interni. In alternativa usa il dispendio impostato dall’utente o stimato dal diario. La build 8 evita di aggiungere di nuovo le calorie degli allenamenti. [Definizione di PAL dell’EFSA](https://www.efsa.europa.eu/en/glossary/physical-activity-level-pal).
3. **Variazione di peso.** In modalità standard per adulti, 0,5 kg/settimana spostano l’obiettivo teorico di circa 550 kcal/giorno. La previsione lineare ha limiti importanti. Se il deficit porta sotto la stima a riposo o sotto 1.000 kcal, Flex sospende il deficit e mostra il mantenimento. Questo controllo software non rende automaticamente adatto un obiettivo. Viaggio e infortunio usano il mantenimento. [Limiti del modello lineare](https://pubmed.ncbi.nlm.nih.gov/17848938/).
4. **Calorie rimanenti.** Obiettivo giornaliero arrotondato alle decine meno le calorie degli alimenti registrati. Se avevi abbassato il livello di attività per compensare il conteggio precedente, verifica il profilo.

### Obiettivi automatici

| Voce | Criterio di Flex |
|---|---|
| Proteine | Per il profilo sedentario senza allenamenti, il punto di partenza è 0,83 g/kg. Per chi si allena, da 1,6 a 2 g/kg secondo esperienza e modalità. In definizione l’incremento è 0,3 g/kg entro il tetto di 2. Sono scelte di Flex, da personalizzare. [EFSA](https://www.efsa.europa.eu/en/press/news/120209) e [ISSN](https://pubmed.ncbi.nlm.nih.gov/28642676/). |
| Grassi e carboidrati | Il 27% delle calorie va ai grassi. I carboidrati coprono il resto dopo le proteine. Se necessario, Flex riduce la quota proteica per lasciare circa il 45% ai carboidrati. Queste percentuali sono impostazioni del software. [Riferimenti EFSA](https://www.efsa.europa.eu/sites/default/files/event/documentset/stakeholders100413-p05.pdf#page=11). |
| Fibre | 14 g ogni 1.000 kcal con minimo di 25 g per il profilo femminile e 30 g per quello maschile. È la regola di Flex. |
| Grassi saturi | Il riferimento è il 10% delle kcal diviso per 9. A 2.000 kcal sono 22,2 g. [OMS](https://www.who.int/news-room/fact-sheets/detail/healthy-diet). |
| Sale | L’OMS indica meno di 5 g al giorno negli adulti, considerando anche il sale degli alimenti. [OMS](https://www.who.int/news-room/fact-sheets/detail/healthy-diet). |
| Zuccheri | Flex conta i totali. Lo zero nell’obiettivo disattiva il limite personale. Il riferimento OMS sotto il 10% riguarda gli zuccheri liberi, inclusi quelli di miele, sciroppi e succhi. Le normali etichette non permettono di separarli con precisione. [OMS](https://www.who.int/news-room/fact-sheets/detail/healthy-diet) e [EFSA](https://www.efsa.europa.eu/sites/default/files/2022-02/Annex-PLS-Sugars.pdf). |
| Acqua | Promemoria di 35 ml/kg arrotondato a 250 ml. Non misura il fabbisogno reale o l’acqua contenuta nel cibo. |

### Esempio verificato con dati fittizi

Un profilo maschile di 30 anni, 175 cm e 75 kg, senza indicazione di massa grassa, con livello 1,55 e obiettivo mantenimento, restituisce 1.699 kcal a riposo, 2.633 kcal di mantenimento e **2.630 kcal** nel diario. Dopo 1.800 kcal di alimenti restano 830 kcal, anche se Garmin registra 400 kcal di allenamento. I macro automatici sono 135 g di proteine, 345 g di carboidrati e 79 g di grassi. La differenza di 1 kcal è dovuta agli arrotondamenti.

## Sonno e recupero

In **Impostazioni → Salute → Importa da Salute** seleziona i dati che vuoi condividere. In **Corpo → Cuore e recupero** i riepiloghi coprono gli ultimi 30 giorni. L’HRV è la media giornaliera delle misure SDNN disponibili in millisecondi. Alcune fonti inviano soltanto una parte dei dati. [Apple HealthKit](https://developer.apple.com/documentation/healthkit/hkquantitytypeidentifier/heartratevariabilitysdnn) e [Garmin](https://support.garmin.com/it-IT/?faq=lK5FPB9iPF5PXFkIpFlFPA).

Le fasi sovrapposte contano una volta sola. La veglia esplicita viene esclusa. Flex raggruppa intervalli separati da massimo 90 minuti e attribuisce il gruppo al giorno di risveglio. Il totale può includere sonnellini. I valori inseriti a mano nel diario restano separati dal calcolo cardiaco.

L’indice di recupero è sperimentale. Fino a 50 punti derivano dalle ore registrate rispetto all’obiettivo di sonno. Gli altri 50 riflettono la posizione dell’HRV e della frequenza a riposo rispetto ai 28 giorni precedenti, invertendo la direzione per la frequenza a riposo. Serve almeno una delle due misure con sette giorni precedenti di confronto e almeno due ore di sonno registrate. Il punteggio può cambiare durante la giornata e non valuta l’idoneità ad allenarsi.
