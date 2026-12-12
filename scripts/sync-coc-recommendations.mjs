#!/usr/bin/env node
/**
 * Syncs T-Doll build recommendations from the public community spreadsheet:
 * "COOKED OR COOKING (C.o.C) T-Doll GF2 Analytics 0.4"
 * into public/data/recommendations.json for 100% static client-side loading.
 */

import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'public', 'data');

const SHEET_ID = '1BWMA6dQWHxfpmk7_gWn3ubeNQlCkqMETXEqIYXQW_D8';
const SHEET_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit?gid=32428219#gid=32428219`;

const TABS = [
  { name: 'Sentinel', gid: '32428219' },
  { name: 'Bulwark', gid: '2107965029' },
  { name: 'Vanguard', gid: '884830952' },
  { name: 'Support', gid: '29820949' },
];

const FIXED_KEY_NUM_TO_NODE = {
  1: '2-1',
  2: '2-3',
  3: '4-1',
  4: '4-3',
  5: '6-1',
  6: '6-3',
};

const DOLL_NAME_ALIASES = {
  dushnevnaya: 'dushevnaya',
  'ots-14 / negroza': 'ots-14',
  colphene: 'colphne',
  sharky: 'sharkry',
  bathilde: 'bathilde',
  'nemesis gnosis': 'nemesis-gnosis',
};

const COMMON_KEY_NAME_EXPANSIONS = [
  [/\bdush\b/gi, 'Dushevnaya'],
  [/\bphae\b/gi, 'Phaetusa'],
  [/\bliu\b/gi, 'Liushih'],
  [/\bcent\b/gi, 'Centaureissi'],
  [/\bcolph(?:ene)?\b/gi, 'Colphne'],
  [/\bzhao\b/gi, 'Zhaohui'],
  [/\bgnosis\b/gi, 'Nemesis Gnosis'],
  [/\bsharky\b/gi, 'Sharkry'],
  [/\blind\b/gi, 'Lind'],
];

const SET_PATTERNS = [
  { pattern: /\bcorrosion\s+boost\b|\bcorro\s+boost\b/i, id: 'corrosion-boost' },
  { pattern: /\bburn\s+boost\b/i, id: 'burn-boost' },
  { pattern: /\bfreeze\s+boost\b/i, id: 'freeze-boost' },
  { pattern: /\bhydro\s+boost\b/i, id: 'hydro-boost' },
  { pattern: /\belectric\s+boost\b|\belec\s+boost\b/i, id: 'electric-boost' },
  { pattern: /\bballistic\s+boost\b/i, id: 'ballistic-boost' },
  { pattern: /\bsummon\s+boost\b/i, id: 'summon-boost' },
  { pattern: /\bclose\s+assault\b/i, id: 'close-assault' },
  { pattern: /\bphase\s+strike\b/i, id: 'phase-strike' },
  { pattern: /\bemergency\s+repair\b/i, id: 'emergency-repair' },
  { pattern: /\bultimate\s+pursuit\b/i, id: 'ultimate-pursuit' },
  { pattern: /\balla?y\s+support\b/i, id: 'allay-support' },
];

function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          resolve(fetchUrl(res.headers.location));
          return;
        }
        if (res.statusCode !== 200) {
          reject(new Error(`HTTP ${res.statusCode} for ${url}`));
          return;
        }
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => resolve(body));
      })
      .on('error', reject);
  });
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      // ignore CR
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function cleanWhitespace(str) {
  return (str || '')
    .replace(/\t+/g, ' ')
    .replace(/[ ]{2,}/g, ' ')
    .trim();
}

function parseInvestmentPath(raw, rarity) {
  const cleaned = cleanWhitespace(raw).replace(/\n+/g, ' ');
  if (!cleaned || /^Fixed Keys/i.test(cleaned)) {
    return {
      raw: rarity === 4 ? 'Standard 4★ (naturally reaches V6 via recruitment)' : 'V0 usable',
      steps: [],
      note: rarity === 4 ? 'Standard 4★ unit — duplicates come naturally over time.' : undefined,
    };
  }
  const normalized = cleaned
    .replace(/\bR1\s*\?\s*V1\b/i, 'R1 > V1')
    .replace(/\(\s*I BEG\s*\)/gi, '(high priority)')
    .replace(/\s*\(R1\s*-\s*R6\s*see notes\)/i, '')
    .replace(/\byoull get them all eventually\b/i, 'Free welfare unit (all dupes obtainable)')
    .replace(/^free unit$/i, 'Free welfare unit');

  const steps = [];
  if (normalized.includes('>')) {
    const parts = normalized.split(/>=?/);
    for (const part of parts) {
      const p = part.trim();
      if (p) steps.push(p);
    }
  }
  return {
    raw: normalized,
    steps,
  };
}

