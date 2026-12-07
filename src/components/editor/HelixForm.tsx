'use client';

import React from 'react';
import { Check, Cpu } from 'lucide-react';
import { CommonKeyEntry, DollCatalogEntry, FixedKeyEntry } from '@/lib/schema';
import { useBuildStore } from '@/store/useBuildStore';

interface HelixFormProps {
  activeDoll: DollCatalogEntry | undefined;
  fixedKeys: FixedKeyEntry[];
  commonKeys: CommonKeyEntry[];
}

const DEFAULT_FIXED_NODES = ['2-1', '2-3', '4-1', '4-3', '6-1', '6-3'] as const;

export function HelixForm({ activeDoll, fixedKeys, commonKeys }: HelixFormProps) {
  const neuralHelix = useBuildStore((s) => s.build.neuralHelix);
  const helixRefUrl = useBuildStore((s) => s.helixRefUrl);
  const toggleFixedKey = useBuildStore((s) => s.toggleFixedKey);
  const toggleCommonKey = useBuildStore((s) => s.toggleCommonKey);

  const catalogFixedKeys = activeDoll
    ? fixedKeys.filter((k) => k.dollId === activeDoll.id)
    : [];

  const dollFixedKeys: FixedKeyEntry[] =
    catalogFixedKeys.length > 0
      ? catalogFixedKeys
      : activeDoll
        ? DEFAULT_FIXED_NODES.map((node) => ({
            id: `${activeDoll.id}-node-${node}`,
            dollId: activeDoll.id,
            name: `Fixed Key ${node}`,
            node,
            summary: `${activeDoll.name} Neural Helix Fixed Key unlocked at node ${node}.`,
          }))
        : [];

  return (
    <div className="space-y-6">
      {helixRefUrl && (
        <section className="rounded-lg border border-purple-500/40 bg-slate-950/80 p-3 space-y-2">
          <div className="text-[11px] font-mono uppercase tracking-wider text-purple-300">
            Uploaded Neural Helix Wheel (Visual Reference)
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={helixRefUrl}
            alt="Uploaded Neural Helix wheel reference"
            className="w-full max-h-52 object-contain rounded border border-slate-800 bg-black"
          />
        </section>
      )}

      {/* Fixed Keys (Max 3) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-mono uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-amber-400" />
            Fixed Keys — {activeDoll?.name ?? 'T-Doll'}
          </h3>
          <span className="text-xs font-mono text-amber-400">
            {neuralHelix.fixedKeys.length} / 3 Selected
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {dollFixedKeys.map((keyItem) => {
            const selected = neuralHelix.fixedKeys.includes(keyItem.id);
            const disabled = !selected && neuralHelix.fixedKeys.length >= 3;

            return (
              <button
                key={keyItem.id}
                type="button"
                disabled={disabled}
                onClick={() => toggleFixedKey(keyItem.id)}
                className={`text-left p-3 rounded-lg border transition-all ${
                  selected
                    ? 'border-amber-400 bg-amber-500/10'
                    : disabled
                      ? 'border-slate-800/60 bg-slate-950/40 opacity-45 cursor-not-allowed'
                      : 'border-slate-800 bg-slate-900/70 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 font-mono text-[10px] text-amber-300 shrink-0">
                      {keyItem.node}
                    </span>
                    <span className="text-sm font-medium text-slate-100 truncate">
                      {keyItem.name}
                    </span>
                  </div>
                  {selected && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
                </div>
                <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                  {keyItem.summary}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Common Keys (Max 3) */}
      <section className="space-y-3 pt-2 border-t border-slate-800/80">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-mono uppercase tracking-widest text-slate-400">
            Common Keys (Universal)
          </h3>
          <span className="text-xs font-mono text-sky-400">
            {neuralHelix.commonKeys.length} / 3 Selected
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {commonKeys.map((keyItem) => {
            const selected = neuralHelix.commonKeys.includes(keyItem.id);
            const disabled = !selected && neuralHelix.commonKeys.length >= 3;

            return (
              <button
                key={keyItem.id}
                type="button"
                disabled={disabled}
                onClick={() => toggleCommonKey(keyItem.id)}
                className={`text-left p-3 rounded-lg border transition-all ${
                  selected
                    ? 'border-sky-400 bg-sky-500/10'
                    : disabled
                      ? 'border-slate-800/60 bg-slate-950/40 opacity-45 cursor-not-allowed'
                      : 'border-slate-800 bg-slate-900/70 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-slate-100 truncate">
                    {keyItem.name}
                  </span>
                  {selected && <Check className="w-4 h-4 text-sky-400 shrink-0" />}
                </div>
                <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                  {keyItem.summary}
                </p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
