'use client';

import React, { useMemo, useRef, useState } from 'react';
import { AlertTriangle, ImagePlus, Search, Trash2, User } from 'lucide-react';
import {
  BASE_STAT_KEYS,
  DollCatalogEntry,
  PERCENT_STAT_KEYS,
  STAT_LABELS,
  ServerRegion,
  StatKey,
} from '@/lib/schema';
import { useBuildStore } from '@/store/useBuildStore';

interface DollFormProps {
  dolls: DollCatalogEntry[];
}

const SERVERS: ServerRegion[] = ['Darkwinter', 'HaoPlay', 'CN'];
const ELEMENT_FILTERS = [
  'All',
  'Burn',
  'Freeze',
  'Hydro',
  'Corrosion',
  'Electric',
  'Physical',
  'Resonance',
] as const;

function getConfidenceRing(confidence: number | undefined): string {
  if (typeof confidence === 'number' && confidence < 80) {
    return 'border-amber-400/90 ring-1 ring-amber-400/50 bg-amber-950/20';
  }
  return 'border-slate-700/80 focus:border-amber-400';
}

export function DollForm({ dolls }: DollFormProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [elementFilter, setElementFilter] = useState<(typeof ELEMENT_FILTERS)[number]>('All');
  const [rarityFilter, setRarityFilter] = useState<'all' | 5 | 4>('all');

  const build = useBuildStore((s) => s.build);
  const fieldConfidence = useBuildStore((s) => s.fieldConfidence);
  const customPortraitUrl = useBuildStore((s) => s.customPortraitUrl);
  const selectDoll = useBuildStore((s) => s.selectDoll);
  const updateCoreField = useBuildStore((s) => s.updateCoreField);
  const setBaseStat = useBuildStore((s) => s.setBaseStat);
  const updateMeta = useBuildStore((s) => s.updateMeta);
  const setCustomPortraitUrl = useBuildStore((s) => s.setCustomPortraitUrl);

  const activeDoll = useMemo(
    () => dolls.find((d) => d.id === build.dollId) ?? dolls[0],
    [dolls, build.dollId],
  );

  const filteredDolls = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dolls.filter((doll) => {
      if (rarityFilter !== 'all' && doll.rarity !== rarityFilter) return false;
      if (elementFilter !== 'All' && doll.element !== elementFilter) return false;
      if (!q) return true;
      return (
        doll.name.toLowerCase().includes(q) ||
        doll.weaponType.toLowerCase().includes(q) ||
        doll.role.toLowerCase().includes(q) ||
        doll.element.toLowerCase().includes(q)
      );
    });
  }, [dolls, searchQuery, elementFilter, rarityFilter]);

  const handlePortraitUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setCustomPortraitUrl(objectUrl);
    e.target.value = '';
  };

  const renderConfidenceBadge = (fieldKey: string) => {
    const score = fieldConfidence[fieldKey];
    if (typeof score !== 'number' || score >= 80) return null;
    return (
      <span
        className="inline-flex items-center gap-1 text-[11px] text-amber-300 font-mono"
        title={`OCR confidence ${Math.round(score)}% — please verify this value`}
      >
        <AlertTriangle className="w-3 h-3" />
        {Math.round(score)}%
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* T-Doll Roster Selector (Searchable Global Roster) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-mono uppercase tracking-widest text-slate-400">
              Select T-Doll ({filteredDolls.length}/{dolls.length} Global)
            </h3>
            {renderConfidenceBadge('dollId')}
          </div>
          {activeDoll && (
            <span className="text-[11px] font-mono text-amber-300">
              Active: {activeDoll.name} ({activeDoll.rarity}★ {activeDoll.weaponType})
            </span>
          )}
        </div>

        {/* Search & Rarity Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, weapon (AR/SMG/RF), role..."
              className="w-full pl-8 pr-3 py-1.5 rounded-md bg-slate-950/90 border border-slate-700/80 focus:border-amber-400 text-xs text-slate-100 outline-none"
            />
          </div>

          <div className="inline-flex rounded-md border border-slate-800 bg-slate-950 p-0.5 text-[11px] font-mono">
            {(['all', 5, 4] as const).map((rar) => (
              <button
                key={String(rar)}
                type="button"
                onClick={() => setRarityFilter(rar)}
                className={`px-2 py-1 rounded transition-colors ${
                  rarityFilter === rar
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {rar === 'all' ? 'All' : `${rar}★`}
              </button>
            ))}
          </div>
        </div>

        {/* Element Filter Pills */}
        <div className="flex flex-wrap gap-1.5">
          {ELEMENT_FILTERS.map((el) => {
            const active = elementFilter === el;
            return (
              <button
                key={el}
                type="button"
                onClick={() => setElementFilter(el)}
                className={`px-2 py-0.5 rounded text-[11px] font-mono border transition-colors ${
                  active
                    ? 'bg-slate-800 border-amber-400 text-amber-300'
                    : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                {el}
              </button>
            );
          })}
        </div>

        {/* Scrollable Roster Grid */}
        <div className="max-h-60 overflow-y-auto pr-1 grid grid-cols-2 sm:grid-cols-3 gap-2">
          {filteredDolls.length === 0 ? (
            <div className="col-span-full py-6 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-lg">
              No T-Dolls match &ldquo;{searchQuery}&rdquo; with current filters.
            </div>
          ) : (
            filteredDolls.map((doll) => {
              const active = build.dollId === doll.id;
              return (
                <button
                  key={doll.id}
                  type="button"
                  onClick={() => selectDoll(doll)}
                  className={`group relative text-left p-2.5 rounded-lg border transition-all ${
                    active
                      ? 'border-amber-400 bg-slate-800/90 shadow-[0_0_0_1px_rgba(245,158,11,0.35)]'
                      : 'border-slate-800 bg-slate-900/70 hover:border-slate-600'
                  }`}
                >
                  <div
                    className="absolute top-0 left-0 right-0 h-0.5 rounded-t-lg"
                    style={{ backgroundColor: doll.accentColor }}
                  />
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-xs sm:text-sm text-slate-100 truncate">
                      {doll.name}
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-950/80 text-slate-300 border border-slate-700/70 shrink-0">
                      {doll.weaponType}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-1 text-[10px] text-slate-400">
                    <span className="truncate">
                      {doll.role} •{' '}
                      <span style={{ color: doll.accentColor }}>{doll.element}</span>
                    </span>
                    <span className={doll.rarity === 5 ? 'text-amber-400 font-mono' : 'text-purple-400 font-mono'}>
                      {doll.rarity}★
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Custom Local Portrait Upload */}
      <section className="p-3.5 rounded-lg border border-slate-800 bg-slate-900/60 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-slate-200">
            Card Portrait Image (Local Only)
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Optional custom art or cropped screenshot for the card. Never uploaded; excluded from share links.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handlePortraitUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors"
          >
            <ImagePlus className="w-3.5 h-3.5 text-amber-400" />
            {customPortraitUrl ? 'Change Portrait' : 'Upload Portrait'}
          </button>
          {customPortraitUrl && (
            <button
              type="button"
              onClick={() => setCustomPortraitUrl(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 border border-rose-800/60 transition-colors"
              title="Revert to default placeholder"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </section>

      {/* Progression Controls */}
      <section className="space-y-4">
        <h3 className="text-xs font-mono uppercase tracking-widest text-slate-400">
          Unit Progression
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Level */}
          <label className="block">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-slate-300">Level (1–60)</span>
              {renderConfidenceBadge('level')}
            </div>
            <input
              type="number"
              min={1}
              max={60}
              value={build.level}
              onChange={(e) => {
                const v = Math.min(60, Math.max(1, Number(e.target.value) || 1));
                updateCoreField('level', v);
              }}
              className={`w-full px-3 py-2 rounded-md bg-slate-950/90 border text-sm font-mono tabular-nums outline-none ${getConfidenceRing(
                fieldConfidence.level,
              )}`}
            />
          </label>

          {/* Affinity */}
          <label className="block">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-slate-300">Affinity (1–8)</span>
              {renderConfidenceBadge('affinity')}
            </div>
            <input
              type="number"
              min={1}
              max={8}
              value={build.affinity}
              onChange={(e) => {
                const v = Math.min(8, Math.max(1, Number(e.target.value) || 1));
                updateCoreField('affinity', v);
              }}
              className={`w-full px-3 py-2 rounded-md bg-slate-950/90 border text-sm font-mono tabular-nums outline-none ${getConfidenceRing(
                fieldConfidence.affinity,
              )}`}
            />
          </label>

          {/* Combat Effectiveness */}
          <label className="block">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-slate-300">Combat Effectiveness</span>
              {renderConfidenceBadge('combatEffectiveness')}
            </div>
            <input
              type="number"
              min={0}
              max={99999}
              value={build.combatEffectiveness}
              onChange={(e) => {
                const v = Math.max(0, Math.round(Number(e.target.value) || 0));
                updateCoreField('combatEffectiveness', v);
              }}
              className={`w-full px-3 py-2 rounded-md bg-slate-950/90 border text-sm font-mono tabular-nums outline-none ${getConfidenceRing(
                fieldConfidence.combatEffectiveness,
              )}`}
            />
          </label>
        </div>

        {/* Fortification V0-V6 */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs text-slate-300">Fortification (Vertebrae)</span>
            {renderConfidenceBadge('fortification')}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {[0, 1, 2, 3, 4, 5, 6].map((v) => {
              const active = build.fortification === v;
              return (
                <button
                  key={v}
                  type="button"
                  onClick={() => updateCoreField('fortification', v)}
                  className={`py-1.5 rounded-md font-mono text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-950/80 text-slate-300 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  V{v}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Combat Stats */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-mono uppercase tracking-widest text-slate-400">
            Combat Attributes
          </h3>
          <span className="text-[11px] text-slate-500">
            Amber border indicates OCR confidence &lt; 80%
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {BASE_STAT_KEYS.map((statKey: StatKey) => {
            const confKey = `baseStats.${statKey}`;
            const isPercent = PERCENT_STAT_KEYS.has(statKey);
            const value = build.baseStats[statKey] ?? 0;

            return (
              <label key={statKey} className="block">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-slate-300">{STAT_LABELS[statKey]}</span>
                  {renderConfidenceBadge(confKey)}
                </div>
                <div className="relative">
                  <input
                    type="number"
                    step={isPercent ? '0.1' : '1'}
                    value={value}
                    onChange={(e) => {
                      const num = Number(e.target.value);
                      setBaseStat(statKey, Number.isFinite(num) ? num : 0);
                    }}
                    className={`w-full px-3 py-2 rounded-md bg-slate-950/90 border text-sm font-mono tabular-nums outline-none ${
                      isPercent ? 'pr-7' : ''
                    } ${getConfidenceRing(fieldConfidence[confKey])}`}
                  />
                  {isPercent && (
                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500">
                      %
                    </span>
                  )}
                </div>
              </label>
            );
          })}
        </div>
      </section>

      {/* Commander Meta */}
      <section className="space-y-3 pt-2 border-t border-slate-800/80">
        <div className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-widest text-slate-400">
          <User className="w-3.5 h-3.5 text-slate-500" />
          Commander Tag (Optional)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="block">
            <span className="block text-xs text-slate-400 mb-1">Commander Name</span>
            <input
              type="text"
              maxLength={32}
              placeholder="Commander"
              value={build.meta.playerName ?? ''}
              onChange={(e) => updateMeta({ playerName: e.target.value })}
              className="w-full px-3 py-2 rounded-md bg-slate-950/90 border border-slate-700/80 focus:border-amber-400 text-sm outline-none"
            />
          </label>
          <label className="block">
            <span className="block text-xs text-slate-400 mb-1">UID (Card Watermark)</span>
            <input
              type="text"
              maxLength={20}
              placeholder="Optional"
              value={build.meta.uid ?? ''}
              onChange={(e) => updateMeta({ uid: e.target.value })}
              className="w-full px-3 py-2 rounded-md bg-slate-950/90 border border-slate-700/80 focus:border-amber-400 text-sm font-mono outline-none"
            />
          </label>
          <label className="block">
            <span className="block text-xs text-slate-400 mb-1">Server</span>
            <select
              value={build.meta.server ?? 'Darkwinter'}
              onChange={(e) => updateMeta({ server: e.target.value as ServerRegion })}
              className="w-full px-3 py-2 rounded-md bg-slate-950/90 border border-slate-700/80 focus:border-amber-400 text-sm outline-none"
            >
              {SERVERS.map((srv) => (
                <option key={srv} value={srv}>
                  {srv}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>
    </div>
  );
}
