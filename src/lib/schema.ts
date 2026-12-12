import { z } from 'zod';

export const StatKeySchema = z.enum([
  'atk',
  'atkPct',
  'def',
  'defPct',
  'hp',
  'hpPct',
  'critRate',
  'critDmg',
  'stability',
]);

export type StatKey = z.infer<typeof StatKeySchema>;

export const BASE_STAT_KEYS: StatKey[] = [
  'atk',
  'def',
  'hp',
  'critRate',
  'critDmg',
  'stability',
];

export const SUBSTAT_KEYS: StatKey[] = [
  'atk',
  'atkPct',
  'def',
  'defPct',
  'hp',
  'hpPct',
  'critRate',
  'critDmg',
];

export const PERCENT_STAT_KEYS: ReadonlySet<StatKey> = new Set<StatKey>([
  'atkPct',
  'defPct',
  'hpPct',
  'critRate',
  'critDmg',
]);

export const STAT_LABELS: Record<StatKey, string> = {
  atk: 'ATK',
  atkPct: 'ATK %',
  def: 'DEF',
  defPct: 'DEF %',
  hp: 'HP',
  hpPct: 'HP %',
  critRate: 'Crit Rate',
  critDmg: 'Crit DMG',
  stability: 'Stability',
};

export const AttachmentSlotSchema = z.enum([
  'muzzle',
  'optic',
  'grip',
  'magazine',
]);

export type AttachmentSlot = z.infer<typeof AttachmentSlotSchema>;

export const ATTACHMENT_SLOTS: AttachmentSlot[] = [
  'muzzle',
  'optic',
  'grip',
  'magazine',
];

export const ATTACHMENT_SLOT_LABELS: Record<AttachmentSlot, string> = {
  muzzle: 'Muzzle',
  optic: 'Optic',
  grip: 'Underbarrel',
  magazine: 'Magazine',
};

export const SubstatSchema = z.object({
  key: StatKeySchema,
  value: z.number().finite(),
  confidence: z.number().min(0).max(100).optional(),
});

export type Substat = z.infer<typeof SubstatSchema>;

export const AttachmentSchema = z.object({
  slot: AttachmentSlotSchema,
  setBonusId: z.string(),
  substats: z.array(SubstatSchema).max(4),
});

export type Attachment = z.infer<typeof AttachmentSchema>;

export const ServerSchema = z.enum(['Darkwinter', 'HaoPlay', 'CN']);

export type ServerRegion = z.infer<typeof ServerSchema>;

export const DollBuildSchema = z.object({
  dollId: z.string().min(1),
  level: z.number().int().min(1).max(60),
  fortification: z.number().int().min(0).max(6),
  affinity: z.number().int().min(1).max(8),
  combatEffectiveness: z.number().int().min(0),
  baseStats: z.record(StatKeySchema, z.number().finite()),
  weapon: z.object({
    weaponId: z.string().min(1),
    level: z.number().int().min(1).max(60),
    calibration: z.number().int().min(1).max(6),
    attachments: z.array(AttachmentSchema).max(4),
  }),
  neuralHelix: z.object({
    fixedKeys: z.array(z.string()).max(3),
    commonKeys: z.array(z.string()).max(3),
  }),
  meta: z.object({
    playerName: z.string().max(32).optional(),
    uid: z.string().max(20).optional(),
    server: ServerSchema.optional(),
  }),
});

export type DollBuild = z.infer<typeof DollBuildSchema>;

export interface DollCatalogEntry {
  id: string;
  name: string;
  rarity: 4 | 5;
  role: 'Sentinel' | 'Support' | 'Bulwark' | 'Vanguard';
  weaponType: 'AR' | 'SMG' | 'RF' | 'HG' | 'SG' | 'MG' | 'BLD';
  element:
    | 'Freeze'
    | 'Burn'
    | 'Hydro'
    | 'Corrosion'
    | 'Electric'
    | 'Physical'
    | 'Resonance';
  accentColor: string;
  defaultWeaponId: string;
  portrait: string;
  baseStats: Partial<Record<StatKey, number>>;
  defaultCombatEffectiveness: number;
}

export interface WeaponCatalogEntry {
  id: string;
  name: string;
  rarity: 4 | 5;
  weaponType: 'AR' | 'SMG' | 'RF' | 'HG' | 'SG' | 'MG' | 'BLD';
  signatureDollId?: string;
  passive: string;
  icon: string;
}

export interface AttachmentSetEntry {
  id: string;
  name: string;
  bonus: string;
}

export interface WeaponsCatalog {
  weapons: WeaponCatalogEntry[];
  attachmentSets: AttachmentSetEntry[];
}

export interface FixedKeyEntry {
  id: string;
  dollId: string;
  name: string;
  node: string;
  summary: string;
}

