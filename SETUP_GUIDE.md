# 📚 Guida Configurazione Solstitium - Sistema Prenotazioni

## Versione 1.0 - 24 Novembre 2025

---

## 🎯 Introduzione

Benvenuto in **Solstitium**! Questa guida ti accompagnerà nella configurazione completa del sistema di prenotazioni per il tuo ristorante.

### ✅ Cosa farai in questa guida:

1. Configurare le impostazioni generali del ristorante
2. Creare gli slot orari per pranzo e cena
3. Definire le aree del ristorante
4. Attivare il sistema e iniziare ad accettare prenotazioni

⏱️ **Tempo stimato:** 15-20 minuti

---

## 📋 STEP 1: Impostazioni Generali Ristorante

**Dove:** Admin → Impostazioni → Sezione "Informazioni Generali"

### Cosa configurare:

#### 1.1 Capienza Totale Ristorante

- **Campo:** `global_capacity`
- **Descrizione:** Numero massimo di ospiti che possono stare contemporaneamente nel ristorante
- **Esempio:** 100 persone
- **Nota:** Questo è il limite assoluto. Gli slot e le aree non possono superarlo

#### 1.2 Orari di Apertura Base

- **Campo:** `opening_time` e `closing_time`
- **Descrizione:** Orari in cui il ristorante è generalmente aperto
- **Esempio:** Apertura 11:00, Chiusura 23:00
- **Nota:** Questi sono valori di default. I giorni specifici possono avere orari diversi

#### 1.3 Giorni di Chiusura Fissi

- **Campo:** `closed_days`
- **Descrizione:** Giorni della settimana in cui il ristorante è sempre chiuso
- **Esempio:** ["lunedì"] (il lunedì siamo chiusi)
- **Nota:** Formato: ["lunedì", "martedì", ecc.]

#### 1.4 Orari Pranzo

- **Campi:** `lunch_start_time`, `lunch_end_time`
- **Esempio:** 11:00 - 15:00
- **Nota:** Gli slot orari di pranzo verranno creati in questo intervallo

#### 1.5 Orari Cena

- **Campi:** `evening_start_time`, `evening_end_time`
- **Esempio:** 19:00 - 23:00
- **Nota:** Gli slot orari di cena verranno creati in questo intervallo

#### 1.6 Attivare Slot Orari

- **Campo:** `enable_time_slots`
- **Descrizione:** Attiva o disattiva il sistema di slot orari
- **Valore:** `true` (consigliato) / `false`
- **Se true:** Le prenotazioni si distribuiscono su slot da 15 minuti
- **Se false:** Accetti prenotazioni per qualsiasi orario (sconsigliato)

---

## 🕐 STEP 2: Slot Orari (Time Slots)

**Dove:** Admin → Impostazioni → Sezione "Slot Orari"

### Cosa sono gli Slot Orari?

Gli slot orari suddividono il giorno in intervalli (es. ogni 15 minuti). Ogni slot ha una **capienza massima** per controllare gli overbooking.

### Come crearli:

#### Esempio: Lunedì

| Slot | Orario        | Capienza Max | Descrizione            |
| ---- | ------------- | ------------ | ---------------------- |
| 1    | 11:00 - 11:15 | 20 pax       | Inizio servizio pranzo |
| 2    | 11:15 - 11:30 | 20 pax       | -                      |
| ...  | ...           | 20 pax       | ...                    |
| 16   | 15:00 - 15:15 | 10 pax       | Fine pranzo            |
| 17   | 19:00 - 19:15 | 20 pax       | Inizio servizio cena   |
| ...  | ...           | 20 pax       | ...                    |
| 32   | 22:45 - 23:00 | 10 pax       | Fine servizio          |

### ⚠️ Regole Importanti:

1. **Capienza Slot:** Non può superare la capienza totale del ristorante
2. **Orari Continui:** Gli slot devono coprire tutta la giornata (11:00-15:00 e 19:00-23:00)
3. **Intervallo:** Consigliato ogni 15 minuti (supportato dal sistema)
4. **Giorni:** Deve essere creato uno slot per ogni giorno della settimana (lunedì, martedì, ecc.)

### 💡 Caso d'uso: Domenica Solo Pranzo

Se la domenica apri **SOLO a pranzo**:

1. Vai a **Slot Orari → Domenica**
2. Crea slot SOLO dalle 11:00 alle 15:00
3. Non creare slot per la cena (19:00-23:00)
4. Risultato: Gli utenti possono prenotare SOLO per il pranzo domenicale

