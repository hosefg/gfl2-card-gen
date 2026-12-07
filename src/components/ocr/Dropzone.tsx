'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  Cpu,
  Crop,
  Crosshair,
  Eye,
  EyeOff,
  Loader2,
  ScanLine,
  Shield,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { CropPreview } from '@/components/ocr/CropPreview';
import { RawOcrLine, parseOcrLines } from '@/lib/ocr/parser';
import { loadImageElementFromUrl, preprocessRoiToCanvas } from '@/lib/ocr/preprocess';
import {
  AspectPresetKey,
  DEFAULT_ROI_ADJUSTMENT,
  OcrInputMode,
  OcrScreenTarget,
  RoiAdjustment,
  detectAspectRatio,
  getRoiBoxes,
} from '@/lib/ocr/roiPresets';
import { recognizeCanvas } from '@/lib/ocr/worker';
import {
  AttachmentSetEntry,
  AttachmentSlot,
  DollCatalogEntry,
  WeaponCatalogEntry,
} from '@/lib/schema';
import { HelixCroppedIcons, useBuildStore } from '@/store/useBuildStore';

interface DropzoneProps {
  dolls: DollCatalogEntry[];
  weapons: WeaponCatalogEntry[];
  attachmentSets: AttachmentSetEntry[];
}

export type UploadSlotId =
  | 'overview'
  | 'weapon'
  | 'muzzle'
  | 'optic'
  | 'grip'
  | 'magazine'
  | 'helix';

interface UploadSlotConfig {
  id: UploadSlotId;
  title: string;
  subtitle: string;
  screenTarget: OcrScreenTarget | 'helix';
  attachmentSlot?: AttachmentSlot;
  kind: 'ocr' | 'ref';
}

const UPLOAD_SLOTS: UploadSlotConfig[] = [
  {
    id: 'overview',
    title: 'Unit Overview',
    subtitle: 'Doll, V0–V6, Lv, CE, Stats',
    screenTarget: 'stats',
    kind: 'ocr',
  },
  {
    id: 'weapon',
    title: 'Weapon Screen',
    subtitle: 'Weapon Name & Set Bonus',
    screenTarget: 'weapon',
    kind: 'ocr',
  },
  {
    id: 'muzzle',
    title: 'Att 1: Muzzle',
    subtitle: 'Slot 1 popup (4 substats)',
    screenTarget: 'attachment',
    attachmentSlot: 'muzzle',
    kind: 'ocr',
  },
  {
    id: 'optic',
    title: 'Att 2: Sight / Optic',
    subtitle: 'Slot 2 popup (3 substats)',
    screenTarget: 'attachment',
    attachmentSlot: 'optic',
    kind: 'ocr',
  },
  {
    id: 'grip',
    title: 'Att 3: Foregrip',
    subtitle: 'Slot 3 popup (3 substats)',
    screenTarget: 'attachment',
    attachmentSlot: 'grip',
    kind: 'ocr',
  },
  {
    id: 'magazine',
    title: 'Att 4: Underbarrel',
    subtitle: 'Slot 4 popup (3 substats)',
    screenTarget: 'attachment',
    attachmentSlot: 'magazine',
    kind: 'ocr',
  },
  {
    id: 'helix',
    title: 'Neural Helix Wheel',
    subtitle: 'Auto-crops all 7 key icons onto card',
    screenTarget: 'helix',
    kind: 'ref',
  },
];

interface SlotUploadState {
  imageUrl: string;
  fileName: string;
  aspectRatio: AspectPresetKey;
  status: 'processing' | 'done' | 'error';
  warningCount: number;
}

async function cropImageRegionToDataUrl(
  imageUrl: string,
  rect: { x: number; y: number; w: number; h: number },
): Promise<string> {
  const img = await loadImageElementFromUrl(imageUrl);
  const sw = Math.max(1, Math.round(img.naturalWidth * rect.w));
  const sh = Math.max(1, Math.round(img.naturalHeight * rect.h));
  const sx = Math.max(0, Math.round(img.naturalWidth * rect.x));
  const sy = Math.max(0, Math.round(img.naturalHeight * rect.y));

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  }
  return canvas.toDataURL('image/png');
}

