import { AttachmentSlot } from '@/lib/schema';

export type AspectPresetKey = '16:9' | '16:10' | '21:9';
export type OcrInputMode = 'fullscreen' | 'snippet';
export type OcrScreenTarget = 'stats' | 'weapon' | 'attachment';

export interface NormalizedBox {
  id: string;
  label: string;
  /** Left edge (0.0 - 1.0) */
  x: number;
  /** Top edge (0.0 - 1.0) */
  y: number;
  /** Width (0.0 - 1.0) */
  w: number;
  /** Height (0.0 - 1.0) */
  h: number;
  whitelist: 'numeric' | 'text';
  invertDarkUi: boolean;
  /** Use soft contrast-stretched grayscale instead of hard binary threshold */
  binarize?: boolean;
  /** Optional explicit binary cutoff (0-255, lower keeps only brightest text strokes) */
  threshold?: number;
  /** Boost colored (orange/amber/cyan) text contrast on dark UI */
  boostColoredText?: boolean;
  /** Tesseract PSM: '6' (block), '7' (single line), '8' (single word), '10' (single char) */
  psm?: '6' | '7' | '8' | '10';
  color: string;
}

export interface RoiAdjustment {
  /** Horizontal nudge in normalized units (-0.15 to +0.15) */
  offsetX: number;
  /** Vertical nudge in normalized units (-0.15 to +0.15) */
  offsetY: number;
  /** Uniform scale multiplier around each box center (0.85 to 1.15) */
  scale: number;
}

export const DEFAULT_ROI_ADJUSTMENT: RoiAdjustment = {
  offsetX: 0,
  offsetY: 0,
  scale: 1,
};

export function detectAspectRatio(width: number, height: number): AspectPresetKey {
  if (!width || !height) return '16:9';
  const ratio = width / height;
  if (ratio >= 2.05) return '21:9';
  if (ratio <= 1.68) return '16:10';
  return '16:9';
}

function buildOverviewBoxes(
  panelLeft: number,
  panelWidth: number,
): NormalizedBox[] {
  const scaleX = panelWidth / 0.186;
  const rx = (origX: number) => panelLeft + (origX - 0.774) * scaleX;
  const rw = (origW: number) => origW * scaleX;

  return [
    {
      id: 'dollName',
      label: 'Name',
      x: rx(0.774),
      y: 0.172,
      w: rw(0.176),
      h: 0.052,
      whitelist: 'text',
      invertDarkUi: true,
      binarize: false,
      psm: '7',
      color: '#38BDF8',
    },
    {
      id: 'affinity',
      label: 'Aff',
      x: rx(0.781),
      y: 0.323,
      w: rw(0.017),
      h: 0.029,
      whitelist: 'numeric',
      invertDarkUi: false,
      binarize: true,
      psm: '8',
      color: '#F472B6',
    },
    {
      id: 'fortification',
      label: 'V',
      x: rx(0.806),
      y: 0.325,
      w: rw(0.013),
      h: 0.024,
      whitelist: 'numeric',
      invertDarkUi: true,
      binarize: true,
      threshold: 120,
      psm: '8',
      color: '#A78BFA',
    },
    {
      id: 'level',
      label: 'Lv',
      x: rx(0.824),
      y: 0.319,
      w: rw(0.066),
      h: 0.036,
      whitelist: 'text',
      invertDarkUi: true,
      binarize: false,
      psm: '7',
      color: '#60A5FA',
    },
    {
      id: 'ce',
      label: 'CE',
      x: rx(0.910),
      y: 0.319,
      w: rw(0.050),
      h: 0.036,
      whitelist: 'numeric',
      invertDarkUi: true,
      binarize: false,
      boostColoredText: true,
      psm: '7',
      color: '#F59E0B',
    },
    {
      id: 'statAtk',
      label: 'ATK',
      x: rx(0.778),
      y: 0.386,
      w: rw(0.037),
      h: 0.028,
      whitelist: 'numeric',
      invertDarkUi: true,
      binarize: false,
      psm: '7',
      color: '#34D399',
    },
    {
      id: 'statHp',
      label: 'HP',
      x: rx(0.816),
      y: 0.386,
      w: rw(0.037),
      h: 0.028,
      whitelist: 'numeric',
      invertDarkUi: true,
      binarize: false,
      psm: '7',
      color: '#34D399',
    },
    {
      id: 'statDef',
      label: 'DEF',
      x: rx(0.851),
      y: 0.386,
      w: rw(0.039),
      h: 0.028,
      whitelist: 'numeric',
      invertDarkUi: true,
      binarize: true,
      threshold: 125,
      psm: '7',
      color: '#34D399',
    },
    {
      id: 'statCritDmg',
      label: 'CDMG',
      x: rx(0.890),
      y: 0.386,
      w: rw(0.037),
      h: 0.028,
      whitelist: 'numeric',
      invertDarkUi: true,
      binarize: false,
      psm: '7',
      color: '#34D399',
    },
    {
      id: 'statStability',
      label: 'STB',
      x: rx(0.927),
      y: 0.385,
      w: rw(0.030),
      h: 0.030,
      whitelist: 'numeric',
      invertDarkUi: true,
      binarize: true,
      threshold: 125,
      psm: '8',
      color: '#34D399',
    },
    {
      id: 'weaponCal',
      label: 'R',
      x: rx(0.783),
      y: 0.596,
      w: rw(0.017),
      h: 0.024,
      whitelist: 'numeric',
      invertDarkUi: true,
      binarize: false,
      psm: '8',
      color: '#FB923C',
    },
    {
      id: 'weaponLevel',
      label: 'Wpn Lv',
      x: rx(0.779),
      y: 0.638,
      w: rw(0.050),
      h: 0.026,
      whitelist: 'text',
      invertDarkUi: true,
      binarize: false,
      psm: '7',
      color: '#FB923C',
    },
  ];
}