### 💡 Caso d'uso: Sabato Solo Cena

Se il sabato apri **SOLO a cena**:

1. Vai a **Slot Orari → Sabato**
2. Crea slot SOLO dalle 19:00 alle 23:00
3. Non creare slot per il pranzo (11:00-15:00)
4. Risultato: Gli utenti possono prenotare SOLO per la cena sabatina

---

## 🏠 STEP 3: Aree del Ristorante

**Dove:** Admin → Impostazioni → Sezione "Aree"

### Cosa sono le Aree?

Le aree dividono il ristorante in sezioni (es. "Sala principale", "Veranda", "Patio"). Ogni area ha:

- Un nome identificativo
- Un numero di tavoli
- Un numero di **coperti totali** (posti a sedere)

### Come crearle:

#### Esempio 1: Ristorante con 2 aree

**Area: Sala Principale**

- Nome: `Sala Principale`
- Numero tavoli: 10
- Coperti totali: 50 (10 tavoli × 5 coperti medi)

**Area: Veranda**

- Nome: `Veranda`
- Numero tavoli: 5
- Coperti totali: 20 (5 tavoli × 4 coperti medi)

**Totale Ristorante:** 15 tavoli, 70 coperti

### ⚠️ Regole Importanti:

1. **Coperti Totali Aree:** La somma di tutti i coperti non deve superare la capienza globale
   - Esempio: Se capienza globale = 100, allora Sala (50) + Veranda (20) + Patio (30) = 100 ✅
2. **Ogni Tavolo ha Capienza:** Nel prossimo step (Piantina Tavoli), ogni tavolo avrà una capienza singola
   - Esempio: Tavolo 1 = 4 coperti, Tavolo 2 = 6 coperti, ecc.

3. **Controllo Prenotazioni:** Il sistema controlla:
   - I posti disponibili nello **slot orario**
   - I posti disponibili nell'**area**
   - La capienza **globale** del ristorante
   - Se tutto OK → prenotazione confermata
   - Se no → offre lista d'attesa

---

## ✅ STEP 4: Conferma & Attivazione

**Dove:** Admin → Impostazioni → Pulsante "Salva Configurazione"

### Cosa succede:

1. ✅ Sistema verifica tutte le impostazioni
2. ✅ Controlla che slot + aree + capienza siano coerenti
3. ✅ Mostra un riepilogo di tutto (vedi sotto)
4. ✅ Salva la configurazione
5. ✅ **Ristorante ATTIVO** - Pronti per le prenotazioni!

### Riepilogo Configurazione (Esempio):

╔════════════════════════════════════════════╗
║ SOLSTITIUM - CONFIGURAZIONE SALVATA ║
╠════════════════════════════════════════════╣
║ Capienza Globale: 100 persone ║
║ Orari Apertura: 11:00 - 23:00 ║
║ Giorni Chiusi: Lunedì ║
║ Slot Orari Attivi: 32 slot ║
║ Aree Configurate: 2 aree ║
║ - Sala Principale 50 coperti ║
║ - Veranda 20 coperti ║
║ Totale Coperti: 70 / 100 ║
║ ║
║ ✅ SISTEMA PRONTO PER LE PRENOTAZIONI! ║
╚════════════════════════════════════════════╝

### Prossimi Step:

1. 📅 **Prenotazioni:** Accedi a `Prenotazioni & Lista d'Attesa` per gestire i booking
2. 📱 **Check-in:** Configura il sistema di check-in mobile
3. 📊 **Dashboard:** Visualizza le prenotazioni in tempo reale

---

## 🆘 Troubleshooting

### ❌ Errore: "Slot orari non coerenti"

**Causa:** Gli slot orari hanno una capienza totale troppo alta

**Soluzione:** Riduci la capienza dei singoli slot (es. da 30 a 20 pax per slot)

### ❌ Errore: "Area non salvata - Coperti superano capienza"

**Causa:** La somma dei coperti di tutte le aree supera la capienza globale

**Soluzione:**

- Riduci i coperti di un'area, oppure
- Aumenta la capienza globale

### ❌ Errore: "Giorni di chiusura non validi"

**Causa:** Hai chiuso il ristorante TUTTI i giorni

**Soluzione:** Lascia almeno alcuni giorni aperti

---

## 📞 Support

Domande? Contatta il team Solstitium:

- Email: support@solstitium.it
- WhatsApp: +39 123 456 7890

---

**Versione 1.0** - 24 Novembre 2025
_Prossimo aggiornamento quando aggiungeremo la Piantina Tavoli_
