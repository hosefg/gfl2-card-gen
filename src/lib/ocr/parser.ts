import Fuse from 'fuse.js';
import {
  AttachmentSetEntry,
  AttachmentSlot,
  DollCatalogEntry,
  OcrParsedResult,
  StatKey,
  Substat,
  WeaponCatalogEntry,
} from '@/lib/schema';

export interface RawOcrLine {
  text: string;
  confidence: number;
  regionId?: string;
}

export interface ParserCatalogContext {
  dolls?: DollCatalogEntry[];
  weapons?: WeaponCatalogEntry[];
  attachmentSets?: AttachmentSetEntry[];
}

interface StatAliasEntry {
  alias: string;
  key: StatKey;
  preferPctKey?: StatKey;
}

const STAT_ALIASES: StatAliasEntry[] = [
  { alias: 'Attack', key: 'atk', preferPctKey: 'atkPct' },
  { alias: 'ATK', key: 'atk', preferPctKey: 'atkPct' },
  { alias: 'Attack Boost', key: 'atkPct' },
  { alias: 'ATK Boost', key: 'atkPct' },
  { alias: 'ATK %', key: 'atkPct' },

  { alias: 'Defense', key: 'def', preferPctKey: 'defPct' },
  { alias: 'DEF', key: 'def', preferPctKey: 'defPct' },
  { alias: 'Defense Boost', key: 'defPct' },
  { alias: 'DEF Boost', key: 'defPct' },
  { alias: 'DEF %', key: 'defPct' },

  { alias: 'Health', key: 'hp', preferPctKey: 'hpPct' },
  { alias: 'HP', key: 'hp', preferPctKey: 'hpPct' },
  { alias: 'Health Boost', key: 'hpPct' },
  { alias: 'HP Boost', key: 'hpPct' },
  { alias: 'HP %', key: 'hpPct' },

  { alias: 'Crit Rate', key: 'critRate' },
  { alias: 'Critical Rate', key: 'critRate' },
  { alias: 'Crit', key: 'critRate' },

  { alias: 'Crit DMG', key: 'critDmg' },
  { alias: 'Crit Damage', key: 'critDmg' },
  { alias: 'Critical Damage', key: 'critDmg' },

  { alias: 'Stability', key: 'stability' },
  { alias: 'Stability Index', key: 'stability' },
];

const SLOT_ALIASES: Array<{ alias: string; slot: AttachmentSlot }> = [
  { alias: 'Muzzle', slot: 'muzzle' },
  { alias: 'Muzzle Brake', slot: 'muzzle' },
  { alias: 'Suppressor', slot: 'muzzle' },
  { alias: 'Optic', slot: 'optic' },
  { alias: 'Scope', slot: 'optic' },
  { alias: 'Sight', slot: 'optic' },
  { alias: 'Underbarrel', slot: 'grip' },
  { alias: 'Foregrip', slot: 'grip' },
  { alias: 'Grip', slot: 'grip' },
  { alias: 'Laser', slot: 'grip' },
  { alias: 'Magazine', slot: 'magazine' },
  { alias: 'Mag', slot: 'magazine' },
];

const DEFAULT_DOLL_NAMES = [
  { id: 'suomi', name: 'Suomi' },
  { id: 'qiongjiu', name: 'Qiongjiu' },
  { id: 'tololo', name: 'Tololo' },
  { id: 'makiatto', name: 'Makiatto' },
];

const DEFAULT_SET_NAMES = [
  { id: 'phase-strike', name: 'Phase Strike' },
  { id: 'summon-boost', name: 'Summon Boost' },
  { id: 'ballistic-boost', name: 'Ballistic Boost' },
  { id: 'freeze-boost', name: 'Freeze Boost' },
  { id: 'burn-boost', name: 'Burn Boost' },
  { id: 'hydro-boost', name: 'Hydro Boost' },
  { id: 'corrosion-boost', name: 'Corrosion Boost' },
  { id: 'electric-boost', name: 'Electric Boost' },
  { id: 'emergency-repair', name: 'Emergency Repair' },
  { id: 'ultimate-pursuit', name: 'Ultimate Pursuit' },
  { id: 'allay-support', name: 'Allay Support' },
];

