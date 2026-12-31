const { useState, useEffect } = React;
const VERSION = 'v1.4.0';

const CHANGELOG = [
  {
    version: 'v1.4.0',
    date: '2026-12-31',
    changes: [
      'Fixed: XP per PC now splits base XP, which is what players earn. Adjusted XP is only used to rate difficulty',
      'Fixed: you can clear the party size and monster count boxes and type a new number',
      'Undo a deleted encounter or entry',
      'Duplicate an encounter',
      'Notes on each encounter, included in copied results',
      'Buttons and fields are labelled for screen readers',
    ],
  },
  {
    version: 'v1.3.0',
    date: '2026-12-30',
    changes: [
      'Your session is saved in this browser and is still there after a refresh',
      'Party level, and an Easy / Medium / Hard / Deadly rating for each encounter and the session total',
      'New Session button clears the encounters and session name, and keeps your party',
    ],
  },
  {
    version: 'v1.2.1',
    date: '2026-12-30',
    changes: [
      'Libraries are locked to exact, verified versions',
    ],
  },
  {
    version: 'v1.2.0',
    date: '2026-04-27',
    changes: [
      'Added version number and changelog modal',
    ],
  },
  {
    version: 'v1.1.0',
    date: '2026-04-27',
    changes: [
      'Added Session field — included in copied output when filled in',
      'Added delete buttons for encounters and entries',
    ],
  },
  {
    version: 'v1.0.0',
    date: '2026-04-27',
    changes: [
      'Initial release',
      'Track XP across multiple encounters with D&D 5e encounter multipliers',
      'Copy full session summary to clipboard',
    ],
  },
];

const MONSTER_XP = {
  'CR 0': 10,
  'CR 1/8': 25,
  'CR 1/4': 50,
  'CR 1/2': 100,
  'CR 1': 200,
  'CR 2': 450,
  'CR 3': 700,
  'CR 4': 1100,
  'CR 5': 1800,
  'CR 6': 2300,
  'CR 7': 2900,
  'CR 8': 3900,
  'CR 9': 5000,
  'CR 10': 5900,
  'CR 11': 7200,
  'CR 12': 8400,
  'CR 13': 10000,
  'CR 14': 11500,
  'CR 15': 13000,
  'CR 16': 15000,
  'CR 17': 18000,
  'CR 18': 20000,
  'CR 19': 22000,
  'CR 20': 25000,
  'CR 21': 33000,
  'CR 22': 41000,
  'CR 23': 50000,
  'CR 24': 62000,
  'CR 25': 75000,
  'CR 26': 90000,
  'CR 27': 105000,
  'CR 28': 120000,
  'CR 29': 135000,
  'CR 30': 155000
};

// D&D 5e XP thresholds per character, by level: [easy, medium, hard, deadly]
const XP_THRESHOLDS = {
  1: [25, 50, 75, 100],
  2: [50, 100, 150, 200],
  3: [75, 150, 225, 400],
  4: [125, 250, 375, 500],
  5: [250, 500, 750, 1100],
  6: [300, 600, 900, 1400],
  7: [350, 750, 1100, 1700],
  8: [450, 900, 1400, 2100],
  9: [550, 1100, 1600, 2400],
  10: [600, 1200, 1900, 2800],
  11: [800, 1600, 2400, 3600],
  12: [1000, 2000, 3000, 4500],
  13: [1100, 2200, 3400, 5100],
  14: [1250, 2500, 3800, 5700],
  15: [1400, 2800, 4300, 6400],
  16: [1600, 3200, 4800, 7200],
  17: [2000, 3900, 5900, 8800],
  18: [2100, 4200, 6300, 9500],
  19: [2400, 4900, 7300, 10900],
  20: [2800, 5700, 8500, 12700],
};

const DIFFICULTIES = [
  { label: 'Easy', color: 'text-green-400' },
  { label: 'Medium', color: 'text-yellow-300' },
  { label: 'Hard', color: 'text-orange-400' },
  { label: 'Deadly', color: 'text-red-400' },
];

