'use client';

import React from 'react';
import { RefreshCw, RotateCcw, Sliders } from 'lucide-react';
import {
  AspectPresetKey,
  DEFAULT_ROI_ADJUSTMENT,
  NormalizedBox,
  RoiAdjustment,
} from '@/lib/ocr/roiPresets';

interface CropPreviewProps {
  imageUrl: string;
  aspectRatio: AspectPresetKey;
  boxes: NormalizedBox[];
  adjustment: RoiAdjustment;
  onChangeAdjustment: (next: RoiAdjustment) => void;
  onRerun?: () => void;
  isProcessing?: boolean;
}

export function CropPreview({
  imageUrl,
  aspectRatio,
  boxes,
  adjustment,
  onChangeAdjustment,
  onRerun,
  isProcessing = false,
}: CropPreviewProps) {
  const formatPct = (val: number) => `${val >= 0 ? '+' : ''}${Math.round(val * 100)}%`;

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-3 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
          <Sliders className="w-3.5 h-3.5 text-amber-400" />
          <span>ROI Debug Overlay ({aspectRatio})</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChangeAdjustment(DEFAULT_ROI_ADJUSTMENT)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700/80"
            title="Reset ROI offset and scale"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
          {onRerun && (
            <button
              type="button"
              disabled={isProcessing}
              onClick={onRerun}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-mono font-semibold bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 transition-colors"
            >
              <RefreshCw className={`w-3 h-3 ${isProcessing ? 'animate-spin' : ''}`} />
              Re-scan ROI
            </button>
          )}
        </div>
      </div>

      {/* Image + Normalized ROI Overlay (tight wrapper so % boxes match exact image bounds) */}
      <div className="flex justify-center w-full overflow-hidden rounded-md border border-slate-800 bg-black p-1">
        <div className="relative inline-block max-w-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt="Uploaded screenshot preview with OCR ROI overlay"
            className="block max-h-72 w-auto max-w-full select-none"
          />

          <div className="pointer-events-none absolute inset-0">
            {boxes.map((box) => (
              <div
                key={box.id}
                style={{
                  left: `${box.x * 100}%`,
                  top: `${box.y * 100}%`,
                  width: `${box.w * 100}%`,
                  height: `${box.h * 100}%`,
                  borderColor: box.color,
                  backgroundColor: `${box.color}14`,
                }}
                className="absolute border rounded-sm"
              >
                <span
                  style={{ backgroundColor: box.color }}
                  className="absolute -top-3.5 left-0 px-1 py-[1px] text-[9px] font-mono font-bold text-slate-950 leading-none whitespace-nowrap rounded-t-sm"
                >
                  {box.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Manual ROI Nudge Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
        <label className="block">
          <div className="flex justify-between text-[11px] font-mono text-slate-400 mb-1">
            <span>Offset X</span>
            <span className="text-slate-200">{formatPct(adjustment.offsetX)}</span>
          </div>
          <input
            type="range"
            min={-0.15}
            max={0.15}
            step={0.01}
            value={adjustment.offsetX}
            onChange={(e) =>
              onChangeAdjustment({ ...adjustment, offsetX: Number(e.target.value) })
            }
            className="w-full accent-amber-400"
          />
        </label>

        <label className="block">
          <div className="flex justify-between text-[11px] font-mono text-slate-400 mb-1">
            <span>Offset Y</span>
            <span className="text-slate-200">{formatPct(adjustment.offsetY)}</span>
          </div>
          <input
            type="range"
            min={-0.15}
            max={0.15}
            step={0.01}
            value={adjustment.offsetY}
            onChange={(e) =>
              onChangeAdjustment({ ...adjustment, offsetY: Number(e.target.value) })
            }
            className="w-full accent-amber-400"
          />
        </label>

        <label className="block">
          <div className="flex justify-between text-[11px] font-mono text-slate-400 mb-1">
            <span>ROI Scale</span>
            <span className="text-slate-200">{Math.round(adjustment.scale * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.85}
            max={1.15}
            step={0.01}
            value={adjustment.scale}
            onChange={(e) =>
              onChangeAdjustment({ ...adjustment, scale: Number(e.target.value) })
            }
            className="w-full accent-amber-400"
          />
        </label>
      </div>
    </div>
  );
}
