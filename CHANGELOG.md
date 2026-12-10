# Changelog

La versione si aggiorna a ogni modifica: `src/lib/version.ts`, `android/app/build.gradle` (versionName/versionCode), `package.json`.

## 1.0 — Flex

Prima versione ufficiale: comprende tutte le funzioni delle versioni alfa.

**Esercizi**
- Aggiunti plank, plank laterale, sedia al muro, hollow hold, superman (tenuta), sospensione alla sbarra, face pull, hip thrust, squat bulgaro, Pallof press, posizione del bambino, cyclette, camminata, vogatore e nuoto.
- Rivisti categoria, muscolo, nome e misura degli esercizi: plank, tenute e allungamenti si registrano a durata, non a ripetizioni.
- «Nuovo» crea un esercizio proprio scegliendo cosa registrare: peso e ripetizioni, solo ripetizioni, durata, peso e durata, distanza e durata.
- La ricerca riconosce anche altri nomi degli esercizi.

**Foto dell’allenamento**
- Si può scattare sul momento o scegliere dalla galleria.
- Si ritaglia (originale, 4:5, 1:1, 9:16), con zoom e spostamento.
- Si sceglie se mostrare i risultati sulla foto e quali; si possono cambiare o togliere in seguito.

**Notifiche**
- Il volume delle notifiche si regola a parte: Muto, Basso, Medio, Alto.

**Passaggio a un altro telefono**
- Il backup comprende anche piatti e alimenti creati a mano.
- Al primo avvio si può scegliere «Ripristina un backup».
- L’importazione di un backup sostituisce i dati presenti, dopo conferma.

**Correzioni**
- Il recupero continua anche riducendo l’allenamento e si ferma con la pausa.
- Dopo l’importazione di un backup i dati precedenti non ricompaiono al riavvio.
- Aggiornando da una versione molto vecchia i dati vengono caricati correttamente.
- Nell’importazione CSV un nome comune a più esercizi viene abbinato al più usato.

## Alpha 1.12 — Flex

**Pasti**
- Non ci sono più orari prestabiliti: un alimento registrato oggi prende l’ora attuale.
- Se dall’ultimo alimento dello stesso pasto sono passati più di 45 minuti si apre un pasto nuovo; il pulsante «+» di un pasto aggiunge sempre a quel pasto.

**Ruota delle calorie**
- In Nutrizione la ruota delle calorie, come nel widget, con le calorie rimaste al centro.
- In Home una ruota piccola accanto alle calorie rimanenti.

**Layout**
- Il nuovo pulsante in Home e in ogni scheda permette di spostare e nascondere le sezioni e di ripristinare l’ordine iniziale.

**Ricette**
- Molte più proposte: prima quelle dei gusti, poi altre diverse; «Altre ricette» ne carica ancora.
- Le ricette con cibi non graditi, o escluse da dieta e intolleranze, non vengono proposte: se ne controllano gli ingredienti.
- La ricerca con la dispensa esamina il doppio delle ricette.

**Esercizi di cardio**
- Non si dividono più per muscolo: hanno la categoria «Cardio», con il cuore. Vale anche per gli esercizi personali, come «box».
- Ogni esercizio ha la sua misura: ripetizioni, tempo, peso e tempo (plank e trasporti) o distanza e tempo (corsa, camminata, bici, vogatore, ellittica).
- Ogni serie a tempo o a distanza ha un cronometro proprio; al tempo previsto il telefono avvisa.
- Le routine accettano tempo e distanza come obiettivo e mostrano durata e calorie medie.
- Calorie con i consumi medi del Compendium of Physical Activities 2024, il peso e la durata di ogni esercizio.
- Creando un esercizio si scelgono «Cardio» e la misura; gli esercizi personali si possono modificare.
- Il CSV esporta e importa anche durata e distanza delle serie.