// Adjusted XP against the whole party's thresholds. Null when there is nothing to rate.
const rateDifficulty = (xp, partyLevel, numPCs) => {
  if (xp === 0) return null;
  const reached = XP_THRESHOLDS[partyLevel].filter(t => xp >= t * numPCs).length;
  return reached === 0 ? { label: 'Below Easy', color: 'text-slate-300' } : DIFFICULTIES[reached - 1];
};

const MAX_PCS = 20;
const MAX_COUNT = 999;
const MAX_NOTES = 2000;
const MAX_UNDO = 20;

const baseXPOf = (encounter) =>
  encounter.monsters.reduce((total, m) => total + MONSTER_XP[m.cr] * m.count, 0);

const monsterTotal = (encounter) => encounter.monsters.reduce((sum, m) => sum + m.count, 0);

// Date.now() alone can repeat when two things are made in the same millisecond.
let lastId = 0;
const newId = () => (lastId = Math.max(Date.now(), lastId + 1));

const insertAt = (list, index, item) => [...list.slice(0, index), item, ...list.slice(index)];

const inputClass = 'bg-slate-600 text-white rounded border border-slate-500 focus:border-amber-400 focus:outline-none text-base';

// Keeps what is being typed (even nothing) until the field loses focus, and only
// passes whole numbers inside the limits to the rest of the page.
function NumberInput({ value, min, max, onChange, ...props }) {
  const [draft, setDraft] = useState(null);
  return (
    <input
      {...props}
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      value={draft === null ? value : draft}
      onChange={(e) => {
        setDraft(e.target.value);
        const typed = Number(e.target.value);
        if (Number.isInteger(typed) && typed >= min) onChange(Math.min(typed, max));
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  );
}

// lucide swaps the <i> for an <svg> behind React's back, so React only ever adds
// or removes the wrapper around it.
function Icon({ name, className = 'w-5 h-5' }) {
  return (
    <span key={name} aria-hidden="true" className="inline-flex">
      <i data-lucide={name} className={className}></i>
    </span>
  );
}

const STORAGE_KEY = 'encounter-xp-tracker';

const DEFAULTS = { encounters: [], numPCs: 4, partyLevel: 1, session: '' };

const wholeNumber = (value, min, max, fallback) =>
  Number.isInteger(value) && value >= min && value <= max ? value : fallback;

const text = (value) => (typeof value === 'string' ? value : '');

// Reads the saved session, dropping anything damaged so a bad save can't break the page.
const loadSaved = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || typeof saved !== 'object') return DEFAULTS;
    const list = (value) => (Array.isArray(value) ? value.filter(v => v && typeof v === 'object') : []);
    return {
      encounters: list(saved.encounters).map((e, i) => ({
        id: i,
        name: text(e.name),
        notes: text(e.notes).slice(0, MAX_NOTES),
        monsters: list(e.monsters)
          .filter(m => Object.keys(MONSTER_XP).includes(m.cr))
          .map((m, j) => ({ id: j, cr: m.cr, count: wholeNumber(m.count, 1, Infinity, 1), name: text(m.name) })),
      })),
      numPCs: Math.min(wholeNumber(saved.numPCs, 1, Infinity, DEFAULTS.numPCs), MAX_PCS),
      partyLevel: wholeNumber(saved.partyLevel, 1, 20, DEFAULTS.partyLevel),
      session: text(saved.session),
    };
  } catch (err) {
    return DEFAULTS; // corrupt save, or storage is blocked
  }
};

