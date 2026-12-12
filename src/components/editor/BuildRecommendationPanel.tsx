'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Crosshair,
  ExternalLink,
  Layers,
  Sparkles,
  TrendingUp,
  Wand2,
} from 'lucide-react';
import {
  evaluateBuildAgainstRecommendation,
  resolveRecommendedFixedKeyIds,
} from '@/lib/recommendations';
import {
  AttachmentSetEntry,
  DollCatalogEntry,
  DollRecommendation,
  FixedKeyEntry,
  RecommendationsCatalog,
  STAT_LABELS,
  WeaponCatalogEntry,
} from '@/lib/schema';
import { useBuildStore } from '@/store/useBuildStore';

interface BuildRecommendationPanelProps {
  activeDoll: DollCatalogEntry | undefined;
  recommendation: DollRecommendation | undefined;
  source: RecommendationsCatalog['source'] | null;
  weapons: WeaponCatalogEntry[];
  attachmentSets: AttachmentSetEntry[];
  fixedKeys: FixedKeyEntry[];
}

export function BuildRecommendationPanel({
  activeDoll,
  recommendation,
  source,
  weapons,
  attachmentSets,
  fixedKeys,
}: BuildRecommendationPanelProps) {
  const build = useBuildStore((s) => s.build);
  const applyRecommendation = useBuildStore((s) => s.applyRecommendation);

  const [expanded, setExpanded] = useState(true);
  const [appliedFlash, setAppliedFlash] = useState<string | null>(null);

  const weaponNameMap = useMemo(
    () => new Map(weapons.map((w) => [w.id, w.name])),
    [weapons],
  );
  const setNameMap = useMemo(
    () => new Map(attachmentSets.map((s) => [s.id, s.name])),
    [attachmentSets],
  );

  const analysis = useMemo(() => {
    if (!recommendation) return null;
    return evaluateBuildAgainstRecommendation(build, recommendation, fixedKeys);
  }, [build, recommendation, fixedKeys]);

  const emptyAttachmentCount = useMemo(
    () => build.weapon.attachments.filter((att) => att.substats.length === 0).length,
    [build.weapon.attachments],
  );

  if (!activeDoll || !recommendation || !analysis) {
    return null;
  }

  const triggerFlash = (label: string) => {
    setAppliedFlash(label);
    window.setTimeout(() => {
      setAppliedFlash((prev) => (prev === label ? null : prev));
    }, 1800);
  };

  const recommendedFixedKeyIds = resolveRecommendedFixedKeyIds(
    activeDoll.id,
    recommendation,
    fixedKeys,
  );

  const primarySetName = recommendation.attachments.primaryId
    ? setNameMap.get(recommendation.attachments.primaryId) ?? recommendation.attachments.primaryId
    : recommendation.attachments.raw;

  const fallbackSetName = recommendation.attachments.fallbackId
    ? setNameMap.get(recommendation.attachments.fallbackId) ?? recommendation.attachments.fallbackId
    : null;

  const currentWeaponName = weaponNameMap.get(build.weapon.weaponId) ?? build.weapon.weaponId;
  const currentSetName = analysis.activeSetId
    ? setNameMap.get(analysis.activeSetId) ?? analysis.activeSetId
    : null;

  const handleApplyAll = () => {
    applyRecommendation({
      ...(recommendation.signatureWeaponId
        ? { weaponId: recommendation.signatureWeaponId }
        : {}),
      ...(recommendation.attachments.primaryId
        ? { setBonusId: recommendation.attachments.primaryId }
        : {}),
      ...(recommendedFixedKeyIds.length > 0 ? { fixedKeyIds: recommendedFixedKeyIds } : {}),
    });
    triggerFlash('all');
  };

  const allCoreMatched = analysis.checksMet === analysis.checksTotal;

  return (
    <section
      aria-label="Recommended Build Guide"
      className="rounded-xl border border-slate-800 bg-[#0f1623]/95 shadow-xl overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-800/90 bg-slate-950/60 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-2.5 text-left min-w-0 group"
          aria-expanded={expanded}
        >
          <div className="w-7 h-7 rounded-md bg-amber-500/15 border border-amber-500/40 flex items-center justify-center shrink-0">
            <BookOpen className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xs sm:text-sm font-bold tracking-tight text-slate-100 group-hover:text-amber-300 transition-colors">
                Recommended Build — {activeDoll.name}
              </h2>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                  allCoreMatched
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : analysis.checksMet > 0
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                {allCoreMatched ? (
                  <CheckCircle2 className="w-3 h-3" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                {analysis.checksMet}/{analysis.checksTotal} Core Match
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              Live comparison vs C.o.C community meta • Safe 1-click apply keeps stats &amp; substats
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleApplyAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors shadow-sm"
            title="Equip recommended Signature Weapon, 3pc Attachment Set, and Fixed Keys without overwriting base stats or substats"
          >
            {appliedFlash === 'all' ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Applied!
              </>
            ) : (
              <>
                <Wand2 className="w-3.5 h-3.5" />
                Apply Recommended
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="p-1.5 rounded-md border border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-100 hover:border-slate-700 transition-colors"
            aria-label={expanded ? 'Collapse recommended build' : 'Expand recommended build'}
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="p-4 sm:p-5 space-y-4">
          {/* Row 1: Weapon + Attachment Set */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Signature Weapon */}
            <div className="rounded-lg border border-slate-800/90 bg-slate-950/60 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Crosshair className="w-3.5 h-3.5 text-amber-400" />
                  Recommended Weapon
                </span>
                {recommendation.signatureWeaponId && analysis.weaponStatus !== 'match' && (
                  <button
                    type="button"
                    onClick={() => {
                      applyRecommendation({ weaponId: recommendation.signatureWeaponId! });
                      triggerFlash('weapon');
                    }}
                    className="px-2 py-0.5 rounded text-[10px] font-mono bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 transition-colors"
                  >
                    {appliedFlash === 'weapon' ? 'Applied' : 'Equip'}
                  </button>
                )}
              </div>

              <div className="text-sm font-semibold text-slate-100">
                {recommendation.signatureWeaponName ?? 'Flexible (No 5★ Signature)'}
              </div>

              <div className="flex items-center gap-1.5 text-[11px]">
                {analysis.weaponStatus === 'match' && (
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Equipped on your card
                  </span>
                )}
                {analysis.weaponStatus === 'different' && (
                  <span className="inline-flex items-center gap-1 text-amber-300">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    Current: {currentWeaponName}
                  </span>
                )}
                {analysis.weaponStatus === 'flexible' && (
                  <span className="text-slate-400">
                    Standard 4★ unit — use best available {activeDoll.weaponType} ({currentWeaponName})
                  </span>
                )}
              </div>
            </div>

            {/* Attachment Set */}
            <div className="rounded-lg border border-slate-800/90 bg-slate-950/60 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-sky-400" />
                  Attachment Set (3pc)
                </span>
                <div className="flex items-center gap-1">
                  {recommendation.attachments.primaryId && analysis.setStatus !== 'bis' && (
                    <button
                      type="button"
                      onClick={() => {
                        applyRecommendation({ setBonusId: recommendation.attachments.primaryId! });
                        triggerFlash('set');
                      }}
                      className="px-2 py-0.5 rounded text-[10px] font-mono bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 transition-colors"
                    >
                      {appliedFlash === 'set' ? 'Applied' : 'Apply 3pc'}
                    </button>
                  )}
                  {recommendation.attachments.fallbackId &&
                    analysis.setStatus !== 'fallback' &&
                    analysis.setStatus !== 'bis' && (
                      <button
                        type="button"
                        onClick={() => {
                          applyRecommendation({
                            setBonusId: recommendation.attachments.fallbackId!,
                          });
                          triggerFlash('setAlt');
                        }}
                        className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 transition-colors"
                      >
                        {appliedFlash === 'setAlt' ? 'Applied' : 'Alt'}
                      </button>
                    )}
                </div>
              </div>

              <div className="flex items-center flex-wrap gap-1.5">
                <span className="text-sm font-semibold text-slate-100">{primarySetName}</span>
                {fallbackSetName && (
                  <span className="text-[11px] font-mono text-slate-400">
                    &gt; {fallbackSetName}
                  </span>
                )}
              </div>

              {recommendation.attachments.note && (
                <p className="text-[11px] text-slate-400 leading-snug">
                  {recommendation.attachments.note}
                </p>
              )}

              <div className="flex items-center gap-1.5 text-[11px]">
                {analysis.setStatus === 'bis' && (
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    BiS 3pc active ({primarySetName})
                  </span>
                )}
                {analysis.setStatus === 'fallback' && (
                  <span className="inline-flex items-center gap-1 text-sky-300">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Viable fallback active ({fallbackSetName})
                  </span>
                )}
                {analysis.setStatus === 'mismatch' && (
                  <span className="inline-flex items-center gap-1 text-amber-300">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    Current 3pc: {currentSetName}
                  </span>
                )}
                {analysis.setStatus === 'incomplete' && (
                  <span className="inline-flex items-center gap-1 text-amber-300">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    No 3pc set active ({analysis.activeSetCount}/3 matching)
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Row 2: Substat Priority & Roll Audit */}
          <div className="rounded-lg border border-slate-800/90 bg-slate-950/60 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                Substat Priority
              </span>
              <div className="flex items-center gap-2">
                {analysis.substats.totalCount > 0 && (
                  <span
                    className={`text-[11px] font-mono px-2 py-0.5 rounded border ${
                      analysis.substats.ratio >= 0.75
                        ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                        : 'bg-amber-500/10 border-amber-500/35 text-amber-300'
                    }`}
                  >
                    {analysis.substats.onPriorityCount}/{analysis.substats.totalCount} rolls on
                    priority
                  </span>
                )}
                {emptyAttachmentCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      applyRecommendation({
                        fillEmptySubstats: recommendation.statPriority.orderedKeys,
                      });
                      triggerFlash('substats');
                    }}
                    className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition-colors"
                    title="Populate only empty attachment slots with target substat keys (value 0)"
                  >
                    {appliedFlash === 'substats'
                      ? 'Filled!'
                      : `Fill ${emptyAttachmentCount} Empty Slot${emptyAttachmentCount > 1 ? 's' : ''}`}
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {recommendation.statPriority.orderedKeys.map((statKey, idx) => (
                <React.Fragment key={statKey}>
                  {idx > 0 && <ArrowRight className="w-3 h-3 text-slate-600 shrink-0" />}
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-mono border ${
                      idx === 0
                        ? 'bg-amber-500/15 border-amber-500/45 text-amber-200 font-semibold'
                        : idx <= 3
                          ? 'bg-slate-900 border-slate-700 text-slate-200'
                          : 'bg-slate-900/60 border-slate-800 text-slate-400'
                    }`}
                  >
                    <span className="text-[10px] text-slate-500">#{idx + 1}</span>
                    {STAT_LABELS[statKey]}
                  </span>
                </React.Fragment>
              ))}
            </div>

            {recommendation.statPriority.note && (
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Note: {recommendation.statPriority.note}
              </p>
            )}
          </div>

          {/* Row 3: Neural Helix Fixed Keys + Common Keys */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Fixed Keys */}
            <div className="rounded-lg border border-slate-800/90 bg-slate-950/60 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-amber-400" />
                  Fixed Keys ({analysis.fixedKeys.matchedCount}/{analysis.fixedKeys.totalRecommended}
                  )
                </span>
                {analysis.fixedKeys.status !== 'match' && recommendedFixedKeyIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      applyRecommendation({ fixedKeyIds: recommendedFixedKeyIds });
                      triggerFlash('keys');
                    }}
                    className="px-2 py-0.5 rounded text-[10px] font-mono bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 transition-colors"
                  >
                    {appliedFlash === 'keys' ? 'Applied' : 'Apply Keys'}
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {analysis.fixedKeys.items.map((item) => (
                  <span
                    key={item.keyId}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-xs border ${
                      item.equipped
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                        : 'bg-slate-900 border-slate-700 text-slate-300'
                    }`}
                  >
                    <span className="font-mono text-[10px] px-1 py-0.2 rounded bg-slate-950 text-amber-300">
                      #{item.keyNumber} · {item.node}
                    </span>
                    <span className="truncate max-w-[140px]">{item.label}</span>
                    {item.equipped && <Check className="w-3 h-3 text-emerald-400 shrink-0" />}
                  </span>
                ))}
              </div>

              <p className="text-[11px] text-slate-400 leading-snug">
                Sheet pick: <span className="font-mono text-slate-300">{recommendation.fixedKeys.raw}</span>
              </p>
            </div>

            {/* Common Keys */}
            <div className="rounded-lg border border-slate-800/90 bg-slate-950/60 p-3 space-y-2.5">
              <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 block">
                Recommended Common Keys (By Doll)
              </span>

              <div className="space-y-1.5">
                {recommendation.commonKeys.groups.map((group) => (
                  <div key={group.label} className="flex flex-wrap items-center gap-1.5">
                    {recommendation.commonKeys.groups.length > 1 && (
                      <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-800 text-sky-300">
                        {group.label}
                      </span>
                    )}
                    {group.items.map((item) => (
                      <span
                        key={`${group.label}-${item}`}
                        className="px-2 py-0.5 rounded text-xs bg-sky-500/10 border border-sky-500/30 text-sky-200"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Row 4: Vertical Investment Path */}
          <div className="rounded-lg border border-slate-800/90 bg-slate-950/60 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                Vertical Investment Path
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                Your build: <span className="text-slate-200">V{build.fortification}</span> ·{' '}
                <span className="text-slate-200">R{build.weapon.calibration}</span>
              </span>
            </div>

            {analysis.investmentSteps.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {analysis.investmentSteps.map((step, idx) => (
                  <React.Fragment key={`${step.label}-${idx}`}>
                    {idx > 0 && <ArrowRight className="w-3 h-3 text-slate-600 shrink-0" />}
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono border ${
                        step.reached
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                          : 'bg-slate-900 border-slate-700 text-slate-300'
                      }`}
                    >
                      {step.reached && <Check className="w-3 h-3 text-emerald-400" />}
                      {step.label}
                    </span>
                  </React.Fragment>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-300">{recommendation.investmentPath.raw}</p>
            )}
          </div>

          {/* Footer: Role Tags + Source Attribution */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-800/80">
            <div className="flex flex-wrap items-center gap-1.5">
              {recommendation.roleTags.map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-slate-900 border border-slate-800 text-slate-300"
                >
                  {tag}
                </span>
              ))}
            </div>

            {source && (
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-400 hover:text-amber-300 transition-colors shrink-0"
              >
                Source: {source.name}
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
