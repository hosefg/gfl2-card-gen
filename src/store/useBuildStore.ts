import { create } from 'zustand';
import {
  ATTACHMENT_SLOTS,
  Attachment,
  AttachmentSlot,
  DollBuild,
  DollBuildSchema,
  DollCatalogEntry,
  OcrParsedResult,
  StatKey,
  Substat,
  createDefaultBuild,
} from '@/lib/schema';

export const DRAFT_STORAGE_KEY = 'gfl2-card-gen:draft:v1';

export interface OcrQueueItem {
  id: string;
  fileName: string;
  previewUrl: string;
  status: 'queued' | 'processing' | 'done' | 'error';
  progress: number;
  message?: string;
}

export interface OcrRuntimeState {
  status: 'idle' | 'processing' | 'done' | 'error';
  progress: number;
  message: string;
  queue: OcrQueueItem[];
  lastWarnings: string[];
  lastRawLines: string[];
}

export interface HelixCroppedIcons {
  fixed: [string, string, string];
  common: [string, string, string];
  expansion: string;
}

interface BuildStoreState {
  build: DollBuild;
  fieldConfidence: Record<string, number>;
  customPortraitUrl: string | null;
  customWeaponUrl: string | null;
  helixRefUrl: string | null;
  helixIcons: HelixCroppedIcons | null;
  hydratedFromUrl: boolean;
  ocr: OcrRuntimeState;

  selectDoll: (doll: DollCatalogEntry) => void;
  updateCoreField: <K extends 'level' | 'fortification' | 'affinity' | 'combatEffectiveness'>(
    key: K,
    value: DollBuild[K],
  ) => void;
  setBaseStat: (key: StatKey, value: number) => void;
  updateMeta: (patch: Partial<DollBuild['meta']>) => void;
  updateWeapon: (patch: Partial<Pick<DollBuild['weapon'], 'weaponId' | 'level' | 'calibration'>>) => void;
  setAttachmentSet: (slot: AttachmentSlot, setBonusId: string) => void;
  updateAttachmentSubstat: (slot: AttachmentSlot, index: number, patch: Partial<Substat>) => void;
  addAttachmentSubstat: (slot: AttachmentSlot) => void;
  removeAttachmentSubstat: (slot: AttachmentSlot, index: number) => void;
  toggleFixedKey: (keyId: string) => void;
  toggleCommonKey: (keyId: string) => void;
  setCustomPortraitUrl: (url: string | null) => void;
  setCustomWeaponUrl: (url: string | null) => void;
  setHelixRefUrl: (url: string | null) => void;
  setHelixIcons: (icons: HelixCroppedIcons | null) => void;
  setOcrState: (patch: Partial<OcrRuntimeState>) => void;
  clearFieldConfidence: (fieldKey: string) => void;
  applyRecommendation: (patch: {
    weaponId?: string;
    setBonusId?: string;
    fixedKeyIds?: string[];
    fillEmptySubstats?: StatKey[];
  }) => void;
  mergeOcrResult: (result: OcrParsedResult) => void;
  loadBuild: (build: DollBuild, options?: { fromUrl?: boolean }) => void;
  resetBuild: () => void;
}

function ensureFourAttachments(attachments: Attachment[]): Attachment[] {
  const bySlot = new Map<AttachmentSlot, Attachment>();
  for (const att of attachments) {
    bySlot.set(att.slot, att);
  }
  return ATTACHMENT_SLOTS.map(
    (slot) =>
      bySlot.get(slot) ?? {
        slot,
        setBonusId: 'phase-strike',
        substats: [],
      },
  );
}

export function saveDraftToStorage(build: DollBuild): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(build));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function loadDraftFromStorage(): DollBuild | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = DollBuildSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function clearDraftFromStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

const initialOcrState: OcrRuntimeState = {
  status: 'idle',
  progress: 0,
  message: '',
  queue: [],
  lastWarnings: [],
  lastRawLines: [],
};

