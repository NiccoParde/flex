# Changelog

La versione si aggiorna a ogni modifica: `src/lib/version.ts`, `android/app/build.gradle` (versionName/versionCode), `package.json`.

## 1.4-alpha — Flex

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

## 1.3-alpha — Flex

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

## 1.2-alpha — Flex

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

## 1.1.0 — Flex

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

## 1.0.0 — Forma
Prima versione: allenamenti, alimentazione offline (SQLite + Open Food Facts), corpo, heatmap muscolare.