export interface CommonKeyEntry {
  id: string;
  name: string;
  summary: string;
}

export interface KeysCatalog {
  fixedKeys: FixedKeyEntry[];
  commonKeys: CommonKeyEntry[];
}

export const FixedKeyNodeSchema = z.enum(['2-1', '2-3', '4-1', '4-3', '6-1', '6-3']);
export type FixedKeyNode = z.infer<typeof FixedKeyNodeSchema>;

export const DollRecommendationSchema = z.object({
  dollId: z.string().min(1),
  classTab: z.enum(['Sentinel', 'Bulwark', 'Vanguard', 'Support']),
  signatureWeaponId: z.string().nullable(),
  signatureWeaponName: z.string().nullable(),
  investmentPath: z.object({
    raw: z.string(),
    steps: z.array(z.string()),
    note: z.string().optional(),
  }),
  fixedKeys: z.object({
    raw: z.string(),
    primaryNumbers: z.array(z.number().int().min(1).max(6)),
    primaryNodes: z.array(FixedKeyNodeSchema),
  }),
  commonKeys: z.object({
    raw: z.string(),
    groups: z.array(
      z.object({
        label: z.string(),
        items: z.array(z.string()),
      }),
    ),
  }),
  statPriority: z.object({
    raw: z.string(),
    orderedKeys: z.array(StatKeySchema).min(1),
    note: z.string().optional(),
  }),
  attachments: z.object({
    raw: z.string(),
    primaryId: z.string().nullable(),
    fallbackId: z.string().nullable().optional(),
    note: z.string().optional(),
  }),
  roleTags: z.array(z.string()),
});

export type DollRecommendation = z.infer<typeof DollRecommendationSchema>;

export const RecommendationsCatalogSchema = z.object({
  source: z.object({
    name: z.string(),
    url: z.string(),
    syncedAt: z.string(),
  }),
  recommendations: z.record(z.string(), DollRecommendationSchema),
});

export type RecommendationsCatalog = z.infer<typeof RecommendationsCatalogSchema>;

export interface OcrParsedResult {
  screenType: 'stats' | 'weapon' | 'attachment' | 'snippet';
  dollId?: string;
  level?: number;
  fortification?: number;
  affinity?: number;
  combatEffectiveness?: number;
  baseStats?: Partial<Record<StatKey, number>>;
  weapon?: {
    weaponId?: string;
    level?: number;
    calibration?: number;
  };
  detectedSetBonusId?: string;
  attachment?: Attachment;
  fieldConfidence: Record<string, number>;
  rawLines: string[];
  warnings: string[];
}

export function formatStatValue(key: StatKey, value: number): string {
  if (PERCENT_STAT_KEYS.has(key)) {
    const rounded = Number.isInteger(value) ? value.toFixed(1) : String(Number(value.toFixed(1)));
    return `${rounded}%`;
  }
  return Math.round(value).toLocaleString('en-US');
}

export function createDefaultBuild(): DollBuild {
  return {
    dollId: 'suomi',
    level: 60,
    fortification: 1,
    affinity: 5,
    combatEffectiveness: 11420,
    baseStats: {
      atk: 1920,
      def: 960,
      hp: 3180,
      critRate: 20,
      critDmg: 120,
      stability: 12,
    },
    weapon: {
      weaponId: 'unspoken-calling',
      level: 60,
      calibration: 1,
      attachments: [
        {
          slot: 'muzzle',
          setBonusId: 'phase-strike',
          substats: [
            { key: 'atkPct', value: 3.8 },
            { key: 'atk', value: 26 },
            { key: 'hpPct', value: 3.2 },
            { key: 'critRate', value: 4.5 },
          ],
        },
        {
          slot: 'optic',
          setBonusId: 'phase-strike',
          substats: [
            { key: 'atkPct', value: 3.4 },
            { key: 'hpPct', value: 3.0 },
            { key: 'defPct', value: 2.8 },
          ],
        },
        {
          slot: 'grip',
          setBonusId: 'phase-strike',
          substats: [
            { key: 'atkPct', value: 3.6 },
            { key: 'atk', value: 24 },
            { key: 'hp', value: 64 },
          ],
        },
        {
          slot: 'magazine',
          setBonusId: 'phase-strike',
          substats: [
            { key: 'atkPct', value: 3.5 },
            { key: 'hpPct', value: 3.5 },
            { key: 'atk', value: 22 },
          ],
        },
      ],
    },
    neuralHelix: {
      fixedKeys: ['suomi-k1', 'suomi-k2', 'suomi-k6'],
      commonKeys: ['ck-iron-wall', 'ck-shared-courage', 'ck-ultimate-pursuit'],
    },
    meta: {
      playerName: 'Commander',
      uid: '',
      server: 'Darkwinter',
    },
  };
}
