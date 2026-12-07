import { describe, expect, it } from 'vitest';
import { parseOcrLines, parseStatLine } from '@/lib/ocr/parser';
import {
  applyRoiAdjustment,
  detectAspectRatio,
  getRoiBoxes,
} from '@/lib/ocr/roiPresets';

describe('OCR parser (regex + Fuse.js normalization)', () => {
  it('parses noisy stat strings into canonical StatKeys', () => {
    const atkPct = parseStatLine('Attaek +3.8%', 74);
    expect(atkPct).not.toBeNull();
    expect(atkPct?.key).toBe('atkPct');
    expect(atkPct?.value).toBeCloseTo(3.8);
    expect(atkPct?.confidence).toBe(74);

    const critDmg = parseStatLine('Cr1t DMG 125.0%', 91);
    expect(critDmg).not.toBeNull();
    expect(critDmg?.key).toBe('critDmg');
    expect(critDmg?.value).toBeCloseTo(125.0);

    const stability = parseStatLine('Stab1lity 12', 88);
    expect(stability).not.toBeNull();
    expect(stability?.key).toBe('stability');
    expect(stability?.value).toBe(12);
  });

  it('distinguishes flat ATK/DEF/HP from percentage boosts', () => {
    const flatAtk = parseStatLine('Attack 2,680', 95);
    expect(flatAtk?.key).toBe('atk');
    expect(flatAtk?.value).toBe(2680);

    const pctAtk = parseStatLine('Attack Boost +3.6%', 92);
    expect(pctAtk?.key).toBe('atkPct');
    expect(pctAtk?.value).toBeCloseTo(3.6);

    const flatHp = parseStatLine('HP +64', 89);
    expect(flatHp?.key).toBe('hp');
    expect(flatHp?.value).toBe(64);

    const pctHp = parseStatLine('Health Boost 3.2%', 85);
    expect(pctHp?.key).toBe('hpPct');
    expect(pctHp?.value).toBeCloseTo(3.2);
  });

  it('parses a full stats screen and flags fields with confidence < 80', () => {
    const parsed = parseOcrLines({
      screenType: 'stats',
      lines: [
        { text: 'Mak1atto', confidence: 76, regionId: 'header' },
        { text: 'Lv. 60 V3', confidence: 92, regionId: 'header' },
        { text: 'Combat Effectiveness 13,410', confidence: 94, regionId: 'ce' },
        { text: 'Attack 2890', confidence: 96, regionId: 'stats' },
        { text: 'Defense 690', confidence: 72, regionId: 'stats' },
        { text: 'Health 2150', confidence: 91, regionId: 'stats' },
        { text: 'Cr1t Rate 55.0%', confidence: 84, regionId: 'stats' },
        { text: 'Cr1t DMG 165.0%', confidence: 68, regionId: 'stats' },
        { text: 'Stab1lity 10', confidence: 90, regionId: 'stats' },
      ],
    });

    expect(parsed.dollId).toBe('makiatto');
    expect(parsed.level).toBe(60);
    expect(parsed.fortification).toBe(3);
    expect(parsed.combatEffectiveness).toBe(13410);
    expect(parsed.baseStats).toEqual({
      atk: 2890,
      def: 690,
      hp: 2150,
      critRate: 55,
      critDmg: 165,
      stability: 10,
    });

    // Confidence scores preserved & <80 warnings emitted
    expect(parsed.fieldConfidence.dollId).toBe(76);
    expect(parsed.fieldConfidence['baseStats.def']).toBe(72);
    expect(parsed.fieldConfidence['baseStats.critDmg']).toBe(68);
    expect(parsed.warnings.length).toBeGreaterThanOrEqual(3);
  });

  it('parses an attachment screen with noisy set name and substats', () => {
    const parsed = parseOcrLines({
      screenType: 'attachment',
      targetAttachmentSlot: 'optic',
      lines: [
        { text: 'Muzzle Brake', confidence: 90, regionId: 'attachmentHeader' },
        { text: 'Phasc Str1ke', confidence: 82, regionId: 'attachmentHeader' },
        { text: 'Attaek +3.8%', confidence: 75, regionId: 'attachmentSubstats' },
        { text: 'ATK +26', confidence: 93, regionId: 'attachmentSubstats' },
        { text: 'Cr1t Rate +4.5%', confidence: 89, regionId: 'attachmentSubstats' },
      ],
    });

    expect(parsed.attachment).toBeDefined();
    expect(parsed.attachment?.slot).toBe('muzzle');
    expect(parsed.attachment?.setBonusId).toBe('phase-strike');
    expect(parsed.attachment?.substats).toEqual([
      { key: 'atkPct', value: 3.8, confidence: 75 },
      { key: 'atk', value: 26, confidence: 93 },
      { key: 'critRate', value: 4.5, confidence: 89 },
    ]);
    expect(parsed.warnings.some((w) => w.includes('low confidence'))).toBe(true);
  });

  it('surfaces an honest warning when no lines are recognizable', () => {
    const parsed = parseOcrLines({
      screenType: 'snippet',
      lines: [{ text: '??? ### ---', confidence: 20 }],
    });

    expect(parsed.baseStats).toBeUndefined();
    expect(parsed.attachment).toBeUndefined();
    expect(parsed.warnings.length).toBeGreaterThan(0);
  });

  it('detects aspect ratios and clamps manual ROI adjustments inside 0..1', () => {
    expect(detectAspectRatio(1920, 1080)).toBe('16:9');
    expect(detectAspectRatio(2560, 1600)).toBe('16:10');
    expect(detectAspectRatio(3440, 1440)).toBe('21:9');

    const snippetBoxes = getRoiBoxes({
      mode: 'snippet',
      screenTarget: 'stats',
      aspectRatio: '16:9',
    });
    expect(snippetBoxes).toHaveLength(1);
    expect(snippetBoxes[0]).toMatchObject({ x: 0, y: 0, w: 1, h: 1 });

    const nudged = applyRoiAdjustment(snippetBoxes[0], {
      offsetX: 0.15,
      offsetY: -0.15,
      scale: 1.15,
    });
    expect(nudged.x).toBeGreaterThanOrEqual(0);
    expect(nudged.y).toBeGreaterThanOrEqual(0);
    expect(nudged.x + nudged.w).toBeLessThanOrEqual(1);
    expect(nudged.y + nudged.h).toBeLessThanOrEqual(1);
  });

  it('parses the real GFL2 Refitting Room Overview layout (compact 5-stat row)', () => {
    const parsed = parseOcrLines({
      screenType: 'stats',
      catalog: {
        dolls: [
          {
            id: 'koleda',
            name: 'Koleda',
            rarity: 5,
            role: 'Vanguard',
            weaponType: 'AR',
            element: 'Hydro',
            accentColor: '#0EA5E9',
            defaultWeaponId: 'chernobog',
            portrait: '/assets/placeholders/doll-placeholder.svg',
            baseStats: {},
            defaultCombatEffectiveness: 13360,
          },
        ],
      },
      lines: [
        { text: 'Koleda', confidence: 96, regionId: 'dollName' },
        { text: '5', confidence: 88, regionId: 'affinity' },
        { text: '3', confidence: 86, regionId: 'fortification' },
        { text: 'Lv.60/60', confidence: 94, regionId: 'level' },
        { text: '21370', confidence: 95, regionId: 'ce' },
        { text: '4250 5077 1273 159% 8', confidence: 91, regionId: 'overviewStats' },
        { text: '1', confidence: 89, regionId: 'weaponMeta' },
        { text: 'Lv. 60', confidence: 92, regionId: 'weaponMeta' },
      ],
    });

    expect(parsed.dollId).toBe('koleda');
    expect(parsed.affinity).toBe(5);
    expect(parsed.fortification).toBe(3);
    expect(parsed.level).toBe(60);
    expect(parsed.combatEffectiveness).toBe(21370);
    expect(parsed.baseStats).toEqual({
      atk: 4250,
      hp: 5077,
      def: 1273,
      critDmg: 159,
      stability: 8,
    });
    expect(parsed.weapon).toEqual({
      weaponId: 'chernobog',
      calibration: 1,
      level: 60,
    });
  });

  it('parses Weapon screen (Chernobog + Summon Boost) and Attachment popup substat rows', () => {
    const weaponParsed = parseOcrLines({
      screenType: 'weapon',
      catalog: {
        weapons: [
          {
            id: 'chernobog',
            name: 'Chernobog',
            rarity: 5,
            weaponType: 'AR',
            passive: '',
            icon: '',
          },
        ],
      },
      lines: [
        { text: 'Chernobog', confidence: 95, regionId: 'weaponName' },
        { text: 'Summon Boost [3 items]', confidence: 91, regionId: 'weaponSet' },
      ],
    });
    expect(weaponParsed.weapon?.weaponId).toBe('chernobog');
    expect(weaponParsed.detectedSetBonusId).toBe('summon-boost');

    const attParsed = parseOcrLines({
      screenType: 'attachment',
      targetAttachmentSlot: 'optic',
      lines: [
        { text: 'Attack o +72', confidence: 90, regionId: 'substat1' },
        { text: 'Health +99', confidence: 88, regionId: 'substat2' },
        { text: 'Attack Boost e +11.4%', confidence: 87, regionId: 'substat3' },
        { text: 'Summon Boost [3', confidence: 86, regionId: 'attachmentSet' },
      ],
    });
    expect(attParsed.attachment?.slot).toBe('optic');
    expect(attParsed.attachment?.setBonusId).toBe('summon-boost');
    expect(attParsed.attachment?.substats).toEqual([
      { key: 'atk', value: 72, confidence: 90 },
      { key: 'hp', value: 99, confidence: 88 },
      { key: 'atkPct', value: 11.4, confidence: 87 },
    ]);
  });
});