function parseFixedKeys(raw) {
  const cleaned = cleanWhitespace(raw)
    .replace(/\n+/g, ' ')
    .replace(/&?\s*whatever tbh/i, '(3rd slot flexible)')
    .replace(/\(shes that good\)/gi, '')
    .trim();

  // Extract unique key numbers 1..6 in order of appearance, skipping numbers inside V# (e.g. V5, V2)
  const strippedVertebrae = cleaned.replace(/\b[vVrR]\d\b/g, '');
  const nums = [];
  for (const m of strippedVertebrae.matchAll(/\b([1-6])\b/g)) {
    const n = Number(m[1]);
    if (!nums.includes(n)) nums.push(n);
  }
  const primaryNumbers = nums.slice(0, 3);
  const primaryNodes = primaryNumbers.map((n) => FIXED_KEY_NUM_TO_NODE[n]);

  return {
    raw: cleaned,
    primaryNumbers,
    primaryNodes,
  };
}

function parseCommonKeys(raw) {
  let cleaned = (raw || '').trim();
  for (const [regex, replacement] of COMMON_KEY_NAME_EXPANSIONS) {
    cleaned = cleaned.replace(regex, replacement);
  }
  const lines = cleaned
    .split(/\n+/)
    .map((l) => cleanWhitespace(l))
    .filter(Boolean);

  const groups = [];
  for (const line of lines) {
    const colonIdx = line.indexOf(':');
    if (colonIdx > 0 && colonIdx <= 12) {
      const label = line.slice(0, colonIdx).trim();
      const rest = line.slice(colonIdx + 1).trim();
      const items = rest
        .split(/[,/>]+/)
        .map((s) => s.replace(/\*/g, '').trim())
        .filter(Boolean);
      groups.push({ label, items });
    } else {
      const splitPattern = line.includes(',') || line.includes('>') ? /[,>]+/ : /\s+/;
      // Handle "Koleda Liu Florence" vs "Vector (w/ Loreley), Dushevnaya"
      const items = line.includes('(')
        ? line.split(/[,>]+/).map((s) => s.trim()).filter(Boolean)
        : line.split(splitPattern).map((s) => s.trim()).filter(Boolean);
      groups.push({ label: 'Recommended', items });
    }
  }

  return {
    raw: lines.join(' | '),
    groups,
  };
}

function parseStatPriority(raw) {
  const lines = (raw || '')
    .split(/\n+/)
    .map((l) => cleanWhitespace(l).replace(/\s+or\s*$/i, '').trim())
    .filter(Boolean);

  const combined = lines.join(' | ');
  const orderedKeys = [];
  const pushKey = (k) => {
    if (!orderedKeys.includes(k)) orderedKeys.push(k);
  };

  // Tokenize first main stat line (or full combined) in exact priority order
  const scanTarget = combined
    .replace(/ATK\s*%/gi, ' __atkPct__ ')
    .replace(/HP\s*%/gi, ' __hpPct__ ')
    .replace(/DEF\s*%/gi, ' __defPct__ ')
    .replace(/CRIT\s*DMG/gi, ' __critDmg__ ')
    .replace(/\bCRIT(?:\s*RATE)?\b/gi, ' __critRate__ ')
    .replace(/\bATK\b/gi, ' __atk__ ')
    .replace(/\bHP\b/gi, ' __hp__ ')
    .replace(/\bDEF\b/gi, ' __def__ ');

  for (const m of scanTarget.matchAll(/__(atkPct|hpPct|defPct|critDmg|critRate|atk|hp|def)__/g)) {
    pushKey(m[1]);
  }

  // Extract optional special note if multi-line or contains specific threshold/mode instructions
  let note;
  if (lines.length > 1 || /600|V0-V5|Damage:|Tank:|CRIT\(1\)/i.test(combined)) {
    note = combined
      .replace(/Get your ATK to 600 first\s*\|\s*/i, 'Reach 600 ATK first; then ')
      .replace(/\s*\|\s*/g, ' • ');
  }

  return {
    raw: combined.replace(/\s*\|\s*/g, ' / '),
    orderedKeys: orderedKeys.length > 0 ? orderedKeys : ['atkPct', 'atk', 'critRate', 'critDmg'],
    ...(note ? { note } : {}),
  };
}

function parseAttachments(raw) {
  const cleaned = cleanWhitespace(raw).replace(/\n+/g, ' ');
  const found = [];

  // Find every matching set in order of appearance
  const matches = [];
  for (const { pattern, id } of SET_PATTERNS) {
    const m = pattern.exec(cleaned);
    if (m) {
      matches.push({ index: m.index, id });
    }
  }
  matches.sort((a, b) => a.index - b.index);
  for (const item of matches) {
    if (!found.includes(item.id)) found.push(item.id);
  }

  let primaryId = found[0] ?? null;
  let fallbackId = found[1] ?? null;
  let note;

  if (/Any Phase Boost/i.test(cleaned)) {
    primaryId = 'phase-strike';
    note = 'Any elemental Phase Boost matching squad element (or Phase Strike).';
  } else if (/\(.*?\)/.test(cleaned)) {
    note = cleaned;
  }

  return {
    raw: cleaned,
    primaryId,
    ...(fallbackId ? { fallbackId } : {}),
    ...(note ? { note } : {}),
  };
}

