import { describe, expect, it } from 'vitest';
import { createDefaultBuild, DollBuild } from '@/lib/schema';
import { buildShareUrl, decodeBuildFromParam, encodeBuildToParam } from '@/lib/share';

describe('share URL codec (lz-string + Zod)', () => {
  it('round-trips a full DollBuild object losslessly', () => {
    const build: DollBuild = {
      ...createDefaultBuild(),
      dollId: 'makiatto',
      level: 60,
      fortification: 3,
      affinity: 8,
      combatEffectiveness: 14120,
      baseStats: {
        atk: 3120,
        def: 710,
        hp: 2280,
        critRate: 78.5,
        critDmg: 176.2,
        stability: 10,
      },
      weapon: {
        weaponId: 'bittersweet-caramel',
        level: 60,
        calibration: 4,
        attachments: [
          {
            slot: 'muzzle',
            setBonusId: 'freeze-boost',
            substats: [
              { key: 'atkPct', value: 3.8, confidence: 94 },
              { key: 'critRate', value: 5.0, confidence: 88 },
              { key: 'critDmg', value: 4.9, confidence: 72 },
              { key: 'atk', value: 28, confidence: 97 },
            ],
          },
          {
            slot: 'optic',
            setBonusId: 'freeze-boost',
            substats: [
              { key: 'atkPct', value: 3.5 },
              { key: 'critRate', value: 4.5 },
            ],
          },
          {
            slot: 'grip',
            setBonusId: 'freeze-boost',
            substats: [{ key: 'atkPct', value: 3.7 }],
          },
          {
            slot: 'magazine',
            setBonusId: 'freeze-boost',
            substats: [{ key: 'atk', value: 25 }],
          },
        ],
      },
      neuralHelix: {
        fixedKeys: ['makiatto-k1', 'makiatto-k2', 'makiatto-k4'],
        commonKeys: ['ck-cold-blooded', 'ck-unwavering-resolve', 'ck-ultimate-pursuit'],
      },
      meta: {
        playerName: 'SKK_Exilium',
        uid: '1048576',
        server: 'HaoPlay',
      },
    };

    const encoded = encodeBuildToParam(build);
    expect(encoded.length).toBeGreaterThan(20);

    const decoded = decodeBuildFromParam(encoded);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.data).toEqual(build);
    }
  });

  it('builds a valid ?b= shareable URL and decodes back', () => {
    const build = createDefaultBuild();
    const shareUrl = buildShareUrl(build, 'https://exilium.local/');
    const parsedUrl = new URL(shareUrl);
    const param = parsedUrl.searchParams.get('b');
    expect(param).toBeTruthy();

    const decoded = decodeBuildFromParam(param!);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.data).toEqual(build);
    }
  });

  it('rejects corrupted or empty parameters safely', () => {
    expect(decodeBuildFromParam('').ok).toBe(false);
    expect(decodeBuildFromParam('%%%not-valid-lz%%%').ok).toBe(false);
  });

  it('rejects out-of-bounds schema values', () => {
    const invalidBuild = {
      ...createDefaultBuild(),
      level: 99,
      fortification: 9,
    };
    expect(() => encodeBuildToParam(invalidBuild)).toThrow();
  });
});