const statFuse = new Fuse(STAT_ALIASES, {
  keys: ['alias'],
  threshold: 0.35,
  includeScore: true,
});

const slotFuse = new Fuse(SLOT_ALIASES, {
  keys: ['alias'],
  threshold: 0.35,
  includeScore: true,
});

const LABEL_VALUE_REGEX = /^(.*?)\s*[:|]?\s*\+?(\d[\d,]*(?:\.\d+)?%?)$/;

/**
 * Normalize common OCR character substitutions inside labels (e.g. Cr1t -> Crit, Stab1lity -> Stability).
 */
export function normalizeOcrLabel(raw: string): string {
  return raw
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/5/g, 's')
    .replace(/[^\w\s%]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface ParsedStatLine {
  key: StatKey;
  value: number;
  isPercent: boolean;
  confidence: number;
  rawLabel: string;
}

export function parseStatLine(rawText: string, confidence: number): ParsedStatLine | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const match = trimmed.match(LABEL_VALUE_REGEX);
  if (!match) return null;

  const rawLabel = match[1].trim();
  const rawValToken = match[2].trim();
  if (!rawLabel || !rawValToken) return null;

  const isPercent = rawValToken.endsWith('%');
  const numericStr = rawValToken.replace(/[%+,]/g, '');
  const value = Number.parseFloat(numericStr);
  if (!Number.isFinite(value)) return null;

  const normalizedLabel = normalizeOcrLabel(rawLabel);
  if (!normalizedLabel) return null;

  let fuseResults = statFuse.search(normalizedLabel);
  // Handle tiny in-game boost icon glyph read as 1-2 stray chars right after the stat name (e.g. "Attack o +72")
  if (fuseResults.length === 0 || (fuseResults[0].score ?? 1) > 0.2) {
    const trimmedNoise = normalizedLabel.replace(/\s+[a-z0-9]{1,2}$/i, '').trim();
    if (trimmedNoise && trimmedNoise !== normalizedLabel) {
      const retryResults = statFuse.search(trimmedNoise);
      if (
        retryResults.length > 0 &&
        (fuseResults.length === 0 || (retryResults[0].score ?? 1) < (fuseResults[0].score ?? 1))
      ) {
        fuseResults = retryResults;
      }
    }
  }
  if (fuseResults.length === 0) return null;

  const best = fuseResults[0].item;
  let resolvedKey: StatKey = best.key;

  // Disambiguate flat vs percentage stat using '%' suffix or "Boost" keyword
  if (isPercent && best.preferPctKey) {
    resolvedKey = best.preferPctKey;
  }

  return {
    key: resolvedKey,
    value,
    isPercent,
    confidence,
    rawLabel,
  };
}

