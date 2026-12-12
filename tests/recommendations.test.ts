import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  evaluateBuildAgainstRecommendation,
  resolveRecommendedFixedKeyIds,
} from '@/lib/recommendations';
import {
  DollBuild,
  DollCatalogEntry,
  KeysCatalog,
  RecommendationsCatalogSchema,
  WeaponsCatalog,
  createDefaultBuild,
} from '@/lib/schema';
import { useBuildStore } from '@/store/useBuildStore';

const DATA_DIR = path.resolve(__dirname, '../public/data');
const dolls = JSON.parse(
  fs.readFileSync(path.join(DATA_DIR, 'dolls.json'), 'utf8'),
) as DollCatalogEntry[];
const weaponsCatalog = JSON.parse(
  fs.readFileSync(path.join(DATA_DIR, 'weapons.json'), 'utf8'),
) as WeaponsCatalog;
const keysCatalog = JSON.parse(
  fs.readFileSync(path.join(DATA_DIR, 'keys.json'), 'utf8'),
) as KeysCatalog;
const rawRecommendations = JSON.parse(
  fs.readFileSync(path.join(DATA_DIR, 'recommendations.json'), 'utf8'),
);

describe('C.o.C Build Recommendations Catalog', () => {
  it('validates against RecommendationsCatalogSchema and covers all 62 dolls', () => {
    const parsed = RecommendationsCatalogSchema.safeParse(rawRecommendations);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const weaponIds = new Set(weaponsCatalog.weapons.map((w) => w.id));
    const setIds = new Set(weaponsCatalog.attachmentSets.map((s) => s.id));

    expect(dolls.length).toBeGreaterThanOrEqual(62);
    for (const doll of dolls) {
      const rec = parsed.data.recommendations[doll.id];
      expect(rec, `Missing recommendation for doll "${doll.id}"`).toBeDefined();
      if (rec.signatureWeaponId) {
        expect(
          weaponIds.has(rec.signatureWeaponId),
          `Unknown weapon "${rec.signatureWeaponId}" for "${doll.id}"`,
        ).toBe(true);
      }
      if (rec.attachments.primaryId) {
        expect(
          setIds.has(rec.attachments.primaryId),
          `Unknown primary set "${rec.attachments.primaryId}" for "${doll.id}"`,
        ).toBe(true);
      }
      if (rec.attachments.fallbackId) {
        expect(
          setIds.has(rec.attachments.fallbackId),
          `Unknown fallback set "${rec.attachments.fallbackId}" for "${doll.id}"`,
        ).toBe(true);
      }
    }

    // Ensure meme/profane strings from the raw sheet are sanitized
    const serialized = JSON.stringify(parsed.data);
    expect(serialized).not.toMatch(/MY DICC|Bear Hug|FUCKNUGGET|SUCC MY D|Her Car/i);
  });
});

