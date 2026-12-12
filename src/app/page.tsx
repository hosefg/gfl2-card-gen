'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Cpu, Crosshair, RotateCcw, Shield, Sparkles, X } from 'lucide-react';
import { CardCanvas } from '@/components/card/CardCanvas';
import { BuildRecommendationPanel } from '@/components/editor/BuildRecommendationPanel';
import { DollForm } from '@/components/editor/DollForm';
import { HelixForm } from '@/components/editor/HelixForm';
import { WeaponForm } from '@/components/editor/WeaponForm';
import { Dropzone } from '@/components/ocr/Dropzone';
import {
  DollCatalogEntry,
  KeysCatalog,
  RecommendationsCatalog,
  WeaponsCatalog,
} from '@/lib/schema';
import { decodeBuildFromParam } from '@/lib/share';
import {
  loadDraftFromStorage,
  saveDraftToStorage,
  useBuildStore,
} from '@/store/useBuildStore';

type EditorTab = 'doll' | 'weapon' | 'helix';

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<EditorTab>('doll');
  const [dolls, setDolls] = useState<DollCatalogEntry[]>([]);
  const [weaponsCatalog, setWeaponsCatalog] = useState<WeaponsCatalog>({
    weapons: [],
    attachmentSets: [],
  });
  const [keysCatalog, setKeysCatalog] = useState<KeysCatalog>({
    fixedKeys: [],
    commonKeys: [],
  });
  const [recommendationsCatalog, setRecommendationsCatalog] =
    useState<RecommendationsCatalog | null>(null);
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [banner, setBanner] = useState<{ kind: 'info' | 'warn'; text: string } | null>(null);

  const build = useBuildStore((s) => s.build);
  const loadBuild = useBuildStore((s) => s.loadBuild);
  const resetBuild = useBuildStore((s) => s.resetBuild);

  // Load static local JSON catalogs from public/data/
  useEffect(() => {
    let active = true;
    async function loadCatalogs() {
      try {
        const [dollsRes, weaponsRes, keysRes, recsRes] = await Promise.all([
          fetch('/data/dolls.json'),
          fetch('/data/weapons.json'),
          fetch('/data/keys.json'),
          fetch('/data/recommendations.json'),
        ]);
        const [dollsData, weaponsData, keysData, recsData] = (await Promise.all([
          dollsRes.json(),
          weaponsRes.json(),
          keysRes.json(),
          recsRes.ok ? recsRes.json() : Promise.resolve(null),
        ])) as [
          DollCatalogEntry[],
          WeaponsCatalog,
          KeysCatalog,
          RecommendationsCatalog | null,
        ];

        if (!active) return;
        setDolls(dollsData);
        setWeaponsCatalog(weaponsData);
        setKeysCatalog(keysData);
        setRecommendationsCatalog(recsData);
        setCatalogLoaded(true);
      } catch {
        if (!active) return;
        setBanner({
          kind: 'warn',
          text: 'Failed to load static GFL2 catalog data from /data/.',
        });
        setCatalogLoaded(true);
      }
    }
    loadCatalogs();
    return () => {
      active = false;
    };
  }, []);

  // Hydrate build on mount: ?b= shared URL takes priority over localStorage draft
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const encoded = params.get('b');

    if (encoded) {
      const decoded = decodeBuildFromParam(encoded);
      if (decoded.ok) {
        loadBuild(decoded.data, { fromUrl: true });
        setBanner({
          kind: 'info',
          text: 'Loaded shared build from URL. Any edits update the card immediately.',
        });
      } else {
        setBanner({
          kind: 'warn',
          text: `Could not decode shared build link: ${decoded.error}`,
        });
      }
      setStorageReady(true);
      return;
    }

    const savedDraft = loadDraftFromStorage();
    if (savedDraft) {
      loadBuild(savedDraft, { fromUrl: false });
    }
    setStorageReady(true);
  }, [loadBuild]);

  // Autosave active draft to localStorage after initial hydration
  useEffect(() => {
    if (!storageReady) return;
    saveDraftToStorage(build);
  }, [build, storageReady]);

  // Auto-cancel inline reset confirmation after 3.5s
  useEffect(() => {
    if (!confirmReset) return;
    const timer = window.setTimeout(() => setConfirmReset(false), 3500);
    return () => window.clearTimeout(timer);
  }, [confirmReset]);

  const handleResetClick = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    resetBuild();
    setConfirmReset(false);
    setBanner({ kind: 'info', text: 'Build reset to defaults and local draft cleared.' });
    // Remove ?b= query param if present so reload stays reset
    const url = new URL(window.location.href);
    if (url.searchParams.has('b')) {
      url.searchParams.delete('b');
      window.history.replaceState({}, '', url.toString());
    }
  };

  const activeDoll = useMemo(
    () => dolls.find((d) => d.id === build.dollId) ?? dolls[0],
    [dolls, build.dollId],
  );

  const tabs: Array<{ id: EditorTab; label: string; icon: React.ReactNode }> = [
    { id: 'doll', label: 'T-Doll & Stats', icon: <Shield className="w-4 h-4" /> },
    { id: 'weapon', label: 'Weapon & Attachments', icon: <Crosshair className="w-4 h-4" /> },
    { id: 'helix', label: 'Neural Helix', icon: <Cpu className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#070b12]/90 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-md bg-amber-500/15 border border-amber-500/40 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-amber-400" />
            </div>
            <div className="truncate">
              <h1 className="text-sm sm:text-base font-bold tracking-tight text-slate-100 truncate">
                GFL2: EXILIUM <span className="text-amber-400 font-mono">CARD GEN</span>
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono bg-slate-900 border border-slate-800 text-slate-400">
              100% Client-Side
            </span>
            <button
              type="button"
              onClick={handleResetClick}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                confirmReset
                  ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-400'
                  : 'text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border-slate-800'
              }`}
              title="Reset active build to defaults"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {confirmReset ? 'Confirm Reset?' : 'Reset Build'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        {banner && (
          <div
            className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border text-xs ${
              banner.kind === 'warn'
                ? 'bg-amber-950/40 border-amber-500/50 text-amber-200'
                : 'bg-sky-950/40 border-sky-500/40 text-sky-200'
            }`}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="p-0.5 hover:opacity-80"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Column: OCR Dropzone + Manual Editor */}
          <div className="xl:col-span-5 space-y-4">
            <Dropzone
              dolls={dolls}
              weapons={weaponsCatalog.weapons}
              attachmentSets={weaponsCatalog.attachmentSets}
            />

            <div className="rounded-xl border border-slate-800 bg-[#0f1623]/95 overflow-hidden shadow-xl">
              {/* Editor Tabs */}
              <div className="grid grid-cols-3 border-b border-slate-800 bg-slate-950/60">
                {tabs.map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex items-center justify-center gap-2 py-3 px-2 text-xs font-medium border-b-2 transition-colors ${
                        active
                          ? 'border-amber-400 text-amber-300 bg-slate-900/80'
                          : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/40'
                      }`}
                    >
                      {tab.icon}
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Editor Form Body */}
              <div className="p-4 sm:p-5">
                {!catalogLoaded ? (
                  <div className="py-12 text-center text-xs font-mono text-slate-400">
                    Loading GFL2 static catalog...
                  </div>
                ) : (
                  <>
                    {activeTab === 'doll' && <DollForm dolls={dolls} />}
                    {activeTab === 'weapon' && (
                      <WeaponForm
                        activeDoll={activeDoll}
                        weapons={weaponsCatalog.weapons}
                        attachmentSets={weaponsCatalog.attachmentSets}
                      />
                    )}
                    {activeTab === 'helix' && (
                      <HelixForm
                        activeDoll={activeDoll}
                        fixedKeys={keysCatalog.fixedKeys}
                        commonKeys={keysCatalog.commonKeys}
                      />
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Live Card Canvas + Recommended Build Guide */}
          <div className="xl:col-span-7 space-y-5">
            <div className="rounded-xl border border-slate-800 bg-[#0f1623]/95 p-4 sm:p-5 shadow-xl">
              <CardCanvas
                dolls={dolls}
                weapons={weaponsCatalog.weapons}
                attachmentSets={weaponsCatalog.attachmentSets}
                fixedKeys={keysCatalog.fixedKeys}
                commonKeys={keysCatalog.commonKeys}
              />
            </div>

            {catalogLoaded && (
              <BuildRecommendationPanel
                activeDoll={activeDoll}
                recommendation={
                  activeDoll
                    ? recommendationsCatalog?.recommendations[activeDoll.id]
                    : undefined
                }
                source={recommendationsCatalog?.source ?? null}
                weapons={weaponsCatalog.weapons}
                attachmentSets={weaponsCatalog.attachmentSets}
                fixedKeys={keysCatalog.fixedKeys}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