export function parseOcrLines(params: {
  lines: RawOcrLine[];
  screenType: 'stats' | 'weapon' | 'attachment' | 'snippet';
  targetAttachmentSlot?: AttachmentSlot;
  catalog?: ParserCatalogContext;
}): OcrParsedResult {
  const { lines, screenType, targetAttachmentSlot = 'muzzle', catalog } = params;

  const dollsList =
    catalog?.dolls?.map((d) => ({ id: d.id, name: d.name })) ?? DEFAULT_DOLL_NAMES;
  const setsList =
    catalog?.attachmentSets?.map((s) => ({ id: s.id, name: s.name })) ?? DEFAULT_SET_NAMES;
  const weaponsList = catalog?.weapons?.map((w) => ({ id: w.id, name: w.name })) ?? [];

  const dollFuse = new Fuse(dollsList, { keys: ['name'], threshold: 0.35, includeScore: true });
  const setFuse = new Fuse(setsList, { keys: ['name'], threshold: 0.35, includeScore: true });
  const weaponFuse = new Fuse(weaponsList, {
    keys: ['name'],
    threshold: 0.35,
    includeScore: true,
  });

  const result: OcrParsedResult = {
    screenType,
    fieldConfidence: {},
    rawLines: lines.map((l) => l.text),
    warnings: [],
  };

  const baseStats: Partial<Record<StatKey, number>> = {};
  const substats: Substat[] = [];
  let detectedSlot: AttachmentSlot | undefined;
  let detectedSetId: string | undefined;

  // Pre-collect compact Overview 5-stat row tokens (ATK, HP, DEF, Crit DMG %, Stability)
  const overviewStatLines = lines.filter((l) => l.regionId === 'overviewStats');
  if (overviewStatLines.length > 0) {
    const combinedText = overviewStatLines.map((l) => l.text).join(' ');
    const avgConf =
      overviewStatLines.reduce((acc, l) => acc + l.confidence, 0) / overviewStatLines.length;
    const rawTokens = combinedText.match(/\d+(?:[.,]\d+)?%?/g) ?? [];
    const parsedNums = rawTokens
      .map((tok) => ({
        raw: tok,
        isPct: tok.endsWith('%'),
        val: Number.parseFloat(tok.replace(/[%+,]/g, '')),
      }))
      .filter((t) => Number.isFinite(t.val));

    // Real GFL2 Overview row order: [ATK, HP, DEF, Crit DMG %, Stability]
    const overviewOrder: StatKey[] = ['atk', 'hp', 'def', 'critDmg', 'stability'];
    if (parsedNums.length >= 4) {
      for (let i = 0; i < Math.min(parsedNums.length, overviewOrder.length); i += 1) {
        const key = overviewOrder[i];
        baseStats[key] = parsedNums[i].val;
        result.fieldConfidence[`baseStats.${key}`] = avgConf;
      }
      if (avgConf < 80) {
        result.warnings.push(
          `Overview stat row had low OCR confidence (${Math.round(avgConf)}%) — please verify ATK/HP/DEF/Crit DMG/Stability.`,
        );
      }
    }
  }

  for (const line of lines) {
    const text = line.text.trim();
    if (!text) continue;

    // Skip overviewStats here since we already parsed the ordered 5-stat row above
    if (line.regionId === 'overviewStats') continue;

    // Dedicated region: Doll Name
    if (line.regionId === 'dollName') {
      const cleanName = normalizeOcrLabel(text);
      if (cleanName.length >= 2) {
        const dollHits = dollFuse.search(cleanName);
        if (dollHits.length > 0 && (dollHits[0].score ?? 1) <= 0.35) {
          result.dollId = dollHits[0].item.id;
          result.fieldConfidence.dollId = line.confidence;
          if (line.confidence < 80) {
            result.warnings.push(
              `Detected T-Doll "${dollHits[0].item.name}" with low confidence (${Math.round(line.confidence)}%).`,
            );
          }
          continue;
        }
      }
    }

    // Dedicated region: Affinity single digit (1-8)
    if (line.regionId === 'affinity') {
      const m = text.match(/([1-8])/);
      if (m && result.affinity === undefined) {
        result.affinity = Number.parseInt(m[1], 10);
        result.fieldConfidence.affinity = line.confidence;
        if (line.confidence < 80) {
          result.warnings.push(
            `Affinity (${result.affinity}) has low OCR confidence (${Math.round(line.confidence)}%).`,
          );
        }
      }
      continue;
    }

    // Dedicated region: Fortification single digit (0-6)
    if (line.regionId === 'fortification') {
      const m = text.match(/([0-6])/);
      if (m && result.fortification === undefined) {
        result.fortification = Number.parseInt(m[1], 10);
        result.fieldConfidence.fortification = line.confidence;
        if (line.confidence < 80) {
          result.warnings.push(
            `Fortification (V${result.fortification}) has low OCR confidence (${Math.round(line.confidence)}%).`,
          );
        }
      }
      continue;
    }

    // Dedicated region: Combat Effectiveness pure number
    if (line.regionId === 'ce') {
      const numMatch = text.match(/(\d[\d,]{2,6})/);
      if (numMatch && result.combatEffectiveness === undefined) {
        const ce = Number.parseInt(numMatch[1].replace(/,/g, ''), 10);
        if (Number.isFinite(ce)) {
          result.combatEffectiveness = ce;
          result.fieldConfidence.combatEffectiveness = line.confidence;
          if (line.confidence < 80) {
            result.warnings.push(
              `Combat Effectiveness (${ce}) has low OCR confidence (${Math.round(line.confidence)}%).`,
            );
          }
          continue;
        }
      }
    }

    // Dedicated per-stat Overview ROI boxes (ATK, HP, DEF, Crit DMG %, Stability)
    const directStatRegionMap: Record<string, StatKey> = {
      statAtk: 'atk',
      statHp: 'hp',
      statDef: 'def',
      statCritDmg: 'critDmg',
      statStability: 'stability',
    };
    if (line.regionId && line.regionId in directStatRegionMap) {
      const targetKey = directStatRegionMap[line.regionId];
      const numToken = text.match(/(\d+(?:[.,]\d+)?)/);
      if (numToken) {
        const val = Number.parseFloat(numToken[1].replace(/,/g, ''));
        if (Number.isFinite(val)) {
          baseStats[targetKey] = val;
          result.fieldConfidence[`baseStats.${targetKey}`] = line.confidence;
          if (line.confidence < 80) {
            result.warnings.push(
              `Stat "${targetKey}" (${val}) has low OCR confidence (${Math.round(line.confidence)}%).`,
            );
          }
        }
      }
      continue;
    }

    // Dedicated region: Weapon Name on Weapon Overview screen (e.g., "Chernobog")
    if (line.regionId === 'weaponName') {
      const cleanWeapon = normalizeOcrLabel(text);
      if (cleanWeapon.length >= 2 && weaponsList.length > 0) {
        const wHits = weaponFuse.search(cleanWeapon);
        if (wHits.length > 0 && (wHits[0].score ?? 1) <= 0.35) {
          result.weapon = { ...result.weapon, weaponId: wHits[0].item.id };
          result.fieldConfidence['weapon.weaponId'] = line.confidence;
          if (line.confidence < 80) {
            result.warnings.push(
              `Weapon "${wHits[0].item.name}" has low OCR confidence (${Math.round(line.confidence)}%).`,
            );
          }
        }
      }
      continue;
    }

    // Dedicated region: Active Set Bonus on Weapon Overview or Attachment Popup (e.g., "Summon Boost [3 items]" or wrapped "Summon Boost [3")
    if (line.regionId === 'weaponSet' || line.regionId === 'attachmentSet') {
      const strippedSet = normalizeOcrLabel(
        text
          .replace(/\[.*$/g, '')
          .replace(/\b\d+\s*items?\b/gi, '')
          .replace(/\b\d+\/\d+\b/g, '')
          .replace(/\s+\d+$/, ''),
      );
      if (strippedSet.length >= 3) {
        const sHits = setFuse.search(strippedSet);
        if (sHits.length > 0 && (sHits[0].score ?? 1) <= 0.38) {
          detectedSetId = sHits[0].item.id;
          result.detectedSetBonusId = sHits[0].item.id;
        }
      }
      continue;
    }

    // Dedicated region: Single substat row inside Attachment 1-4 popup
    if (line.regionId && /^substat[1-4]$/.test(line.regionId)) {
      const parsedSub = parseStatLine(text, line.confidence);
      if (parsedSub && substats.length < 4) {
        substats.push({
          key: parsedSub.key,
          value: parsedSub.value,
          confidence: Math.round(parsedSub.confidence),
        });
        if (parsedSub.confidence < 80) {
          result.warnings.push(
            `Attachment substat "${parsedSub.rawLabel}" (${parsedSub.value}) has low confidence (${Math.round(parsedSub.confidence)}%).`,
          );
        }
      }
      continue;
    }

    // Dedicated region: Weapon Calibration single digit (1-6)
    if (line.regionId === 'weaponCal') {
      const calMatch = text.match(/([1-6])/);
      if (calMatch) {
        const cal = Number.parseInt(calMatch[1], 10);
        result.weapon = { ...result.weapon, calibration: cal };
        result.fieldConfidence['weapon.calibration'] = line.confidence;
      }
      continue;
    }

    // Dedicated region: Weapon Level (Lv. 60)
    if (line.regionId === 'weaponLevel') {
      const wLvMatch = text.match(/(\d{1,2})/);
      if (wLvMatch) {
        const wLv = Number.parseInt(wLvMatch[1], 10);
        if (wLv >= 1 && wLv <= 60) {
          result.weapon = { ...result.weapon, level: wLv };
          result.fieldConfidence['weapon.level'] = line.confidence;
        }
      }
      continue;
    }

    // Dedicated region: Weapon Calibration (1-6) & Weapon Level (Lv. 60)
    if (line.regionId === 'weaponMeta') {
      const wLvMatch = text.match(/(?:lv\.?|level)\s*(\d{1,2})/i);
      if (wLvMatch) {
        const wLv = Number.parseInt(wLvMatch[1], 10);
        if (wLv >= 1 && wLv <= 60) {
          result.weapon = { ...result.weapon, level: wLv };
          result.fieldConfidence['weapon.level'] = line.confidence;
        }
        continue;
      }
      const calMatch = text.match(/^\s*([1-6])\s*$/);
      if (calMatch) {
        const cal = Number.parseInt(calMatch[1], 10);
        result.weapon = { ...result.weapon, calibration: cal };
        result.fieldConfidence['weapon.calibration'] = line.confidence;
        continue;
      }
      continue;
    }

    // 1. Level detection (e.g., "Lv. 60", "Lv.60/60", "LV60", "Level 55")
    const lvMatch = text.match(/\b(?:lv\.?|level)\s*(\d{1,2})(?:\s*\/\s*\d{1,2})?\b/i);
    if (lvMatch) {
      const lv = Number.parseInt(lvMatch[1], 10);
      if (lv >= 1 && lv <= 60 && result.level === undefined) {
        result.level = lv;
        result.fieldConfidence.level = line.confidence;
        if (line.confidence < 80) {
          result.warnings.push(`Level (${lv}) has low OCR confidence (${Math.round(line.confidence)}%).`);
        }
      }
    }

    // 2. Fortification detection (e.g., "V0".."V6", "Vertebrae 3")
    const fortMatch = text.match(/\bV([0-6])\b/i);
    if (fortMatch && result.fortification === undefined) {
      const fort = Number.parseInt(fortMatch[1], 10);
      result.fortification = fort;
      result.fieldConfidence.fortification = line.confidence;
      if (line.confidence < 80) {
        result.warnings.push(
          `Fortification (V${fort}) has low OCR confidence (${Math.round(line.confidence)}%).`,
        );
      }
    }

    // 3. Combat Effectiveness detection
    const ceMatch = text.match(
      /(?:combat\s*effectiveness|effectiveness|\bce\b)\s*[:|]?\s*(\d[\d,]{2,6})/i,
    );
    if (ceMatch && result.combatEffectiveness === undefined) {
      const ce = Number.parseInt(ceMatch[1].replace(/,/g, ''), 10);
      if (Number.isFinite(ce)) {
        result.combatEffectiveness = ce;
        result.fieldConfidence.combatEffectiveness = line.confidence;
        if (line.confidence < 80) {
          result.warnings.push(
            `Combat Effectiveness (${ce}) has low OCR confidence (${Math.round(line.confidence)}%).`,
          );
        }
        continue;
      }
    }

    // 4. Stat / Substat line parsing
    const parsedStat = parseStatLine(text, line.confidence);
    if (parsedStat) {
      const isAttachmentMode =
        screenType === 'attachment' || line.regionId === 'attachmentSubstats';

      if (isAttachmentMode) {
        if (substats.length < 4) {
          substats.push({
            key: parsedStat.key,
            value: parsedStat.value,
            confidence: Math.round(parsedStat.confidence),
          });
          if (parsedStat.confidence < 80) {
            result.warnings.push(
              `Attachment substat "${parsedStat.rawLabel}" (${parsedStat.value}) has low confidence (${Math.round(parsedStat.confidence)}%).`,
            );
          }
        }
      } else {
        // In stats or snippet mode, store base stats (and if percentage ATK/DEF/HP appears in snippet, also treat as substat candidate)
        const isBaseStatKey =
          parsedStat.key === 'atk' ||
          parsedStat.key === 'def' ||
          parsedStat.key === 'hp' ||
          parsedStat.key === 'critRate' ||
          parsedStat.key === 'critDmg' ||
          parsedStat.key === 'stability';

        if (isBaseStatKey) {
          baseStats[parsedStat.key] = parsedStat.value;
          result.fieldConfidence[`baseStats.${parsedStat.key}`] = parsedStat.confidence;
          if (parsedStat.confidence < 80) {
            result.warnings.push(
              `Stat "${parsedStat.rawLabel}" (${parsedStat.value}) has low OCR confidence (${Math.round(parsedStat.confidence)}%).`,
            );
          }
        } else if (substats.length < 4) {
          substats.push({
            key: parsedStat.key,
            value: parsedStat.value,
            confidence: Math.round(parsedStat.confidence),
          });
          if (parsedStat.confidence < 80) {
            result.warnings.push(
              `Substat "${parsedStat.rawLabel}" (${parsedStat.value}%) has low OCR confidence (${Math.round(parsedStat.confidence)}%).`,
            );
          }
        }
      }
      continue;
    }

    // 5. Fuzzy entity matching (Doll name, Attachment Set, Attachment Slot, Weapon name)
    const cleanWord = normalizeOcrLabel(text);
    if (cleanWord.length < 3) continue;

    if (!result.dollId && screenType !== 'attachment') {
      const dollHits = dollFuse.search(cleanWord);
      if (dollHits.length > 0 && (dollHits[0].score ?? 1) <= 0.35) {
        result.dollId = dollHits[0].item.id;
        result.fieldConfidence.dollId = line.confidence;
        if (line.confidence < 80) {
          result.warnings.push(
            `Detected T-Doll "${dollHits[0].item.name}" with low confidence (${Math.round(line.confidence)}%).`,
          );
        }
      }
    }

    if (!detectedSetId) {
      const setHits = setFuse.search(cleanWord);
      if (setHits.length > 0 && (setHits[0].score ?? 1) <= 0.35) {
        detectedSetId = setHits[0].item.id;
      }
    }

    if (!detectedSlot) {
      const slotHits = slotFuse.search(cleanWord);
      if (slotHits.length > 0 && (slotHits[0].score ?? 1) <= 0.35) {
        detectedSlot = slotHits[0].item.slot;
      }
    }

    if (weaponsList.length > 0 && !result.weapon?.weaponId) {
      const wHits = weaponFuse.search(cleanWord);
      if (wHits.length > 0 && (wHits[0].score ?? 1) <= 0.3) {
        result.weapon = {
          ...result.weapon,
          weaponId: wHits[0].item.id,
        };
        result.fieldConfidence['weapon.weaponId'] = line.confidence;
      }
    }
  }

  if (result.dollId && !result.weapon?.weaponId && catalog?.dolls) {
    const matchedDoll = catalog.dolls.find((d) => d.id === result.dollId);
    if (matchedDoll?.defaultWeaponId) {
      result.weapon = {
        ...result.weapon,
        weaponId: matchedDoll.defaultWeaponId,
      };
    }
  }

  if (Object.keys(baseStats).length > 0) {
    result.baseStats = baseStats;
  }

  if (screenType === 'attachment' || (screenType !== 'weapon' && (substats.length > 0 || detectedSetId))) {
    if (substats.length > 0 || detectedSetId) {
      result.attachment = {
        slot: detectedSlot ?? targetAttachmentSlot,
        setBonusId: detectedSetId ?? '',
        substats,
      };
    }
  }

  if (
    !result.dollId &&
    !result.level &&
    !result.combatEffectiveness &&
    !result.baseStats &&
    !result.weapon?.weaponId &&
    !result.detectedSetBonusId &&
    !result.attachment
  ) {
    result.warnings.push(
      'No recognizable GFL2 stats or attachment lines were extracted. Try switching between Full-Screen and Cropped Snippet mode or nudging the ROI boxes.',
    );
  }

  return result;
}