const STATS_PRESETS: Record<AspectPresetKey, NormalizedBox[]> = {
  '16:9': buildOverviewBoxes(0.774, 0.186),
  '16:10': buildOverviewBoxes(0.754, 0.204),
  '21:9': buildOverviewBoxes(0.796, 0.144),
};

/**
 * Calibrated against the GFL2 Weapon -> Attachments overview screen (e.g., Chernobog).
 */
const WEAPON_PRESETS: Record<AspectPresetKey, NormalizedBox[]> = {
  '16:9': [
    {
      id: 'weaponName',
      label: 'Weapon Name',
      x: 0.090,
      y: 0.122,
      w: 0.250,
      h: 0.058,
      whitelist: 'text',
      invertDarkUi: true,
      binarize: false,
      psm: '7',
      color: '#38BDF8',
    },
    {
      id: 'weaponSet',
      label: 'Active Set Bonus',
      x: 0.068,
      y: 0.382,
      w: 0.220,
      h: 0.036,
      whitelist: 'text',
      invertDarkUi: true,
      binarize: false,
      boostColoredText: true,
      psm: '7',
      color: '#F59E0B',
    },
  ],
  '16:10': [
    {
      id: 'weaponName',
      label: 'Weapon Name',
      x: 0.090,
      y: 0.122,
      w: 0.275,
      h: 0.058,
      whitelist: 'text',
      invertDarkUi: true,
      binarize: false,
      psm: '7',
      color: '#38BDF8',
    },
    {
      id: 'weaponSet',
      label: 'Active Set Bonus',
      x: 0.068,
      y: 0.382,
      w: 0.245,
      h: 0.036,
      whitelist: 'text',
      invertDarkUi: true,
      binarize: false,
      psm: '7',
      color: '#F59E0B',
    },
  ],
  '21:9': [
    {
      id: 'weaponName',
      label: 'Weapon Name',
      x: 0.072,
      y: 0.122,
      w: 0.200,
      h: 0.058,
      whitelist: 'text',
      invertDarkUi: true,
      binarize: false,
      psm: '7',
      color: '#38BDF8',
    },
    {
      id: 'weaponSet',
      label: 'Active Set Bonus',
      x: 0.054,
      y: 0.382,
      w: 0.180,
      h: 0.036,
      whitelist: 'text',
      invertDarkUi: true,
      binarize: false,
      psm: '7',
      color: '#F59E0B',
    },
  ],
};

/**
 * Real GFL2 Attachment popups shift horizontally by +0.0433 per slot (Slots 1-4).
 * Each substat line is cropped tightly ABOVE its orange progress bar for crisp single-line OCR.
 */
const ATTACHMENT_POPUP_LEFT_16_9: Record<AttachmentSlot, number> = {
  muzzle: 0.648,
  optic: 0.691,
  grip: 0.735,
  magazine: 0.778,
};