**Allenamento in corso**
- Barra di avanzamento in alto con le serie completate.
- Recupero proprio per ogni esercizio, anche nelle routine. Quello predefinito è di 1:00.
- Toccando volume, serie o esercizi si aprono la mappa dei muscoli allenati, i muscoli più allenati, le ripetizioni e le calorie, aggiornati a ogni serie.

**Riordino col trascinamento**
- Esercizi (allenamento in corso, routine, storico) e sezioni delle schede si spostano tenendo premuto e trascinando: le frecce non ci sono più.

**Ricerca e scheda degli esercizi**
- Si possono scegliere più muscoli e più attrezzi insieme.
- Immagini del movimento per altri 170 esercizi (circa 550 in tutto), visibili aprendo la scheda; serve la connessione.

**Backup**
- Comprende anche gli esercizi personali.

**Modifica degli allenamenti**
- Il nome dell’esercizio si vede sempre per intero: sugli schermi dei telefoni la riga dei comandi lo nascondeva.

**Rimossi**
- Il caricamento dei dati demo e la notifica di prova.

**Guida**
- Le immagini mostrano le schermate aggiornate.

## Alpha 1.11 — Flex

**Sonno**
- Registrazione automatica, dalla sezione Sonno in Corpo: Flex stima la notte da quando il telefono resta inattivo, senza conferme. Richiede l'accesso ai dati di utilizzo.
- La notte stimata si può correggere; un valore scritto a mano o letto da Health Connect ha sempre la precedenza.

**Calorie degli allenamenti**
- Anche le sedute con i pesi mostrano le calorie stimate.
- Le calorie di ogni seduta si possono correggere a mano e riportare alla stima.
- Nei Riepiloghi compare il totale delle calorie stimate.
- Le calorie bruciate con gli allenamenti si aggiungono a quelle che si possono ancora mangiare nello stesso giorno: in Home, in Nutrizione, nelle ricette e nel widget.

**Cardio tra i miei allenamenti**
- Cardio e sport si salvano tra i propri allenamenti, con disciplina, durata, intensità, distanza e calorie: «Registra» apre la sessione già compilata.

**Spazio sul telefono**
- Dei file esportati o condivisi (resoconti, CSV, backup) Flex tiene una sola copia temporanea, che viene cancellata: non si accumulano più.
- L'immagine di un allenamento con una foto sullo sfondo si salva in JPEG, molto più leggera.

## Alpha 1.10 — Flex

**Cardio e sport**
- In Allenamento si registrano corsa, camminata, ciclismo, nuoto, judo, karate, pugilato, calcio, tennis, padel, yoga e altre discipline: oltre 40, con ricerca e recenti.
- Per ogni sessione: durata, intensità, distanza dove ha senso, giorno e ora; Flex stima le calorie e, con la distanza, il passo o la velocità.
- Le sessioni compaiono nello storico, in Home, nei riepiloghi, nel CSV e in Health Connect con il tipo di attività corretto.

**Passi**
- Con Health Connect i passi di oggi risultavano su ieri: ora ogni giorno parte da mezzanotte.
- I passi di Health Connect si aggiornano anche tornando nell'app, non solo all'apertura.
- Nella schermata Passi, «Origine dei passi» mostra se contapassi e Health Connect stanno leggendo e, se no, perché.

**Obiettivi**
- Nella configurazione iniziale si possono scrivere a mano anche proteine, carboidrati e grassi.
- Nel Profilo la voce si chiama solo «Fabbisogno».

## Alpha 1.9 — Flex

**CSV**
- Un file CSV si può condividere direttamente con Flex da un'altra app, o aprire con Flex dai file del telefono: compare l'anteprima dell'importazione.
- Diari di SnapCalorie e di altre app: più nomi di colonna riconosciuti, ora del pasto, quantità scritte con l'unità ("150 g") e date in formato americano (con interruttore quando il file non lo lascia capire).
- Se un file non viene riconosciuto, le colonne si associano a mano.

**Esportazione**
- Selettore del periodo per le esportazioni CSV di diario, allenamenti e corpo: 7, 30, 90, 180 o 365 giorni, tutto, oppure date a scelta.
- Nei Riepiloghi, «CSV» apre la scelta del periodo: «Periodo mostrato» o gli ultimi giorni, fino a 365. I dati restano nell'app senza scadenza.