export const useBuildStore = create<BuildStoreState>((set) => ({
  build: createDefaultBuild(),
  fieldConfidence: {},
  customPortraitUrl: null,
  customWeaponUrl: null,
  helixRefUrl: null,
  helixIcons: null,
  hydratedFromUrl: false,
  ocr: initialOcrState,

  selectDoll: (doll) =>
    set((state) => {
      const nextConfidence = { ...state.fieldConfidence };
      delete nextConfidence.dollId;
      const nextBuild: DollBuild = {
        ...state.build,
        dollId: doll.id,
        combatEffectiveness: doll.defaultCombatEffectiveness,
        baseStats: {
          ...state.build.baseStats,
          ...doll.baseStats,
        },
        weapon: {
          ...state.build.weapon,
          weaponId: doll.defaultWeaponId,
        },
        neuralHelix: {
          ...state.build.neuralHelix,
          fixedKeys: [],
        },
      };
      return {
        build: nextBuild,
        fieldConfidence: nextConfidence,
      };
    }),

  updateCoreField: (key, value) =>
    set((state) => {
      const nextConfidence = { ...state.fieldConfidence };
      delete nextConfidence[key];
      return {
        build: {
          ...state.build,
          [key]: value,
        },
        fieldConfidence: nextConfidence,
      };
    }),

  setBaseStat: (key, value) =>
    set((state) => {
      const nextConfidence = { ...state.fieldConfidence };
      delete nextConfidence[`baseStats.${key}`];
      return {
        build: {
          ...state.build,
          baseStats: {
            ...state.build.baseStats,
            [key]: Number.isFinite(value) ? value : 0,
          },
        },
        fieldConfidence: nextConfidence,
      };
    }),

  updateMeta: (patch) =>
    set((state) => ({
      build: {
        ...state.build,
        meta: {
          ...state.build.meta,
          ...patch,
        },
      },
    })),

  updateWeapon: (patch) =>
    set((state) => {
      const nextConfidence = { ...state.fieldConfidence };
      for (const k of Object.keys(patch)) {
        delete nextConfidence[`weapon.${k}`];
      }
      return {
        build: {
          ...state.build,
          weapon: {
            ...state.build.weapon,
            ...patch,
          },
        },
        fieldConfidence: nextConfidence,
      };
    }),

  setAttachmentSet: (slot, setBonusId) =>
    set((state) => {
      const attachments = ensureFourAttachments(state.build.weapon.attachments).map((att) =>
        att.slot === slot ? { ...att, setBonusId } : att,
      );
      const nextConfidence = { ...state.fieldConfidence };
      delete nextConfidence[`attachment.${slot}.setBonusId`];
      return {
        build: {
          ...state.build,
          weapon: {
            ...state.build.weapon,
            attachments,
          },
        },
        fieldConfidence: nextConfidence,
      };
    }),

  updateAttachmentSubstat: (slot, index, patch) =>
    set((state) => {
      const attachments = ensureFourAttachments(state.build.weapon.attachments).map((att) => {
        if (att.slot !== slot) return att;
        const substats = att.substats.map((sub, i) => {
          if (i !== index) return sub;
          const updated: Substat = {
            ...sub,
            ...patch,
          };
          // Clear low-confidence flag once user manually edits the substat
          if (!('confidence' in patch)) {
            delete updated.confidence;
          }
          return updated;
        });
        return { ...att, substats };
      });
      return {
        build: {
          ...state.build,
          weapon: {
            ...state.build.weapon,
            attachments,
          },
        },
      };
    }),

  addAttachmentSubstat: (slot) =>
    set((state) => {
      const attachments = ensureFourAttachments(state.build.weapon.attachments).map((att) => {
        if (att.slot !== slot || att.substats.length >= 4) return att;
        return {
          ...att,
          substats: [...att.substats, { key: 'atkPct' as StatKey, value: 3.0 }],
        };
      });
      return {
        build: {
          ...state.build,
          weapon: {
            ...state.build.weapon,
            attachments,
          },
        },
      };
    }),

  removeAttachmentSubstat: (slot, index) =>
    set((state) => {
      const attachments = ensureFourAttachments(state.build.weapon.attachments).map((att) => {
        if (att.slot !== slot) return att;
        return {
          ...att,
          substats: att.substats.filter((_, i) => i !== index),
        };
      });
      return {
        build: {
          ...state.build,
          weapon: {
            ...state.build.weapon,
            attachments,
          },
        },
      };
    }),

  toggleFixedKey: (keyId) =>
    set((state) => {
      const current = state.build.neuralHelix.fixedKeys;
      const exists = current.includes(keyId);
      const next = exists
        ? current.filter((id) => id !== keyId)
        : current.length < 3
          ? [...current, keyId]
          : current;
      return {
        build: {
          ...state.build,
          neuralHelix: {
            ...state.build.neuralHelix,
            fixedKeys: next,
          },
        },
      };
    }),

  toggleCommonKey: (keyId) =>
    set((state) => {
      const current = state.build.neuralHelix.commonKeys;
      const exists = current.includes(keyId);
      const next = exists
        ? current.filter((id) => id !== keyId)
        : current.length < 3
          ? [...current, keyId]
          : current;
      return {
        build: {
          ...state.build,
          neuralHelix: {
            ...state.build.neuralHelix,
            commonKeys: next,
          },
        },
      };
    }),

  setCustomPortraitUrl: (url) =>
    set((state) => {
      if (state.customPortraitUrl && state.customPortraitUrl.startsWith('blob:')) {
        URL.revokeObjectURL(state.customPortraitUrl);
      }
      return { customPortraitUrl: url };
    }),

  setCustomWeaponUrl: (url) =>
    set((state) => {
      if (state.customWeaponUrl && state.customWeaponUrl.startsWith('blob:')) {
        URL.revokeObjectURL(state.customWeaponUrl);
      }
      return { customWeaponUrl: url };
    }),

  setHelixRefUrl: (url) =>
    set((state) => {
      if (state.helixRefUrl && state.helixRefUrl.startsWith('blob:')) {
        URL.revokeObjectURL(state.helixRefUrl);
      }
      return { helixRefUrl: url };
    }),

  setHelixIcons: (icons) => set(() => ({ helixIcons: icons })),

  setOcrState: (patch) =>
    set((state) => ({
      ocr: {
        ...state.ocr,
        ...patch,
      },
    })),

  clearFieldConfidence: (fieldKey) =>
    set((state) => {
      const next = { ...state.fieldConfidence };
      delete next[fieldKey];
      return { fieldConfidence: next };
    }),

  applyRecommendation: (patch) =>
    set((state) => {
      const nextConfidence = { ...state.fieldConfidence };
      const currentAttachments = ensureFourAttachments(state.build.weapon.attachments);

      const nextAttachments = currentAttachments.map((att) => {
        let nextSetBonusId = att.setBonusId;
        if (patch.setBonusId) {
          nextSetBonusId = att.slot === 'muzzle' ? 'none' : patch.setBonusId;
        }

        let nextSubstats = att.substats;
        if (
          patch.fillEmptySubstats &&
          patch.fillEmptySubstats.length > 0 &&
          att.substats.length === 0
        ) {
          const maxForSlot = att.slot === 'muzzle' ? 4 : 3;
          nextSubstats = patch.fillEmptySubstats
            .slice(0, maxForSlot)
            .map((key) => ({ key, value: 0 }));
        }

        return {
          ...att,
          setBonusId: nextSetBonusId,
          substats: nextSubstats,
        };
      });

      if (patch.weaponId) {
        delete nextConfidence.weaponId;
      }

      return {
        build: {
          ...state.build,
          weapon: {
            ...state.build.weapon,
            weaponId: patch.weaponId ?? state.build.weapon.weaponId,
            attachments: nextAttachments,
          },
          neuralHelix: {
            ...state.build.neuralHelix,
            fixedKeys: patch.fixedKeyIds
              ? patch.fixedKeyIds.slice(0, 3)
              : state.build.neuralHelix.fixedKeys,
          },
        },
        fieldConfidence: nextConfidence,
      };
    }),

  mergeOcrResult: (result) =>
    set((state) => {
      const nextBuild: DollBuild = {
        ...state.build,
        baseStats: { ...state.build.baseStats },
        weapon: {
          ...state.build.weapon,
          attachments: ensureFourAttachments(state.build.weapon.attachments),
        },
      };

      if (result.dollId) {
        const dollChanged = result.dollId !== state.build.dollId;
        nextBuild.dollId = result.dollId;
        if (dollChanged) {
          nextBuild.neuralHelix = {
            ...nextBuild.neuralHelix,
            fixedKeys: [],
          };
        }
      }
      if (typeof result.level === 'number' && result.level >= 1 && result.level <= 60) {
        nextBuild.level = Math.round(result.level);
      }
      if (
        typeof result.fortification === 'number' &&
        result.fortification >= 0 &&
        result.fortification <= 6
      ) {
        nextBuild.fortification = Math.round(result.fortification);
      }
      if (typeof result.affinity === 'number' && result.affinity >= 1 && result.affinity <= 8) {
        nextBuild.affinity = Math.round(result.affinity);
      }
      if (typeof result.combatEffectiveness === 'number' && result.combatEffectiveness >= 0) {
        nextBuild.combatEffectiveness = Math.round(result.combatEffectiveness);
      }
      if (result.baseStats) {
        for (const [k, v] of Object.entries(result.baseStats)) {
          if (typeof v === 'number' && Number.isFinite(v)) {
            nextBuild.baseStats[k as StatKey] = v;
          }
        }
      }
      if (result.weapon) {
        if (result.weapon.weaponId) {
          nextBuild.weapon.weaponId = result.weapon.weaponId;
        }
        if (
          typeof result.weapon.level === 'number' &&
          result.weapon.level >= 1 &&
          result.weapon.level <= 60
        ) {
          nextBuild.weapon.level = Math.round(result.weapon.level);
        }
        if (
          typeof result.weapon.calibration === 'number' &&
          result.weapon.calibration >= 1 &&
          result.weapon.calibration <= 6
        ) {
          nextBuild.weapon.calibration = Math.round(result.weapon.calibration);
        }
      }
      if (result.detectedSetBonusId && result.screenType === 'weapon') {
        nextBuild.weapon.attachments = nextBuild.weapon.attachments.map((att) => ({
          ...att,
          setBonusId: att.slot === 'muzzle' ? 'none' : result.detectedSetBonusId!,
        }));
      }
      if (result.attachment) {
        const targetSlot = result.attachment.slot;
        nextBuild.weapon.attachments = nextBuild.weapon.attachments.map((att) =>
          att.slot === targetSlot
            ? {
                slot: targetSlot,
                setBonusId:
                  targetSlot === 'muzzle' && !result.attachment!.setBonusId
                    ? 'none'
                    : result.attachment!.setBonusId || att.setBonusId,
                substats:
                  result.attachment!.substats.length > 0
                    ? result.attachment!.substats.slice(0, 4)
                    : att.substats,
              }
            : att,
        );
      }

      return {
        build: nextBuild,
        fieldConfidence: {
          ...state.fieldConfidence,
          ...result.fieldConfidence,
        },
        ocr: {
          ...state.ocr,
          lastWarnings: result.warnings,
          lastRawLines: result.rawLines,
        },
      };
    }),

  loadBuild: (build, options) =>
    set(() => ({
      build: {
        ...build,
        weapon: {
          ...build.weapon,
          attachments: ensureFourAttachments(build.weapon.attachments),
        },
      },
      fieldConfidence: {},
      hydratedFromUrl: Boolean(options?.fromUrl),
    })),

  resetBuild: () =>
    set((state) => {
      if (state.customPortraitUrl && state.customPortraitUrl.startsWith('blob:')) {
        URL.revokeObjectURL(state.customPortraitUrl);
      }
      if (state.customWeaponUrl && state.customWeaponUrl.startsWith('blob:')) {
        URL.revokeObjectURL(state.customWeaponUrl);
      }
      if (state.helixRefUrl && state.helixRefUrl.startsWith('blob:')) {
        URL.revokeObjectURL(state.helixRefUrl);
      }
      clearDraftFromStorage();
      return {
        build: createDefaultBuild(),
        fieldConfidence: {},
        customPortraitUrl: null,
        customWeaponUrl: null,
        helixRefUrl: null,
        helixIcons: null,
        hydratedFromUrl: false,
        ocr: initialOcrState,
      };
    }),
}));