function buildAttachmentSlotBoxes(
  slot: AttachmentSlot,
  aspectRatio: AspectPresetKey,
): NormalizedBox[] {
  const baseLeft16 = ATTACHMENT_POPUP_LEFT_16_9[slot];
  const scaleX = aspectRatio === '16:10' ? 1.1 : aspectRatio === '21:9' ? 0.77 : 1.0;
  // Anchor from right edge of viewport (popups are right-aligned relative to bottom-right slot strip)
  const rightOffset16 = 1.0 - (baseLeft16 + 0.178);
  const w = 0.178 * scaleX;
  const left = Math.max(0.05, 1.0 - rightOffset16 * scaleX - w);

  const boxes: NormalizedBox[] = [
    {
      id: 'substat1',
      label: 'Sub 1',
      x: left,
      y: 0.448,
      w,
      h: 0.028,
      whitelist: 'text',
      invertDarkUi: true,
      binarize: false,
      psm: '7',
      color: '#34D399',
    },
    {
      id: 'substat2',
      label: 'Sub 2',
      x: left,
      y: 0.508,
      w,
      h: 0.028,
      whitelist: 'text',
      invertDarkUi: true,
      binarize: false,
      psm: '7',
      color: '#34D399',
    },
    {
      id: 'substat3',
      label: 'Sub 3',
      x: left,
      y: 0.568,
      w,
      h: 0.028,
      whitelist: 'text',
      invertDarkUi: true,
      binarize: false,
      psm: '7',
      color: '#34D399',
    },
  ];

  if (slot === 'muzzle') {
    boxes.push({
      id: 'substat4',
      label: 'Sub 4',
      x: left,
      y: 0.628,
      w,
      h: 0.028,
      whitelist: 'text',
      invertDarkUi: true,
      binarize: false,
      psm: '7',
      color: '#34D399',
    });
  } else {
    boxes.push({
      id: 'attachmentSet',
      label: 'Set',
      x: left + 0.020 * scaleX,
      y: 0.638,
      w: w - 0.044 * scaleX,
      h: 0.027,
      whitelist: 'text',
      invertDarkUi: true,
      binarize: false,
      boostColoredText: true,
      psm: '7',
      color: '#F59E0B',
    });
  }

  return boxes;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function applyRoiAdjustment(
  box: NormalizedBox,
  adjustment: RoiAdjustment,
): NormalizedBox {
  const scale = Math.max(0.75, Math.min(1.25, adjustment.scale || 1));
  const cx = box.x + box.w / 2 + adjustment.offsetX;
  const cy = box.y + box.h / 2 + adjustment.offsetY;
  const nw = Math.min(1, box.w * scale);
  const nh = Math.min(1, box.h * scale);
  const nx = clamp01(cx - nw / 2);
  const ny = clamp01(cy - nh / 2);

  return {
    ...box,
    x: nx,
    y: ny,
    w: Math.min(nw, 1 - nx),
    h: Math.min(nh, 1 - ny),
  };
}

export function getRoiBoxes(params: {
  mode: OcrInputMode;
  screenTarget: OcrScreenTarget;
  aspectRatio: AspectPresetKey;
  attachmentSlot?: AttachmentSlot;
  adjustment?: RoiAdjustment;
}): NormalizedBox[] {
  const {
    mode,
    screenTarget,
    aspectRatio,
    attachmentSlot = 'muzzle',
    adjustment = DEFAULT_ROI_ADJUSTMENT,
  } = params;

  if (mode === 'snippet') {
    const fullBox: NormalizedBox = {
      id: screenTarget === 'attachment' ? 'attachmentSnippet' : 'statsSnippet',
      label:
        screenTarget === 'attachment'
          ? 'Cropped Attachment'
          : screenTarget === 'weapon'
            ? 'Cropped Weapon'
            : 'Cropped Stats',
      x: 0,
      y: 0,
      w: 1,
      h: 1,
      whitelist: 'text',
      invertDarkUi: true,
      binarize: false,
      psm: '6',
      color: '#34D399',
    };
    return [applyRoiAdjustment(fullBox, adjustment)];
  }

  const baseBoxes =
    screenTarget === 'attachment'
      ? buildAttachmentSlotBoxes(attachmentSlot, aspectRatio)
      : screenTarget === 'weapon'
        ? WEAPON_PRESETS[aspectRatio]
        : STATS_PRESETS[aspectRatio];

  return baseBoxes.map((box) => applyRoiAdjustment(box, adjustment));
}