describe('Build Recommendation Evaluator & Store Apply', () => {
  const catalog = RecommendationsCatalogSchema.parse(rawRecommendations);

  it('scores an optimal Koleda build as a 3/3 core match with 100% priority substats', () => {
    const koledaRec = catalog.recommendations.koleda;
    const koledaBuild: DollBuild = {
      ...createDefaultBuild(),
      dollId: 'koleda',
      fortification: 3,
      weapon: {
        weaponId: 'chernobog',
        level: 60,
        calibration: 1,
        attachments: [
          {
            slot: 'muzzle',
            setBonusId: 'none',
            substats: [
              { key: 'atkPct', value: 3.8 },
              { key: 'atk', value: 34 },
              { key: 'critRate', value: 5.0 },
              { key: 'critDmg', value: 5.0 },
            ],
          },
          {
            slot: 'optic',
            setBonusId: 'summon-boost',
            substats: [
              { key: 'atkPct', value: 3.8 },
              { key: 'atk', value: 34 },
              { key: 'critRate', value: 5.0 },
            ],
          },
          {
            slot: 'grip',
            setBonusId: 'summon-boost',
            substats: [
              { key: 'atkPct', value: 3.8 },
              { key: 'atk', value: 34 },
              { key: 'critRate', value: 5.0 },
            ],
          },
          {
            slot: 'magazine',
            setBonusId: 'summon-boost',
            substats: [
              { key: 'atkPct', value: 3.8 },
              { key: 'atk', value: 34 },
              { key: 'critRate', value: 5.0 },
            ],
          },
        ],
      },
      neuralHelix: {
        fixedKeys: ['koleda-k1', 'koleda-k5', 'koleda-k6'],
        commonKeys: ['ck-killer-vision'],
      },
    };

    const result = evaluateBuildAgainstRecommendation(
      koledaBuild,
      koledaRec,
      keysCatalog.fixedKeys,
    );

    expect(result.weaponStatus).toBe('match');
    expect(result.setStatus).toBe('bis');
    expect(result.fixedKeys.matchedCount).toBe(3);
    expect(result.checksMet).toBe(3);
    expect(result.checksTotal).toBe(3);
    expect(result.substats.totalCount).toBe(13);
    expect(result.substats.onPriorityCount).toBe(13);
    expect(result.investmentSteps.find((s) => s.label === 'V1')?.reached).toBe(true);
    expect(result.investmentSteps.find((s) => s.label === 'R1')?.reached).toBe(true);
    expect(result.investmentSteps.find((s) => s.label === 'V4')?.reached).toBe(false);
  });

  it('detects fallback sets and resolves generic node IDs for dolls without named keys', () => {
    const qjRec = catalog.recommendations.qiongjiu;
    const build: DollBuild = {
      ...createDefaultBuild(),
      dollId: 'qiongjiu',
      weapon: {
        weaponId: 'planeta',
        level: 60,
        calibration: 1,
        attachments: [
          { slot: 'muzzle', setBonusId: 'none', substats: [] },
          { slot: 'optic', setBonusId: 'phase-strike', substats: [] },
          { slot: 'grip', setBonusId: 'phase-strike', substats: [] },
          { slot: 'magazine', setBonusId: 'phase-strike', substats: [] },
        ],
      },
      neuralHelix: { fixedKeys: ['qiongjiu-k3'], commonKeys: [] },
    };

    const evalRes = evaluateBuildAgainstRecommendation(build, qjRec, keysCatalog.fixedKeys);
    expect(evalRes.weaponStatus).toBe('different');
    expect(evalRes.setStatus).toBe('fallback');
    expect(evalRes.fixedKeys.matchedCount).toBe(1);

    const bathildeKeys = resolveRecommendedFixedKeyIds(
      'bathilde',
      catalog.recommendations.bathilde,
      keysCatalog.fixedKeys,
    );
    expect(bathildeKeys).toEqual(['bathilde-node-2-1', 'bathilde-node-2-3', 'bathilde-node-6-3']);
  });

  it('applyRecommendation updates gear & keys without wiping stats or existing substats', () => {
    const store = useBuildStore.getState();
    store.loadBuild({
      ...createDefaultBuild(),
      dollId: 'koleda',
      combatEffectiveness: 21370,
      baseStats: { atk: 4250, def: 1273, hp: 5077, critRate: 45, critDmg: 159, stability: 11 },
      weapon: {
        weaponId: 'planeta',
        level: 60,
        calibration: 1,
        attachments: [
          { slot: 'muzzle', setBonusId: 'phase-strike', substats: [{ key: 'atkPct', value: 3.8 }] },
          { slot: 'optic', setBonusId: 'phase-strike', substats: [] },
          { slot: 'grip', setBonusId: 'phase-strike', substats: [] },
          { slot: 'magazine', setBonusId: 'phase-strike', substats: [] },
        ],
      },
      neuralHelix: { fixedKeys: [], commonKeys: ['ck-killer-vision'] },
    });

    const koledaRec = catalog.recommendations.koleda;
    const keyIds = resolveRecommendedFixedKeyIds('koleda', koledaRec, keysCatalog.fixedKeys);

    useBuildStore.getState().applyRecommendation({
      weaponId: koledaRec.signatureWeaponId!,
      setBonusId: koledaRec.attachments.primaryId!,
      fixedKeyIds: keyIds,
      fillEmptySubstats: koledaRec.statPriority.orderedKeys,
    });

    const updated = useBuildStore.getState().build;
    expect(updated.combatEffectiveness).toBe(21370);
    expect(updated.baseStats.atk).toBe(4250);
    expect(updated.weapon.weaponId).toBe('chernobog');
    expect(updated.weapon.attachments[0].setBonusId).toBe('none');
    expect(updated.weapon.attachments[0].substats).toEqual([{ key: 'atkPct', value: 3.8 }]);
    expect(updated.weapon.attachments[1].setBonusId).toBe('summon-boost');
    expect(updated.weapon.attachments[1].substats.length).toBe(3);
    expect(updated.neuralHelix.fixedKeys).toEqual(['koleda-k1', 'koleda-k5', 'koleda-k6']);
    expect(updated.neuralHelix.commonKeys).toEqual(['ck-killer-vision']);
  });
});