function cropSquareCenterToDataUrl(
  img: HTMLImageElement,
  cx16: number,
  cy: number,
  sizeH: number,
): string {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const sizePx = Math.max(16, Math.round(h * sizeH));
  // Anchor horizontal offset from screen center relative to 16:9 wheel geometry so 16:9 / 16:10 / 21:9 stay centered
  const centerX = w / 2 + (cx16 - 0.5) * (h * (16 / 9));
  const centerY = h * cy;
  const sx = Math.max(0, Math.min(w - sizePx, Math.round(centerX - sizePx / 2)));
  const sy = Math.max(0, Math.min(h - sizePx, Math.round(centerY - sizePx / 2)));

  const outSize = 128;
  const canvas = document.createElement('canvas');
  canvas.width = outSize;
  canvas.height = outSize;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sizePx, sizePx, 0, 0, outSize, outSize);
  }
  return canvas.toDataURL('image/png');
}

async function extractHelixIconsFromUrl(imageUrl: string): Promise<HelixCroppedIcons> {
  const img = await loadImageElementFromUrl(imageUrl);
  return {
    fixed: [
      cropSquareCenterToDataUrl(img, 0.33, 0.352, 0.106),
      cropSquareCenterToDataUrl(img, 0.314, 0.5, 0.106),
      cropSquareCenterToDataUrl(img, 0.332, 0.648, 0.106),
    ],
    common: [
      cropSquareCenterToDataUrl(img, 0.66, 0.334, 0.128),
      cropSquareCenterToDataUrl(img, 0.68, 0.5, 0.128),
      cropSquareCenterToDataUrl(img, 0.656, 0.668, 0.128),
    ],
    expansion: cropSquareCenterToDataUrl(img, 0.489, 0.758, 0.126),
  };
}