**Ricette**
- Due nuovi siti italiani con ingredienti e porzioni leggibili: Il Cucchiaio d'Argento e Buonissimo. Ognuno ha la sua etichetta colorata; il procedimento si legge sul sito.
- Gli elenchi delle ricette dei siti si preparano uno dopo l'altro.
- Ingredienti con frazioni scritte in HTML letti correttamente.

## Alpha 1.8 — Flex

**Eliminazioni**
- Prima di eliminare compare sempre una richiesta di conferma: serie, esercizi, programmi, voci del diario, pasti aggiunti, foto, dispensa, lista della spesa, ingredienti e gusti, anche con lo scorrimento a sinistra.

**Grafici**
- Il grafico del sonno si vede a barre, linea o area, con la linea dell'andamento (medie a 7 e 14 giorni), il confronto con il periodo precedente e il dettaglio toccando il grafico.
- Il grafico del peso e delle misure si vede ad area o a linea.

**Esercizi**
- Divisi per categoria: Petto, Schiena, Spalle, Braccia, Gambe, Core, Corpo libero, Cardio e Altro.
- L'icona indica la categoria; la scheda dell'esercizio ne riporta anche il nome, insieme all'attrezzo.
- Nell'elenco si filtra per categoria e per attrezzo.

**Health Connect**
- Nuova opzione "Scrivi su Health Connect", disattivata all'inizio: peso, massa grassa, sonno, acqua, allenamenti e pasti degli ultimi 30 giorni. Modifiche ed eliminazioni vengono riportate.

**Aspetto**
- "Tema del sistema": sfondo chiaro o scuro come il telefono.

**Altro**
- Le versioni precedenti sono indicate come "Alpha 1.0", "Alpha 1.1" e così via.
- Nome Flex anche nei file del progetto. Dopo l'aggiornamento i widget vanno aggiunti di nuovo alla schermata Home.
- Corrette le preposizioni davanti ad alcune date.

## Alpha 1.7 — Flex

**Primo avvio**
- Nuovi testi di benvenuto.
- Le domande sulla persona, prima presenti solo nel Profilo, ora si fanno subito: livello di attività e calcolo preciso, lavoro, passi, allenamenti a settimana, ore di sonno medie, esperienza, peso obiettivo, dieta, intolleranze e gusti.
- Nell'ultimo passaggio il fabbisogno stimato si può correggere.

**Fabbisogno e preset**
- Le calorie del fabbisogno si modificano a mano dal Profilo, con ritorno alla stima.
- Impostazioni → Preset: "Default" e preset salvati con le impostazioni attuali.
- "Carica dati demo" chiede conferma.

**Ricette e gusti**
- Alle ricette di Giallo Zafferano si aggiungono Fatto in casa da Benedetta e Tavolartegusto.
- Etichetta colorata con il nome del sito.
- Molte più cucine e cibi tra i gusti, divisi per categoria.

**Esercizi**
- Nelle liste: icona dell'attrezzo e pallino del colore del muscolo. Immagini e animazioni si vedono aprendo l'esercizio.

**Sonno**
- In Corpo: registrazione con − e + a passi di mezz'ora e barra viola; il 100% corrisponde alle ore di sonno medie (8 se non indicate).
- Grafico a 7, 30 e 90 giorni con media e statistiche.
- "Registrato in automatico" per le notti lette da Health Connect, che non sovrascrivono quelle inserite a mano.
- Dalla Home, "Sonno" porta alla registrazione.

**Novità nell'app**
- Toccando "Versione" si leggono le novità di tutte le versioni.

## Alpha 1.6 — Flex

**Ricette**
- Si consultano su Giallo Zafferano quando servono (richiede la connessione): proposte secondo i gusti, ricerca per nome o con la dispensa; il procedimento si apre sul sito.
- Rimosso il ricettario precedente (Wikibooks e TheMealDB). Le ricette pianificate con il vecchio ricettario vengono tolte dalla lista della spesa.

