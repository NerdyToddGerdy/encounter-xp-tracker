# D&D Encounter XP Tracker

A lightweight browser tool for Dungeon Masters to track experience points across multiple combat encounters in a single session. No install, no account — just open and go.

**Live:** https://nerdytoddgerdy.github.io/encounter-xp-tracker/

## Features

- Add multiple encounters per session, each with their own monster entries
- Select monster Challenge Rating (CR 0–30) with XP values auto-filled
- Applies official D&D 5e encounter multipliers based on total monster count
- Shows base XP, multiplier, and adjusted XP per encounter
- Shows the running total of XP awarded and the XP per PC for the full session, both from base XP
- Rates each encounter and the session total Easy, Medium, Hard or Deadly for your party's size and level
- Saves your session in the browser, so a refresh doesn't lose it; **New Session** clears it
- Optional session label (e.g. "Session 12") included in copied output
- Copy full session summary to clipboard with one click
- Duplicate an encounter to reuse its monsters and notes
- Collapsible notes on each encounter, included in copied output when filled in
- Delete encounters or individual entries, with Undo
- Laid out as a game master's ledger; long sessions repeat the totals at the foot
- Print the page for a clean paper copy, with notes in full

## Usage

1. Set the number of PCs in your party and their level
2. Optionally enter a session name
3. Click **Add Encounter** for each combat
4. Use **Add Entry** within an encounter to add monsters — choose their CR and quantity
5. Watch XP totals update live
6. Click **Copy Results** to copy the full summary to your clipboard

## Base XP and Adjusted XP

- **Base XP** is the sum of the monsters' XP. This is what the party is awarded, and what Total XP awarded and XP per PC are worked out from.
- **Adjusted XP** is base XP times the multiplier below. It is only used to rate difficulty and is never awarded.

For example, four CR 1 monsters against a party of 4 award 800 XP (200 per PC), and are rated on 1,600 adjusted XP.

## Encounter Multipliers

| Monsters | Multiplier |
|----------|------------|
| 1        | ×1         |
| 2        | ×1.5       |
| 3–6      | ×2         |
| 7–10     | ×2.5       |
| 11–14    | ×3         |
| 15+      | ×4         |

## Running Locally

No build step required. Serve the directory over HTTP (browsers block local file loading):

```bash
python3 -m http.server 8080
```

Then open http://localhost:8080.

## Fonts

Alegreya and Atkinson Hyperlegible Next are served from `vendor/fonts/`, under the SIL Open Font License (texts alongside).

## More Tools

https://nerdygerdy.net/