export function Dropzone({ dolls, weapons, attachmentSets }: DropzoneProps) {
  const fileInputsRef = useRef<Partial<Record<UploadSlotId, HTMLInputElement | null>>>({});

  const [inputMode, setInputMode] = useState<OcrInputMode>('fullscreen');
  const [activeSlotId, setActiveSlotId] = useState<UploadSlotId>('overview');
  const [dragOverSlot, setDragOverSlot] = useState<UploadSlotId | null>(null);
  const [slots, setSlots] = useState<Partial<Record<UploadSlotId, SlotUploadState>>>({});
  const [previewSlotId, setPreviewSlotId] = useState<UploadSlotId | null>(null);
  const [showRawLines, setShowRawLines] = useState(false);
  const [adjustment, setAdjustment] = useState<RoiAdjustment>(DEFAULT_ROI_ADJUSTMENT);

  const ocr = useBuildStore((s) => s.ocr);
  const setOcrState = useBuildStore((s) => s.setOcrState);
  const mergeOcrResult = useBuildStore((s) => s.mergeOcrResult);
  const setCustomPortraitUrl = useBuildStore((s) => s.setCustomPortraitUrl);
  const setCustomWeaponUrl = useBuildStore((s) => s.setCustomWeaponUrl);
  const setHelixRefUrl = useBuildStore((s) => s.setHelixRefUrl);
  const setHelixIcons = useBuildStore((s) => s.setHelixIcons);
  const helixIcons = useBuildStore((s) => s.helixIcons);

  const slotsRef = useRef(slots);
  slotsRef.current = slots;

  useEffect(() => {
    return () => {
      for (const entry of Object.values(slotsRef.current)) {
        if (entry?.imageUrl?.startsWith('blob:')) {
          URL.revokeObjectURL(entry.imageUrl);
        }
      }
    };
  }, []);

  const previewSlotConfig = useMemo(
    () => UPLOAD_SLOTS.find((s) => s.id === previewSlotId) ?? null,
    [previewSlotId],
  );
  const previewSlotData = previewSlotId ? slots[previewSlotId] : undefined;

  const previewBoxes = useMemo(() => {
    if (!previewSlotConfig || !previewSlotData || previewSlotConfig.screenTarget === 'helix') {
      return [];
    }
    return getRoiBoxes({
      mode: inputMode,
      screenTarget: previewSlotConfig.screenTarget,
      aspectRatio: previewSlotData.aspectRatio,
      attachmentSlot: previewSlotConfig.attachmentSlot,
      adjustment,
    });
  }, [previewSlotConfig, previewSlotData, inputMode, adjustment]);

  const runSlotOcr = useCallback(
    async (
      slotCfg: UploadSlotConfig,
      imageUrl: string,
      roiAdj: RoiAdjustment,
      modeOverride?: OcrInputMode,
    ) => {
      const activeMode = modeOverride ?? inputMode;
      const img = await loadImageElementFromUrl(imageUrl);
      const aspect = detectAspectRatio(img.naturalWidth, img.naturalHeight);

      if (slotCfg.screenTarget === 'helix') {
        const croppedIcons = await extractHelixIconsFromUrl(imageUrl);
        setHelixRefUrl(imageUrl);
        setHelixIcons(croppedIcons);
        setSlots((prev) => ({
          ...prev,
          helix: {
            imageUrl,
            fileName: prev.helix?.fileName ?? 'Neural Helix Wheel',
            aspectRatio: aspect,
            status: 'done',
            warningCount: 0,
          },
        }));
        setOcrState({
          status: 'done',
          progress: 100,
          message: 'Auto-cropped all 7 Neural Helix key icons (3 Fixed + Expansion + 3 Common) onto the build card!',
          lastWarnings: [],
        });
        return;
      }

      const boxes = getRoiBoxes({
        mode: activeMode,
        screenTarget: slotCfg.screenTarget,
        aspectRatio: aspect,
        attachmentSlot: slotCfg.attachmentSlot,
        adjustment: roiAdj,
      });

      const collectedLines: RawOcrLine[] = [];

      for (let idx = 0; idx < boxes.length; idx += 1) {
        const box = boxes[idx];
        const basePct = Math.round((idx / boxes.length) * 100);
        setOcrState({
          status: 'processing',
          progress: Math.max(5, basePct),
          message: `${slotCfg.title}: reading ${box.label}...`,
        });

        const processedCanvas = preprocessRoiToCanvas(img, box, {
          scaleFactor: 2,
          invertDarkUi: box.invertDarkUi,
          binarize: box.binarize ?? false,
          threshold: box.threshold,
          boostColoredText: box.boostColoredText ?? false,
        });

        const recognized = await recognizeCanvas(
          processedCanvas,
          box.whitelist,
          (p, statusText) => {
            const boxShare = 100 / boxes.length;
            const totalPct = Math.min(99, Math.round(basePct + p * boxShare));
            setOcrState({
              progress: totalPct,
              message: `${slotCfg.title} (${box.label}): ${statusText}`,
            });
          },
          box.psm ?? '6',
        );

        for (const line of recognized.lines) {
          collectedLines.push({
            text: line.text,
            confidence: line.confidence,
            regionId: box.id,
          });
        }
      }

      const parsed = parseOcrLines({
        lines: collectedLines,
        screenType: activeMode === 'snippet' ? 'snippet' : slotCfg.screenTarget,
        targetAttachmentSlot: slotCfg.attachmentSlot,
        catalog: { dolls, weapons, attachmentSets },
      });

      mergeOcrResult(parsed);

      setSlots((prev) => ({
        ...prev,
        [slotCfg.id]: {
          imageUrl,
          fileName: prev[slotCfg.id]?.fileName ?? slotCfg.title,
          aspectRatio: aspect,
          status: 'done',
          warningCount: parsed.warnings.length,
        },
      }));

      setOcrState({
        status: 'done',
        progress: 100,
        message: `${slotCfg.title} scanned successfully.`,
        lastWarnings: parsed.warnings,
        lastRawLines: parsed.rawLines,
      });
    },
    [attachmentSets, dolls, inputMode, mergeOcrResult, setHelixIcons, setHelixRefUrl, setOcrState, weapons],
  );

  const handleUploadToSlot = useCallback(
    async (slotId: UploadSlotId, file: File) => {
      if (!file.type.startsWith('image/')) return;
      const slotCfg = UPLOAD_SLOTS.find((s) => s.id === slotId);
      if (!slotCfg) return;

      const prevUrl = slotsRef.current[slotId]?.imageUrl;
      if (prevUrl && prevUrl.startsWith('blob:') && slotId !== 'helix') {
        URL.revokeObjectURL(prevUrl);
      }

      const objectUrl = URL.createObjectURL(file);
      setActiveSlotId(slotId);
      setSlots((prev) => ({
        ...prev,
        [slotId]: {
          imageUrl: objectUrl,
          fileName: file.name || slotCfg.title,
          aspectRatio: '16:9',
          status: 'processing',
          warningCount: 0,
        },
      }));

      try {
        await runSlotOcr(slotCfg, objectUrl, adjustment);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'OCR failed.';
        setSlots((prev) => ({
          ...prev,
          [slotId]: {
            imageUrl: objectUrl,
            fileName: file.name || slotCfg.title,
            aspectRatio: '16:9',
            status: 'error',
            warningCount: 1,
          },
        }));
        setOcrState({
          status: 'error',
          progress: 100,
          message: `${slotCfg.title}: ${msg}`,
        });
      }
    },
    [adjustment, runSlotOcr, setOcrState],
  );

  // Global Ctrl+V clipboard paste into the currently selected upload slot
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (isTextInput) return;

      const items = Array.from(e.clipboardData?.items ?? []);
      const imageFile = items
        .filter((item) => item.type.startsWith('image/'))
        .map((item) => item.getAsFile())
        .find((f): f is File => f !== null);

      if (imageFile) {
        e.preventDefault();
        void handleUploadToSlot(activeSlotId, imageFile);
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [activeSlotId, handleUploadToSlot]);

  const handleClearSlot = (slotId: UploadSlotId) => {
    const existing = slots[slotId];
    if (existing?.imageUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(existing.imageUrl);
    }
    if (slotId === 'helix') {
      setHelixRefUrl(null);
      setHelixIcons(null);
    }
    if (previewSlotId === slotId) {
      setPreviewSlotId(null);
    }
    setSlots((prev) => {
      const next = { ...prev };
      delete next[slotId];
      return next;
    });
  };

  const handleCropDollPortrait = async () => {
    const url = slots.overview?.imageUrl;
    if (!url) return;
    // Center standing T-Doll on GFL2 Refitting Room Overview screen
    const cropped = await cropImageRegionToDataUrl(url, {
      x: 0.34,
      y: 0.05,
      w: 0.31,
      h: 0.85,
    });
    setCustomPortraitUrl(cropped);
    setOcrState({
      status: 'done',
      progress: 100,
      message: 'Applied cropped T-Doll portrait from Unit Overview to the build card!',
    });
  };

  const handleCropWeaponArt = async () => {
    const url = slots.weapon?.imageUrl;
    if (!url) return;
    // Center weapon render on GFL2 Weapon Overview screen
    const cropped = await cropImageRegionToDataUrl(url, {
      x: 0.36,
      y: 0.25,
      w: 0.52,
      h: 0.50,
    });
    setCustomWeaponUrl(cropped);
    setOcrState({
      status: 'done',
      progress: 100,
      message: 'Applied cropped weapon art from Weapon Screen to the build card!',
    });
  };

  const activeSlotLabel = UPLOAD_SLOTS.find((s) => s.id === activeSlotId)?.title ?? 'Unit Overview';

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0f1623]/95 p-4 space-y-3.5 shadow-xl">
      {/* Header + Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ScanLine className="w-4 h-4 text-amber-400" />
          <h2 className="text-xs font-mono uppercase tracking-widest text-slate-200">
            Screenshot Import Slots
          </h2>
        </div>

        <div className="inline-flex rounded-md border border-slate-800 bg-slate-950 p-0.5 text-[11px] font-mono">
          <button
            type="button"
            onClick={() => setInputMode('fullscreen')}
            className={`px-2 py-1 rounded transition-colors ${
              inputMode === 'fullscreen'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Full-Screen ROI
          </button>
          <button
            type="button"
            onClick={() => setInputMode('snippet')}
            className={`px-2 py-1 rounded transition-colors ${
              inputMode === 'snippet'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Cropped Snippet
          </button>
        </div>
      </div>

      {/* Paste Helper Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-slate-950/70 border border-slate-800/80 text-[11px] text-slate-400">
        <span className="flex items-center gap-1.5">
          <ClipboardPaste className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          Click any slot to upload, drag-drop onto it, or press{' '}
          <kbd className="px-1 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-[10px] text-amber-300">
            Ctrl+V
          </kbd>{' '}
          into <strong className="text-slate-200">{activeSlotLabel}</strong>
        </span>
      </div>

      {/* 7 Dedicated Upload Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {UPLOAD_SLOTS.map((slot) => {
          const uploaded = slots[slot.id];
          const isSelected = activeSlotId === slot.id;
          const isOver = dragOverSlot === slot.id;
          const isHelix = slot.id === 'helix';

          return (
            <div
              key={slot.id}
              onClick={() => setActiveSlotId(slot.id)}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverSlot(slot.id);
                setActiveSlotId(slot.id);
              }}
              onDragLeave={() => setDragOverSlot(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverSlot(null);
                const file = Array.from(e.dataTransfer.files).find((f) =>
                  f.type.startsWith('image/'),
                );
                if (file) void handleUploadToSlot(slot.id, file);
              }}
              className={`relative rounded-lg border p-2.5 transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                isHelix ? 'col-span-2 sm:col-span-3' : ''
              } ${
                isOver
                  ? 'border-amber-400 bg-amber-500/15'
                  : isSelected
                    ? 'border-amber-400/80 bg-slate-900/90 shadow-[0_0_0_1px_rgba(245,158,11,0.25)]'
                    : 'border-slate-800 bg-slate-950/65 hover:border-slate-600'
              }`}
            >
              <input
                ref={(el) => {
                  fileInputsRef.current[slot.id] = el;
                }}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleUploadToSlot(slot.id, file);
                  e.target.value = '';
                }}
                className="hidden"
              />

              <div className="flex items-start justify-between gap-1.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {slot.id === 'overview' && <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                    {slot.id === 'weapon' && <Crosshair className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                    {slot.id === 'helix' && <Cpu className="w-3.5 h-3.5 text-purple-400 shrink-0" />}
                    {slot.screenTarget === 'attachment' && (
                      <Sparkles className="w-3 h-3 text-emerald-400 shrink-0" />
                    )}
                    <span className="text-xs font-semibold text-slate-100 truncate">
                      {slot.title}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 truncate mt-0.5">{slot.subtitle}</p>
                </div>

                {uploaded && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleClearSlot(slot.id);
                    }}
                    className="p-0.5 rounded text-slate-500 hover:text-rose-400 hover:bg-slate-800 shrink-0"
                    title={`Clear ${slot.title}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {uploaded ? (
                <div className="space-y-1.5">
                  <div className="relative h-14 w-full rounded overflow-hidden border border-slate-800 bg-black">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={uploaded.imageUrl}
                      alt={slot.title}
                      className="w-full h-full object-cover opacity-85"
                    />
                    <div className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-slate-950/90 border border-slate-700 text-[9px] font-mono flex items-center gap-1">
                      {uploaded.status === 'processing' && (
                        <Loader2 className="w-2.5 h-2.5 text-amber-400 animate-spin" />
                      )}
                      {uploaded.status === 'done' && (
                        <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" />
                      )}
                      {uploaded.status === 'error' && (
                        <AlertTriangle className="w-2.5 h-2.5 text-rose-400" />
                      )}
                      <span className="text-slate-200">{uploaded.status}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        fileInputsRef.current[slot.id]?.click();
                      }}
                      className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                    >
                      Replace
                    </button>

                    {slot.kind === 'ocr' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPreviewSlotId((cur) => (cur === slot.id ? null : slot.id));
                        }}
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-900 hover:bg-slate-800 text-sky-300 border border-slate-700"
                      >
                        {previewSlotId === slot.id ? (
                          <EyeOff className="w-2.5 h-2.5" />
                        ) : (
                          <Eye className="w-2.5 h-2.5" />
                        )}
                        ROI
                      </button>
                    )}

                    {slot.id === 'overview' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleCropDollPortrait();
                        }}
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40"
                        title="Auto-crop T-Doll from Overview as Card Portrait"
                      >
                        <Crop className="w-2.5 h-2.5" />
                        Use Portrait
                      </button>
                    )}

                    {slot.id === 'weapon' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleCropWeaponArt();
                        }}
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40"
                        title="Auto-crop Weapon artwork onto the Card"
                      >
                        <Crop className="w-2.5 h-2.5" />
                        Use Art
                      </button>
                    )}

                    {slot.id === 'helix' && helixIcons && (
                      <div className="flex items-center gap-1 ml-1">
                        {[...helixIcons.fixed, helixIcons.expansion, ...helixIcons.common].map(
                          (src, i) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              key={i}
                              src={src}
                              alt={`Cropped key ${i + 1}`}
                              className={`w-6 h-6 rounded-full border object-cover ${
                                i < 3
                                  ? 'border-amber-400/70'
                                  : i === 3
                                    ? 'border-yellow-300'
                                    : 'border-sky-400/70'
                              }`}
                            />
                          ),
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveSlotId(slot.id);
                    fileInputsRef.current[slot.id]?.click();
                  }}
                  className="w-full py-2 rounded border border-dashed border-slate-700 hover:border-amber-400/70 bg-slate-900/40 text-[11px] text-slate-400 hover:text-amber-300 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Upload className="w-3 h-3" />
                  Upload / Drop
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Live Progress Bar */}
      {ocr.status !== 'idle' && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-slate-300 truncate flex items-center gap-1.5">
              {ocr.status === 'processing' && (
                <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin shrink-0" />
              )}
              {ocr.status === 'done' && (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              )}
              {ocr.status === 'error' && (
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              )}
              {ocr.message}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-amber-400">{ocr.progress}%</span>
              {ocr.status !== 'processing' && (
                <button
                  type="button"
                  onClick={() =>
                    setOcrState({
                      status: 'idle',
                      progress: 0,
                      message: '',
                      queue: [],
                      lastWarnings: [],
                      lastRawLines: [],
                    })
                  }
                  className="text-[10px] text-slate-400 hover:text-slate-200 underline"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                ocr.status === 'error' ? 'bg-rose-500' : 'bg-amber-400'
              }`}
              style={{ width: `${ocr.progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Warnings / Low-Confidence Alert */}
      {ocr.lastWarnings.length > 0 && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-950/25 p-2.5 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              Verify Flagged OCR Values ({ocr.lastWarnings.length})
            </span>
            {ocr.lastRawLines.length > 0 && (
              <button
                type="button"
                onClick={() => setShowRawLines((v) => !v)}
                className="text-[10px] font-mono text-slate-400 hover:text-slate-200 underline"
              >
                {showRawLines ? 'Hide Raw OCR' : 'Show Raw OCR'}
              </button>
            )}
          </div>
          <ul className="list-disc list-inside text-[11px] text-amber-200/90 space-y-0.5">
            {ocr.lastWarnings.slice(0, 5).map((warn, idx) => (
              <li key={idx}>{warn}</li>
            ))}
          </ul>
          {showRawLines && (
            <pre className="mt-2 p-2 rounded bg-slate-950/90 border border-slate-800 text-[10px] font-mono text-slate-400 max-h-28 overflow-auto whitespace-pre-wrap">
              {ocr.lastRawLines.join('\n') || '(No text detected)'}
            </pre>
          )}
        </div>
      )}

      {/* Per-Slot ROI Debug Overlay & Nudge Controls */}
      {previewSlotConfig && previewSlotData && previewSlotConfig.kind === 'ocr' && (
        <CropPreview
          imageUrl={previewSlotData.imageUrl}
          aspectRatio={previewSlotData.aspectRatio}
          boxes={previewBoxes}
          adjustment={adjustment}
          onChangeAdjustment={setAdjustment}
          onRerun={() => void runSlotOcr(previewSlotConfig, previewSlotData.imageUrl, adjustment)}
          isProcessing={ocr.status === 'processing'}
        />
      )}
    </div>
  );
}