**Ricerca degli alimenti**
- "Cerca", "Codice" e "Fuori casa": la ricerca parte con il pulsante "Cerca", prima fra gli alimenti sul telefono e poi in rete fra i prodotti confezionati.
- Stesso pulsante nella lista della spesa.
- Tolta la scheda "Scrivi": più alimenti in una frase si scrivono in "Cerca", con quantità modificabili prima di aggiungerli.
- Peso proposto pari a un pezzo medio (una cipolla, un uovo, una fetta); senza un pezzo medio, 100 g.
- Rimossa l'etichetta "OFF" dai prodotti.
- 187 alimenti di base in più, senza doppioni (1.650 in totale), anche tra i gusti del primo avvio.
- Se la ricerca principale di Open Food Facts non risponde, si usa quella di riserva.

**Lista della spesa e Home**
- Pulsante "Articolo" fisso in basso a destra.
- "Svuota", con conferma, ed eliminazione del singolo articolo scorrendo la riga.
- In fondo alla Home: accesso rapido a Ricette e Lista della spesa.

**Cibo, Corpo e impostazioni**
- Acqua: tolti i bicchieri, restano barra, − e +.
- Corpo: "Dove misurare" resta solo in "Aggiungi misurazione".
- Lettere dei voti (A–F) sempre bianche.
- "Diario" maiuscolo in importa/esporta CSV; sotto "Esporta mappa muscoli" solo "JSON".

**Riepiloghi**
- Figura del corpo con i muscoli allenati, a scelta.
- Condivisione anche come immagine PNG.

**Icona dell'app**
- 30 disegni × 12 colori (360 combinazioni).

**Fluidità e correzioni**
- Allenamento in corso: si aggiornano solo i timer, non l'intera schermata.
- Meno ridisegni nelle schermate principali; modello 3D e animazioni di sfondo fermi quando non si vedono.
- Intestazioni piene al posto della sfocatura.
- Vista posteriore della mappa muscolare: i piedi non risultano più tagliati.
- Le percentuali nel testo ("latte 1,5%") non vengono più lette come quantità.
- Dati demo: non compaiono più decine di avvisi "nuovo obiettivo".

## Alpha 1.5 — Flex

**Avvio e Home**
- Animazione iniziale: linee del movimento più a destra e in alto; versione e "By NiccoParde" più in basso; stesso sfondo della Home; suono breve alla fine della dissolvenza (disattivabile).
- "Flex App" sopra il benvenuto e profilo in alto a destra.
- Acqua: solo barra con − e +.
- Barra delle sezioni sfumata; più spazio in fondo alla schermata.

**Aspetto e testi**
- Fibre verdi, zuccheri bianchi, grassi saturi arancio, sale viola; ogni colore si imposta da solo.
- Icona dell'app a scelta (5 disegni × 7 colori).
- Maiuscole nelle etichette, testi più formali, nomi dei database con iniziale maiuscola.
- Versione scritta "Alpha 1.5"; crediti © NiccoParde in fondo alle Impostazioni.

**Nutrizione**
- "Aggiungi cosa hai mangiato" cerca in tutti i database, come "Cerca".
- "Fuori casa": preset da bar, pizzeria, sushi e fast food con porzione e condimenti.
- "Piatto composto": ingredienti a crudo e peso cotto → valori per 100 g.
- Confronto tra due alimenti (ricerca o codice a barre).
- Prodotti italiani offline inclusi nell'app (campione di 286 prodotti), senza pulsante di download.

