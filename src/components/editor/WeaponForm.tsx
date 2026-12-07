'use client';

import React from 'react';
import { AlertTriangle, Crosshair, Plus, Trash2 } from 'lucide-react';
import {
  ATTACHMENT_SLOTS,
  ATTACHMENT_SLOT_LABELS,
  AttachmentSetEntry,
  DollCatalogEntry,
  PERCENT_STAT_KEYS,
  STAT_LABELS,
  SUBSTAT_KEYS,
  StatKey,
  WeaponCatalogEntry,
} from '@/lib/schema';
import { useBuildStore } from '@/store/useBuildStore';

interface WeaponFormProps {
  activeDoll: DollCatalogEntry | undefined;
  weapons: WeaponCatalogEntry[];
  attachmentSets: AttachmentSetEntry[];
}

export function WeaponForm({ activeDoll, weapons, attachmentSets }: WeaponFormProps) {
  const build = useBuildStore((s) => s.build);
  const fieldConfidence = useBuildStore((s) => s.fieldConfidence);
  const updateWeapon = useBuildStore((s) => s.updateWeapon);
  const setAttachmentSet = useBuildStore((s) => s.setAttachmentSet);
  const updateAttachmentSubstat = useBuildStore((s) => s.updateAttachmentSubstat);
  const addAttachmentSubstat = useBuildStore((s) => s.addAttachmentSubstat);
  const removeAttachmentSubstat = useBuildStore((s) => s.removeAttachmentSubstat);

  const compatibleWeapons = activeDoll
    ? weapons.filter((w) => w.weaponType === activeDoll.weaponType)
    : weapons;
  const otherWeapons = activeDoll
    ? weapons.filter((w) => w.weaponType !== activeDoll.weaponType)
    : [];

  const selectedWeapon = weapons.find((w) => w.id === build.weapon.weaponId);

  return (
    <div className="space-y-6">
      {/* Weapon Selection & Calibration */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-mono uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
            <Crosshair className="w-3.5 h-3.5 text-amber-400" />
            Equipped Weapon
          </h3>
          {activeDoll && (
            <span className="text-[11px] font-mono text-slate-400">
              Class: {activeDoll.weaponType}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="sm:col-span-2 block">
            <span className="block text-xs text-slate-300 mb-1">Weapon</span>
            <select
              value={build.weapon.weaponId}
              onChange={(e) => updateWeapon({ weaponId: e.target.value })}
              className={`w-full px-3 py-2 rounded-md bg-slate-950/90 border text-sm outline-none ${
                (fieldConfidence['weapon.weaponId'] ?? 100) < 80
                  ? 'border-amber-400 ring-1 ring-amber-400/50'
                  : 'border-slate-700/80 focus:border-amber-400'
              }`}
            >
              {compatibleWeapons.length > 0 && (
                <optgroup label={`${activeDoll?.weaponType ?? ''} Compatible`}>
                  {compatibleWeapons.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({w.rarity}★ {w.weaponType})
                    </option>
                  ))}
                </optgroup>
              )}
              {otherWeapons.length > 0 && (
                <optgroup label="Other Weapon Types">
                  {otherWeapons.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({w.rarity}★ {w.weaponType})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>

          <label className="block">
            <span className="block text-xs text-slate-300 mb-1">Level (1–60)</span>
            <input
              type="number"
              min={1}
              max={60}
              value={build.weapon.level}
              onChange={(e) => {
                const v = Math.min(60, Math.max(1, Number(e.target.value) || 1));
                updateWeapon({ level: v });
              }}
              className="w-full px-3 py-2 rounded-md bg-slate-950/90 border border-slate-700/80 focus:border-amber-400 text-sm font-mono tabular-nums outline-none"
            />
          </label>
        </div>

        {selectedWeapon && (
          <p className="text-xs text-slate-400 bg-slate-900/70 border border-slate-800 rounded-md px-3 py-2">
            <span className="text-amber-400 font-mono mr-1.5">TRAIT</span>
            {selectedWeapon.passive}
          </p>
        )}

        {/* Calibration R1-R6 */}
        <div>
          <span className="block text-xs text-slate-300 mb-1.5">Calibration (R1–R6)</span>
          <div className="grid grid-cols-6 gap-1.5">
            {[1, 2, 3, 4, 5, 6].map((r) => {
              const active = build.weapon.calibration === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => updateWeapon({ calibration: r })}
                  className={`py-1.5 rounded-md font-mono text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-950/80 text-slate-300 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  R{r}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4 Attachment Slots */}
      <section className="space-y-3 pt-2 border-t border-slate-800/80">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-mono uppercase tracking-widest text-slate-400">
            Attachments (4 Slots)
          </h3>
          <span className="text-[11px] text-slate-500">Up to 4 substats per slot</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {ATTACHMENT_SLOTS.map((slot) => {
            const attachment = build.weapon.attachments.find((a) => a.slot === slot) ?? {
              slot,
              setBonusId: attachmentSets[0]?.id ?? 'phase-strike',
              substats: [],
            };

            return (
              <div
                key={slot}
                className="p-3.5 rounded-lg border border-slate-800 bg-slate-900/60 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono uppercase tracking-wider text-amber-400 font-semibold">
                    {ATTACHMENT_SLOT_LABELS[slot]}
                  </span>
                  <select
                    value={attachment.setBonusId}
                    onChange={(e) => setAttachmentSet(slot, e.target.value)}
                    className="px-2 py-1 rounded bg-slate-950 border border-slate-700/80 text-xs text-slate-200 outline-none focus:border-amber-400"
                  >
                    {attachmentSets.map((setItem) => (
                      <option key={setItem.id} value={setItem.id}>
                        {setItem.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  {attachment.substats.map((sub, idx) => {
                    const isLowConf =
                      typeof sub.confidence === 'number' && sub.confidence < 80;
                    const isPct = PERCENT_STAT_KEYS.has(sub.key);

                    return (
                      <div
                        key={`${slot}-${idx}`}
                        className={`flex items-center gap-1.5 p-1.5 rounded-md border ${
                          isLowConf
                            ? 'border-amber-400/90 bg-amber-950/20'
                            : 'border-slate-800/80 bg-slate-950/60'
                        }`}
                        title={
                          isLowConf
                            ? `Low OCR confidence (${Math.round(sub.confidence!)}%) — verify this substat`
                            : undefined
                        }
                      >
                        {isLowConf && (
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        )}
                        <select
                          value={sub.key}
                          onChange={(e) =>
                            updateAttachmentSubstat(slot, idx, {
                              key: e.target.value as StatKey,
                            })
                          }
                          className="flex-1 min-w-0 bg-transparent text-xs text-slate-200 outline-none"
                        >
                          {SUBSTAT_KEYS.map((sk) => (
                            <option key={sk} value={sk} className="bg-slate-900">
                              {STAT_LABELS[sk]}
                            </option>
                          ))}
                        </select>
                        <div className="relative w-20 shrink-0">
                          <input
                            type="number"
                            step={isPct ? '0.1' : '1'}
                            value={sub.value}
                            onChange={(e) => {
                              const num = Number(e.target.value);
                              updateAttachmentSubstat(slot, idx, {
                                value: Number.isFinite(num) ? num : 0,
                              });
                            }}
                            className={`w-full px-2 py-1 rounded bg-slate-900 border border-slate-700/80 focus:border-amber-400 text-xs font-mono tabular-nums outline-none ${
                              isPct ? 'pr-5' : ''
                            }`}
                          />
                          {isPct && (
                            <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-slate-500">
                              %
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeAttachmentSubstat(slot, idx)}
                          className="p-1 text-slate-500 hover:text-rose-400 transition-colors"
                          aria-label={`Remove substat ${idx + 1}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}

                  {attachment.substats.length < 4 && (
                    <button
                      type="button"
                      onClick={() => addAttachmentSubstat(slot)}
                      className="w-full py-1.5 rounded-md border border-dashed border-slate-700 hover:border-amber-500/70 text-xs text-slate-400 hover:text-amber-300 flex items-center justify-center gap-1 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Substat
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