function sanitizeRoleTags(rawNotes, fallbackNotes) {
  const source = rawNotes && !/^https?:\/\//i.test(rawNotes.trim()) ? rawNotes : fallbackNotes || '';
  const banned = /\b(sex|succ|dick|dicc|fuck|shit|bitch|cunt)\b|https?:\/\//i;
  return source
    .split(/\n+/)
    .map((line) => cleanWhitespace(line))
    .filter((line) => line.length > 0 && line.length <= 36 && !banned.test(line))
    .slice(0, 6);
}

async function main() {
  const dolls = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'dolls.json'), 'utf8'));
  const weaponsCatalog = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'weapons.json'), 'utf8'));
  const dollById = new Map(dolls.map((d) => [d.id, d]));
  const dollByNameLower = new Map(dolls.map((d) => [d.name.toLowerCase(), d]));
  const weaponBySigDoll = new Map(
    weaponsCatalog.weapons.filter((w) => w.signatureDollId).map((w) => [w.signatureDollId, w]),
  );
  const weaponById = new Map(weaponsCatalog.weapons.map((w) => [w.id, w]));
  const weaponByNameLower = new Map(weaponsCatalog.weapons.map((w) => [w.name.toLowerCase(), w]));

  const recommendations = {};

  for (const tab of TABS) {
    const csv = await fetchUrl(
      `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&gid=${tab.gid}`,
    );
    const rows = parseCsv(csv);

    for (let r = 0; r < rows.length; r++) {
      const c1 = (rows[r][1] || '').trim();
      const c3 = (rows[r][3] || '').trim();
      if (!c1 || !/Signature\s*Weapon/i.test(c3)) continue;

      const rawName = c1
        .replace(/\s+(Elite|Standard)$/i, '')
        .replace(/\s+/g, ' ')
        .trim();
      const lower = rawName.toLowerCase();
      const dollId = DOLL_NAME_ALIASES[lower] ?? dollByNameLower.get(lower)?.id;
      if (!dollId || !dollById.has(dollId)) {
        console.warn(`Skipping unmapped sheet entry: "${rawName}" (${tab.name})`);
        continue;
      }

      const doll = dollById.get(dollId);
      const sigWpnRaw = cleanWhitespace(rows[r][8] || '');
      const localSigWeapon =
        weaponBySigDoll.get(dollId) ??
        (sigWpnRaw ? weaponByNameLower.get(sigWpnRaw.toLowerCase()) : undefined) ??
        (doll.rarity === 5 ? weaponById.get(doll.defaultWeaponId) : undefined);

      // Extract structured fields in the next 14 rows
      let invRaw = '';
      let fkRaw = '';
      let ckRaw = '';
      let statRaw = '';
      let attRaw = '';
      for (let k = 1; k <= 14 && r + k < rows.length; k++) {
        const lbl = cleanWhitespace(rows[r + k][3] || '');
        const val = rows[r + k + 1]?.[3] ?? '';
        if (/^Vertical\s+Inves/i.test(lbl) && !invRaw) invRaw = val;
        if (/^Fixed\s+Keys/i.test(lbl) && !fkRaw) fkRaw = val;
        if (/^Common\s+Keys/i.test(lbl) && !ckRaw) ckRaw = val;
        if (/^Stat\s+Priority/i.test(lbl) && !statRaw) statRaw = val;
        if (/^Attachments/i.test(lbl) && !attRaw) attRaw = val;
      }

      // Handle Koleda's real tags sitting in row +14
      const primaryNotes = rows[r][36] || '';
      const secondaryNotes =
        r + 14 < rows.length && !(rows[r + 14][1] || '').trim() ? rows[r + 14][36] || '' : '';

      recommendations[dollId] = {
        dollId,
        classTab: tab.name,
        signatureWeaponId: localSigWeapon?.id ?? null,
        signatureWeaponName: localSigWeapon?.name ?? (sigWpnRaw && !/MY DICC/i.test(sigWpnRaw) ? sigWpnRaw : null),
        investmentPath: parseInvestmentPath(invRaw, doll.rarity),
        fixedKeys: parseFixedKeys(fkRaw),
        commonKeys: parseCommonKeys(ckRaw),
        statPriority: parseStatPriority(statRaw),
        attachments: parseAttachments(attRaw),
        roleTags: sanitizeRoleTags(primaryNotes, secondaryNotes),
      };
    }
  }

  const missingDolls = dolls.filter((d) => !recommendations[d.id]).map((d) => d.id);
  if (missingDolls.length > 0) {
    throw new Error(`Missing recommendations for dolls: ${missingDolls.join(', ')}`);
  }

  const payload = {
    source: {
      name: 'C.o.C T-Doll GF2 Analytics 0.4',
      url: SHEET_URL,
      syncedAt: new Date().toISOString().slice(0, 10),
    },
    recommendations,
  };

  const outPath = path.join(DATA_DIR, 'recommendations.json');
  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(
    `Synced ${Object.keys(recommendations).length}/${dolls.length} T-Doll recommendations -> ${outPath}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