**Ricette, dispensa e spesa**
- Ricettario offline di 3.206 ricette (Wikibooks, italiano e inglese), più TheMealDB quando c'è rete.
- Gusti alimentari chiesti al primo avvio e modificabili: le ricette che li usano compaiono per prime.
- Porzioni da 1 a 12: dosi, peso, calorie e spesa si adattano (corretto l'aumento delle calorie diminuendo le porzioni).
- Ingredienti da acquistare: nessuno, un numero, oppure "Necessari".
- Dispensa con scadenza e scorta facoltative; lista della spesa da ricette pianificate e scorte in esaurimento.

**Allenamento**
- Timer: cronometro, intervalli, EMOM, AMRAP.
- Durante la seduta: tasti grandi e contrasto alto per l'uso con una mano.
- Lato sinistro/destro per le serie; galleria foto e video per esercizio con sovrapposizione dell'ultimo scatto.
- Recupero muscolare stimato; riepilogo della seduta condivisibile come testo.

**Corpo**
- Viste frontale, laterale, posteriore e blocco della rotazione.
- Pulsante "Misurazione"; registrazioni con foto, apribili, modificabili ed eliminabili con conferma.
- Guida ai punti di misura, media mobile a 7 e 14 giorni, dispendio reale stimato, avviso di stallo o calo rapido.
- Foto "prima / ora" con i dati, simmetria destra/sinistra, "Sopra la media" e "Sotto la media".
- Etichette dei grafici sempre leggibili: i pulsanti flottanti si spostano.

**Riepiloghi, obiettivi e guida**
- Riepiloghi di settimana, mese e anno in PDF, testo o CSV, con parti a scelta e note.
- Notifiche dei riepiloghi: giorno e ora a scelta per la settimana, più mensile e annuale.
- Nuovi obiettivi per le nuove funzioni.
- Tutorial interattivo con riflettore sugli elementi; guida riscritta con schermate nuove.

**Android e privacy**
- Widget: Giornata, Calorie, Passi, Macro, Azioni rapide.
- Scorciatoie sull'icona: Pasto, Allenamento, Peso.
- Blocco privacy con PIN e biometria (non cifra i dati).
- Profili d'uso: Standard, Viaggio, Infortunio.

**Pulizia**
- Tolti codice, classi CSS e risorse Android non più usati; l'anteprima di sviluppo non finisce più nell'APK.

## Alpha 1.4 — Flex

**Home**
- Cerchio attività in alto; le calorie rimaste subito sopra carboidrati, proteine e grassi.
- Pulsanti rapidi Pasto, Allenati, Peso e Corpo (viola) al posto di "+250 ml".
- Selettore dell'acqua uguale a quello di Nutrizione.
- Schermata di avvio con il braccio che flette, versione e "By NiccoParde", poi dissolvenza sulla Home.

**Aspetto**
- "Colore" apre una schermata a parte: colore principale, 8 sfondi scuri e 8 chiari (con testi scuri), colore dei testi, colori dei nutrienti.
- Nuovi colori predefiniti: proteine rosso, grassi grigio.
- Ripristina in ogni sezione e Ripristina tutto in fondo, sempre con conferma.

**Nutrizione**
- Tutti i nutrienti del giorno in barre uguali: tolta la sezione "Altro".
- Voto A–F per ogni pasto in base all'obiettivo, con punti forti e da migliorare (`src/lib/grade.ts`).
- Ricette con gli alimenti di casa: calorie massime a porzione, tempo disponibile, ingredienti da comprare, foto, macro stimati e aggiunta al diario. Ricette di TheMealDB (online, in inglese).

**Allenamento**
- Passi contati dal telefono (Google Recording API): riquadro sopra "Allenamento", schermata con grafici, distanza e calorie stimate, obiettivo giornaliero e nuovi obiettivi "Passi".
- Dettaglio allenamento: foto grandi; "Modifica" cambia esercizi, serie, nome, data, durata e foto, oppure elimina (con conferma).
- Un allenamento senza serie completate si può scartare.
- Corretto: nei campi dell'allenamento in corso "62,5" kg diventava 625. Le sedute salvate prima possono contenere pesi sbagliati: si correggono con "Modifica".

**Corpo**
- Mappa termica: grigio, giallo, arancio, rosso, vinaccia, viola. Il pulsante è un'icona.
- "Peso e misure": circonferenze insieme al peso. Collo, vita e fianchi stimano il grasso (formula US Navy), che aggiorna le calorie consigliate; il giudizio del BMI considera vita e grasso; rapporti Spalle/Vita e Petto/Vita.

**Notifiche e Health Connect**
- Corretta la causa per cui non funzionavano: restituire un plugin Capacitor da una funzione async bloccava ogni chiamata. Le cause indicate nella 1.3 non erano quella giusta. Da verificare sul telefono.

**Guida**
- Impostazioni > Info > Guida di Flex: sezioni, schede, schermate e funzionamento, con uscita sempre in alto.

## Alpha 1.3 — Flex

**Corpo**
- Modello anatomico senza pedana; tolta la vista "Sagoma" (e il confronto che ne dipendeva): resta solo l'anatomia.
- Nuova vista "Mappa termica": colora i muscoli in base al carico recente (ultimi 7, 30 o 90 giorni), con legenda; toccando un muscolo si vedono le serie del periodo.

**Obiettivi (ex medaglie)**
- Rinominati ovunque: schermata, riquadro del Profilo, avvisi e categoria di notifica.
- Organizzati per categoria → sottocategoria → obiettivo. Ogni obiettivo è una riga con tutti i suoi livelli; si scorre di lato per vedere quelli ancora in corso.
- Livelli fino a 8 con colori diversi: bronzo, argento, oro, platino, smeraldo, rubino, ametista, diamante. Nuovi obiettivi: tempo in palestra, carico massimo, serie e ripetizioni totali, calorie nel target, litri bevuti, settimane di pesate, misurazioni.
- Chi aggiorna non riceve avvisi per i livelli già raggiunti.

**Profilo**
- "Più dettagli" eliminato: peso obiettivo, esperienza, attività precisa, sonno, alimentazione e intolleranze sono nelle info di base del profilo. Le intolleranze iniziano con la maiuscola.

**Home, cibo, acqua**
- In Home il riquadro Corpo (peso, andamento, grasso, BMI, vita) prende il posto dell'acqua; il vecchio riquadro Peso è stato assorbito.
- In Cibo, sotto il selettore dell'acqua, tornano i bicchieri (aggiungi, togli, tocca per riempire). Dimensione del bicchiere in Impostazioni > Acqua (predefinita 200 ml); anche il tasto rapido della Home la usa.
- Onda della barra d'acqua meno ampia, meno frequente e più lenta.

**Notifiche**
- Le categorie ora vengono create all'avvio dal codice nativo: compaiono subito in Impostazioni > App > Flex > Notifiche di Android (prima si creavano solo dopo il permesso).
- Il permesso viene chiesto all'avvio (dopo la presentazione); i promemoria si ripianificano appena viene concesso e a ogni ritorno nell'app. Prima, se il permesso arrivava dopo l'attivazione di un interruttore, nulla veniva pianificato.
- Impostazioni: "Categorie di notifica" (apre quelle di Android), "Notifica di prova" con esito visibile e, se Android li nega, "Orari precisi" per consentire gli allarmi puntuali.

## Alpha 1.2 — Flex

**Allenamento**
- Pausa (manuale e automatica durante una chiamata): il timer si ferma, il recupero si congela; barra "In pausa".
- Scorri una serie verso sinistra per eliminarla; "Fine" anche in fondo, sopra "Annulla allenamento"; conferma prima di annullare.
- Suoni sintetizzati (nessun file): serie completata, fine recupero, record personale e medaglia, con volumi regolabili.
- Record personali in tempo reale con trofeo giallo sulla serie.
- Più di 70 icone per le routine e gli allenamenti.

**Schermata di fine allenamento**
- Fino a 5 foto, grafici (volume, ripetizioni, sforzo, ritmo), record raggiunti, pulsante "Fine" (l'allenamento è già salvato).
- Condividi come immagine (storia o quadrato; sfondo nero, colore o foto; esercizi, record, muscoli a scelta).
- Conferma prima di salvare come routine.

**Alimentazione e acqua**
- Orario dei pasti modificabile con selettore; più pasti dello stesso tipo (Spuntino 2, Cena 2…).
- Etichette di carboidrati, proteine e grassi allineate alle barre; acqua come barra di liquido orizzontale.
- Database ampliato: oltre 130 bevande (soft drink, succhi, caffetteria, birre, vini, aperitivi, cocktail, liquori) e 140 piatti italiani ed europei; la ricerca online mostra prima l'Italia, poi l'Europa.

**Home, profilo, aspetto**
- Saluto di nuovo piccolo come prima; anelli Attività / Alimentazione / Sonno; passi e sonno da Health Connect o inseriti a mano.
- Medaglie in Profilo (bronzo, argento, oro, platino) con notifica e suono.
- Sfumatura del colore principale dal basso con onda lenta (si può spegnere); animazioni leggere, disattivate se il sistema chiede di ridurre il movimento.
- Modello 3D anatomico (BodyParts3D, CC BY-SA 2.1 Japan) con scelta "Anatomia / Sagoma".

**Sistema**
- Health Connect: riga sempre cliccabile con stati chiari (Collega, Sincronizza, Permessi, Installa/aggiorna, Riprova).
- Notifiche: un interruttore per categoria, orari con selettore, categorie come canali Android; riepilogo settimanale.
- Impostazioni: volumi (Generale / Animazioni / Notifiche), pausa durante le chiamate, widget Android (calorie, allenamenti, acqua, proteine).
- Rimosso "formato Hevy" dalle esportazioni.

## Alpha 1.1 — Flex

**Nome e aspetto**
- L'app si chiama Flex; nuova icona (bicipite) e icona di notifica monocolore.
- Pannello Impostazioni: colore principale, sfondo (Nero / Grafite / Notte / Bosco), colori dei macro, vibrazione, inizio settimana.
- Messaggio di benvenuto più grande nella home; icona della sezione Corpo = braccio flesso.

**Nutrizione**
- Pulsante "Pasto" bianco fisso a schermo; etichette di proteine/carboidrati/grassi dello stesso colore delle barre; "Altro" al posto di fibre/zuccheri/sale.
- Sotto "Scrivi" si vedono gli alimenti aggiunti di recente, non più i suggerimenti fissi.
- 35 categorie con icone monocolore (niente emoji): ogni cibo prende l'icona della propria categoria; categoria scelta a mano per gli alimenti creati.
- Campi numerici modificabili anche a mano; i campi opzionali possono restare vuoti, quelli obbligatori tornano al valore precedente.
- Database ampliato (+141 alimenti italiani e piatti composti); riconoscimento del testo libero migliorato ("spaghetti con ragù e un tiramisù, birra").

**Allenamento**
- Pulsante "Allenamento": scegli una routine, creane una nuova o parti libero. Editor routine con icona (manubrio, gamba, braccio…) e colore.
- Storico con le icone degli allenamenti; "Carica altro" dopo 10 record (storico, peso, esercizi).
- Routine più ricche (ultima durata, volume, media); tessere settimane/sessioni/durata cliccabili.
- Selettore di tempo per il recupero predefinito.
- Tipo di grafico selezionabile (barre / linea / area) dove ha senso.

**Corpo e profilo**
- Modello 3D a 360° con muscoli selezionabili e mappa di calore; composizione corporea manuale (con guida e calcolo a 3 pliche).
- Foto profilo, più dati personali per calcoli più precisi.
- Esporta/importa CSV (Hevy, Strong, Samsung Health, diari, misure) e backup completo.
- Collegamento a Health Connect e notifiche (allenamento, recupero, pasti, acqua, pesata, allenamenti previsti), tutte attivabili a parte.
- Pacchetto GIF opzionale per le animazioni degli esercizi (`public/anim/`).

## Alpha 1.0 — Flex
Prima versione: allenamenti, alimentazione offline (SQLite + Open Food Facts), corpo, heatmap muscolare.