function XPTracker() {
  const [saved] = useState(loadSaved);
  const [encounters, setEncounters] = useState(saved.encounters);
  const [newEncounterName, setNewEncounterName] = useState('');
  const [numPCs, setNumPCs] = useState(saved.numPCs);
  const [partyLevel, setPartyLevel] = useState(saved.partyLevel);
  const [session, setSession] = useState(saved.session);
  const [saveFailed, setSaveFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showChangelog, setShowChangelog] = useState(false);
  const [deleted, setDeleted] = useState([]); // newest last, for Undo
  const [openNotes, setOpenNotes] = useState({});

  useEffect(() => { lucide.createIcons(); });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ encounters, numPCs, partyLevel, session }));
      setSaveFailed(false);
    } catch (err) {
      setSaveFailed(true);
    }
  }, [encounters, numPCs, partyLevel, session]);

  const newSession = () => {
    if (!window.confirm('Clear all encounters and the session name? Your party size and level stay.')) return;
    setEncounters([]);
    setSession('');
    setDeleted([]);
  };

  const getEncounterMultiplier = (monsterCount) => {
    if (monsterCount === 0) return 1;
    if (monsterCount === 1) return 1;
    if (monsterCount === 2) return 1.5;
    if (monsterCount >= 3 && monsterCount <= 6) return 2;
    if (monsterCount >= 7 && monsterCount <= 10) return 2.5;
    if (monsterCount >= 11 && monsterCount <= 14) return 3;
    return 4;
  };

  // Base XP times the multiplier. Rates difficulty only; it is not XP the party earns.
  const adjustedXPOf = (encounter) =>
    Math.floor(baseXPOf(encounter) * getEncounterMultiplier(monsterTotal(encounter)));

  const updateEncounter = (encounterId, field, value) => {
    setEncounters(encounters.map(e => (e.id === encounterId ? { ...e, [field]: value } : e)));
  };

  const addEncounter = () => {
    const name = newEncounterName.trim() || `Encounter ${encounters.length + 1}`;
    setEncounters([...encounters, { id: newId(), name, notes: '', monsters: [] }]);
    setNewEncounterName('');
  };

  const duplicateEncounter = (index) => {
    const original = encounters[index];
    const copy = {
      ...original,
      id: newId(),
      name: `Copy of ${original.name}`,
      monsters: original.monsters.map(m => ({ ...m })),
    };
    setEncounters(insertAt(encounters, index + 1, copy));
  };

  const remember = (item) => setDeleted([...deleted, item].slice(-MAX_UNDO));

  const deleteEncounter = (index) => {
    const encounter = encounters[index];
    remember({ label: encounter.name || 'encounter', encounter, index });
    setEncounters(encounters.filter((e, i) => i !== index));
  };

  const undoDelete = () => {
    const last = deleted[deleted.length - 1];
    if (!last) return;
    if (last.encounter) {
      setEncounters(insertAt(encounters, last.index, last.encounter));
    } else {
      setEncounters(encounters.map(e => (e.id === last.encounterId
        ? { ...e, monsters: insertAt(e.monsters, last.index, last.monster) }
        : e)));
    }
    setDeleted(deleted.slice(0, -1));
  };

  const addMonster = (encounterId) => {
    setEncounters(encounters.map(e => {
      if (e.id === encounterId) {
        return {
          ...e,
          monsters: [...e.monsters, { id: newId(), cr: 'CR 1', count: 1, name: '' }]
        };
      }
      return e;
    }));
  };

  const updateMonster = (encounterId, monsterId, field, value) => {
    setEncounters(encounters.map(e => {
      if (e.id === encounterId) {
        return {
          ...e,
          monsters: e.monsters.map(m => {
            if (m.id === monsterId) {
              return { ...m, [field]: value };
            }
            return m;
          })
        };
      }
      return e;
    }));
  };

  const deleteMonster = (encounterId, monsterId) => {
    const encounter = encounters.find(e => e.id === encounterId);
    const index = encounter.monsters.findIndex(m => m.id === monsterId);
    const monster = encounter.monsters[index];
    remember({ label: `${monster.count}x ${monster.name || monster.cr}`, encounterId, monster, index });
    setEncounters(encounters.map(e => {
      if (e.id === encounterId) {
        return {
          ...e,
          monsters: e.monsters.filter(m => m.id !== monsterId)
        };
      }
      return e;
    }));
  };

  const totalXP = encounters.reduce((sum, e) => sum + baseXPOf(e), 0);
  const totalAdjustedXP = encounters.reduce((sum, e) => sum + adjustedXPOf(e), 0);
  const totalDifficulty = rateDifficulty(totalAdjustedXP, partyLevel, numPCs);
  const xpPerPC = Math.floor(totalXP / numPCs);
  const lastDeleted = deleted[deleted.length - 1];

  const copyResults = () => {
    let text = `ENCOUNTER XP SUMMARY\n`;
    text += `${'='.repeat(50)}\n\n`;
    if (session.trim()) text += `Session: ${session.trim()}\n`;
    text += `Party Size: ${numPCs} PCs\n`;
    text += `Party Level: ${partyLevel}\n\n`;
    
    encounters.forEach((encounter, index) => {
      const baseXP = baseXPOf(encounter);
      const totalMonsters = monsterTotal(encounter);
      const multiplier = getEncounterMultiplier(totalMonsters);
      const adjustedXP = adjustedXPOf(encounter);
      
      if (index > 0) {
        text += `\n`;
      }
      text += `${index + 1}. ${encounter.name}\n`;
      text += `${'-'.repeat(50)}\n`;
      const notes = (encounter.notes || '').trim();
      if (notes) text += `   Notes: ${notes.replace(/\n/g, '\n          ')}\n\n`;
      
      encounter.monsters.forEach(monster => {
        const label = monster.name ? `${monster.name} (${monster.cr})` : monster.cr;
        text += `   ${monster.count}x ${label} (${MONSTER_XP[monster.cr]} XP each) = ${(MONSTER_XP[monster.cr] * monster.count).toLocaleString()} XP\n`;
      });
      
      text += `\n   Total Monsters: ${totalMonsters}\n`;
      text += `   Base XP (awarded): ${baseXP.toLocaleString()}\n`;
      text += `   Multiplier: x${multiplier}\n`;
      text += `   Adjusted XP (difficulty only): ${adjustedXP.toLocaleString()}\n`;
      const difficulty = rateDifficulty(adjustedXP, partyLevel, numPCs);
      if (difficulty) text += `   Difficulty: ${difficulty.label}\n`;
      text += `\n`;
    });
    
    text += `${'='.repeat(50)}\n`;
    text += `TOTAL XP AWARDED (base): ${totalXP.toLocaleString()}\n`;
    text += `XP PER PC: ${xpPerPC.toLocaleString()}\n`;
    
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }).catch(() => {
        fallbackCopy(text);
      });
    } else {
      fallbackCopy(text);
    }
  };
  
  const fallbackCopy = (text) => {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Copy failed:', err);
    }
    document.body.removeChild(textarea);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 p-3 sm:p-6">
      <div className="max-w-4xl mx-auto">
        <div className="bg-slate-800 rounded-lg shadow-2xl p-4 sm:p-6 mb-4 sm:mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold text-amber-400 mb-2">Encounter XP Tracker</h1>
          <p className="text-slate-300 mb-4 text-sm sm:text-base">Track experience points from multiple combat encounters</p>
          
          <div className="mb-4 flex flex-col sm:flex-row items-start sm:items-center sm:flex-wrap gap-4 bg-slate-700 p-3 sm:p-4 rounded">
            <div className="flex items-center gap-3">
              <label htmlFor="party-size" className="text-slate-300 font-semibold text-sm sm:text-base">Number of PCs:</label>
              <NumberInput
                id="party-size"
                min={1}
                max={MAX_PCS}
                value={numPCs}
                onChange={setNumPCs}
                className={`w-20 px-3 py-2 ${inputClass}`}
              />
            </div>
            <div className="flex items-center gap-3">
              <label htmlFor="party-level" className="text-slate-300 font-semibold text-sm sm:text-base">Party level:</label>
              <select
                id="party-level"
                value={partyLevel}
                onChange={(e) => setPartyLevel(Number(e.target.value))}
                className="w-20 px-3 py-2 bg-slate-600 text-white rounded border border-slate-500 focus:border-amber-400 focus:outline-none text-base"
              >
                {Object.keys(XP_THRESHOLDS).map(level => (
                  <option key={level} value={level}>{level}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-3">
              <label htmlFor="session-name" className="text-slate-300 font-semibold text-sm sm:text-base">Session:</label>
              <input
                id="session-name"
                type="text"
                value={session}
                onChange={(e) => setSession(e.target.value)}
                placeholder="e.g. Session 12"
                className="px-3 py-2 bg-slate-600 text-white rounded border border-slate-500 focus:border-amber-400 focus:outline-none text-base"
              />
            </div>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-2 mb-4">
            <input
              type="text"
              value={newEncounterName}
              onChange={(e) => setNewEncounterName(e.target.value)}
              placeholder="Encounter name (optional)"
              aria-label="New encounter name"
              className="flex-1 px-4 py-3 sm:py-2 bg-slate-700 text-white rounded border border-slate-600 focus:border-amber-400 focus:outline-none text-base"
              onKeyPress={(e) => e.key === 'Enter' && addEncounter()}
            />
            <button
              onClick={addEncounter}
              className="px-6 py-3 sm:py-2 bg-amber-500 hover:bg-amber-600 text-slate-900 font-semibold rounded flex items-center justify-center gap-2 transition-colors text-base"
            >
              <Icon name="plus" />
              <span className="sm:inline">Add Encounter</span>
            </button>
          </div>

          {encounters.length > 0 && (
            <div className="bg-slate-700 rounded p-4">
              <div className="text-center mb-3">
                <span className="text-slate-300 text-base sm:text-lg">Total XP awarded: </span>
                <span className="text-amber-400 text-xl sm:text-2xl font-bold">{totalXP.toLocaleString()}</span>
              </div>
              <div className="text-center pt-3 mb-3 border-t border-slate-600">
                <span className="text-slate-300 text-base sm:text-lg">XP per PC: </span>
                <span className="text-green-400 text-xl sm:text-2xl font-bold">{xpPerPC.toLocaleString()}</span>
              </div>
              {totalDifficulty && (
                <p className="text-slate-300 text-sm text-center pt-3 mb-3 border-t border-slate-600">
                  As one fight: <span className={`font-semibold ${totalDifficulty.color}`}>{totalDifficulty.label}</span>
                  <span className="block text-slate-400 text-xs mt-1">
                    Rated on {totalAdjustedXP.toLocaleString()} adjusted XP, which is not awarded
                  </span>
                </p>
              )}
              <button
                onClick={copyResults}
                className="w-full py-3 sm:py-2 bg-slate-600 hover:bg-slate-500 text-amber-400 font-semibold rounded flex items-center justify-center gap-2 transition-colors text-base"
              >
                {copied ? (
                  <>
                    <Icon name="check" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Icon name="copy" />
                    Copy Results
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        <div className="space-y-4">
          {encounters.map((encounter, index) => {
            const difficulty = rateDifficulty(adjustedXPOf(encounter), partyLevel, numPCs);
            const title = encounter.name || `encounter ${index + 1}`;
            const notesOpen = Boolean(openNotes[encounter.id]);
            const notes = encounter.notes || '';
            return (
            <div key={encounter.id} className="bg-slate-800 rounded-lg shadow-lg p-4 sm:p-6">
              <div className="flex justify-between items-start mb-4 gap-2">
                <input
                  type="text"
                  value={encounter.name}
                  onChange={(e) => updateEncounter(encounter.id, 'name', e.target.value)}
                  aria-label="Encounter name"
                  className="min-w-0 text-lg sm:text-xl font-bold text-amber-400 bg-transparent border-b-2 border-transparent hover:border-amber-400 focus:border-amber-400 focus:outline-none flex-1"
                />
                <button
                  onClick={() => duplicateEncounter(index)}
                  aria-label={`Duplicate ${title}`}
                  title="Duplicate encounter"
                  className="text-slate-300 hover:text-amber-400 transition-colors flex-shrink-0 p-2"
                >
                  <Icon name="copy-plus" />
                </button>
                <button
                  onClick={() => deleteEncounter(index)}
                  aria-label={`Delete ${title}`}
                  title="Delete encounter"
                  className="text-red-400 hover:text-red-300 transition-colors flex-shrink-0 p-2"
                >
                  <Icon name="trash-2" />
                </button>
              </div>
              <div className="mb-4">
                <div className="text-slate-400 text-sm space-y-1">
                  <p>Monsters: {monsterTotal(encounter)}</p>
                  <p className="text-amber-400 font-semibold">Base XP (awarded): {baseXPOf(encounter).toLocaleString()}</p>
                  <p>Multiplier: x{getEncounterMultiplier(monsterTotal(encounter))}</p>
                  <p>Adjusted XP (difficulty only): {adjustedXPOf(encounter).toLocaleString()}</p>
                  {difficulty && (
                    <p>Difficulty: <span className={`font-semibold ${difficulty.color}`}>{difficulty.label}</span></p>
                  )}
                </div>
              </div>

              <div className="mb-4">
                <button
                  onClick={() => setOpenNotes({ ...openNotes, [encounter.id]: !notesOpen })}
                  aria-expanded={notesOpen}
                  className="flex items-center gap-1 py-2 text-slate-300 hover:text-amber-400 text-sm font-semibold transition-colors"
                >
                  <Icon name={notesOpen ? 'chevron-down' : 'chevron-right'} className="w-4 h-4" />
                  Notes
                </button>
                {notesOpen ? (
                  <textarea
                    value={notes}
                    onChange={(e) => updateEncounter(encounter.id, 'notes', e.target.value)}
                    aria-label={`Notes for ${title}`}
                    placeholder="e.g. Cave ambush, the party was surprised"
                    maxLength={MAX_NOTES}
                    rows={3}
                    className={`w-full px-3 py-2 ${inputClass}`}
                  />
                ) : (
                  notes.trim() && <p className="text-slate-400 text-sm truncate">{notes}</p>
                )}
              </div>

              <div className="space-y-3 mb-3">
                {encounter.monsters.map((monster) => (
                  <div key={monster.id} className="bg-slate-700 p-3 rounded">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={monster.name || ''}
                        onChange={(e) => updateMonster(encounter.id, monster.id, 'name', e.target.value)}
                        placeholder="Name (optional)"
                        aria-label="Monster name"
                        className="w-full sm:flex-1 px-3 py-2.5 sm:py-2 bg-slate-600 text-white rounded border border-slate-500 focus:border-amber-400 focus:outline-none text-base"
                      />
                      <div className="flex gap-2">
                        <select
                          value={monster.cr}
                          onChange={(e) => updateMonster(encounter.id, monster.id, 'cr', e.target.value)}
                          aria-label="Challenge rating"
                          className="flex-1 sm:w-44 px-3 py-2.5 sm:py-2 bg-slate-600 text-white rounded border border-slate-500 focus:border-amber-400 focus:outline-none text-base"
                        >
                          {Object.keys(MONSTER_XP).map(cr => (
                            <option key={cr} value={cr}>
                              {cr} ({MONSTER_XP[cr]} XP)
                            </option>
                          ))}
                        </select>
                        <NumberInput
                          min={1}
                          max={MAX_COUNT}
                          value={monster.count}
                          onChange={(count) => updateMonster(encounter.id, monster.id, 'count', count)}
                          aria-label="Number of monsters"
                          className={`w-20 px-3 py-2.5 sm:py-2 text-center ${inputClass}`}
                        />
                      </div>
                    </div>
                    <div className="flex justify-between items-center mt-2">
                      <span className="text-slate-300 text-sm font-semibold">
                        {(MONSTER_XP[monster.cr] * monster.count).toLocaleString()} XP
                      </span>
                      <button
                        onClick={() => deleteMonster(encounter.id, monster.id)}
                        aria-label={`Delete ${monster.name || monster.cr} entry`}
                        title="Delete entry"
                        className="text-red-400 hover:text-red-300 transition-colors p-2 -m-2"
                      >
                        <Icon name="x" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <button
                onClick={() => addMonster(encounter.id)}
                className="w-full py-3 sm:py-2 bg-slate-600 hover:bg-slate-500 text-amber-400 font-semibold rounded flex items-center justify-center gap-2 transition-colors text-base"
              >
                <Icon name="plus" />
                Add Entry
              </button>
            </div>
            );
          })}
        </div>

        {encounters.length === 0 && (
          <div className="text-center text-slate-400 py-12">
            <p className="text-base sm:text-lg">No encounters yet. Create one to start tracking XP!</p>
          </div>
        )}

        {saveFailed && (
          <p role="status" className="text-center text-orange-400 text-sm mt-6">
            This browser isn't letting the page save, so a refresh will lose your session.
          </p>
        )}

        <div className="flex justify-center items-center gap-3 mt-6 pb-2">
          {(encounters.length > 0 || session) && (
            <>
              <button
                onClick={newSession}
                className="text-slate-400 hover:text-slate-200 text-xs transition-colors"
              >
                New Session
              </button>
              <span className="text-slate-600 text-xs">·</span>
            </>
          )}
          <a
            href="https://nerdygerdy.net/"
            className="text-slate-400 hover:text-slate-200 text-xs transition-colors"
          >
            More from Nerdy Gerdy Games
          </a>
          <span className="text-slate-700 text-xs">·</span>
          <button
            onClick={() => setShowChangelog(true)}
            className="text-slate-600 hover:text-slate-400 text-xs transition-colors"
          >
            {VERSION}
          </button>
        </div>
      </div>

      {lastDeleted && <div className="h-20"></div>}

      <div role="status" className="fixed inset-x-0 bottom-0 z-40 p-3 flex justify-center pointer-events-none">
        {lastDeleted && (
          <div className="pointer-events-auto w-full max-w-md flex items-center gap-2 bg-slate-700 border border-slate-500 rounded-lg shadow-2xl pl-4 pr-2 py-2">
            <span className="flex-1 min-w-0 truncate text-slate-200 text-sm">Deleted {lastDeleted.label}</span>
            <button
              onClick={undoDelete}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-900 font-semibold rounded text-sm"
            >
              Undo
            </button>
            <button
              onClick={() => setDeleted([])}
              aria-label="Dismiss"
              className="flex p-2 text-slate-400 hover:text-white"
            >
              <Icon name="x" />
            </button>
          </div>
        )}
      </div>

      {showChangelog && (
        <div
          className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4"
          onClick={() => setShowChangelog(false)}
        >
          <div
            className="bg-slate-800 rounded-lg shadow-2xl w-full max-w-md max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center p-5 border-b border-slate-700">
              <h2 className="text-lg font-bold text-amber-400">Changelog</h2>
              <button
                onClick={() => setShowChangelog(false)}
                aria-label="Close changelog"
                className="text-slate-400 hover:text-white transition-colors"
              >
                <Icon name="x" />
              </button>
            </div>
            <div className="p-5 space-y-6">
              {CHANGELOG.map((entry) => (
                <div key={entry.version}>
                  <div className="flex items-baseline gap-3 mb-2">
                    <span className="text-amber-400 font-bold">{entry.version}</span>
                    <span className="text-slate-500 text-xs">{entry.date}</span>
                  </div>
                  <ul className="space-y-1">
                    {entry.changes.map((change, i) => (
                      <li key={i} className="text-slate-300 text-sm flex gap-2">
                        <span className="text-slate-500 select-none">–</span>
                        {change}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


ReactDOM.render(<XPTracker />, document.getElementById('root'));