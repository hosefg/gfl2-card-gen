'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, Share2 } from 'lucide-react';
import {
  ATTACHMENT_SLOTS,
  ATTACHMENT_SLOT_LABELS,
  AttachmentSetEntry,
  BASE_STAT_KEYS,
  CommonKeyEntry,
  DollCatalogEntry,
  FixedKeyEntry,
  STAT_LABELS,
  WeaponCatalogEntry,
  formatStatValue,
} from '@/lib/schema';
import { buildShareUrl } from '@/lib/share';
import { useBuildStore } from '@/store/useBuildStore';

interface CardCanvasProps {
  dolls: DollCatalogEntry[];
  weapons: WeaponCatalogEntry[];
  attachmentSets: AttachmentSetEntry[];
  fixedKeys: FixedKeyEntry[];
  commonKeys: CommonKeyEntry[];
}

const LOGICAL_WIDTH = 1200;
const LOGICAL_HEIGHT = 675;
const DPR = 2;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawChamferedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cut: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + cut, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - cut);
  ctx.lineTo(x + w - cut, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + cut);
  ctx.closePath();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  const scale = Math.max(dw / iw, dh / ih);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = (iw - sw) / 2;
  const sy = Math.max(0, (ih - sh) * 0.2); // Slight top bias for portraits

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

export function CardCanvas({
  dolls,
  weapons,
  attachmentSets,
  fixedKeys,
  commonKeys,
}: CardCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const build = useBuildStore((s) => s.build);
  const customPortraitUrl = useBuildStore((s) => s.customPortraitUrl);
  const customWeaponUrl = useBuildStore((s) => s.customWeaponUrl);
  const helixIcons = useBuildStore((s) => s.helixIcons);

  const activeDoll = useMemo(
    () => dolls.find((d) => d.id === build.dollId) ?? dolls[0],
    [dolls, build.dollId],
  );
  const activeWeapon = useMemo(
    () => weapons.find((w) => w.id === build.weapon.weaponId) ?? weapons[0],
    [weapons, build.weapon.weaponId],
  );

  const setMap = useMemo(
    () => new Map(attachmentSets.map((s) => [s.id, s.name])),
    [attachmentSets],
  );
  const fixedKeyMap = useMemo(
    () => new Map(fixedKeys.map((k) => [k.id, k])),
    [fixedKeys],
  );
  const commonKeyMap = useMemo(
    () => new Map(commonKeys.map((k) => [k.id, k])),
    [commonKeys],
  );

  useEffect(() => {
    let cancelled = false;

    async function render() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (typeof document !== 'undefined' && document.fonts?.ready) {
        try {
          await document.fonts.ready;
        } catch {
          // Proceed with fallback fonts
        }
      }

      const portraitSrc =
        customPortraitUrl || activeDoll?.portrait || '/assets/placeholders/doll-placeholder.svg';
      const weaponSrc =
        customWeaponUrl || activeWeapon?.icon || '/assets/placeholders/weapon-placeholder.svg';

      const [portraitImg, weaponImg, ...helixImgs] = await Promise.all([
        loadImage(portraitSrc),
        loadImage(weaponSrc),
        ...(helixIcons
          ? [
              ...helixIcons.fixed.map(loadImage),
              loadImage(helixIcons.expansion),
              ...helixIcons.common.map(loadImage),
            ]
          : []),
      ]);

      if (cancelled) return;

      canvas.width = LOGICAL_WIDTH * DPR;
      canvas.height = LOGICAL_HEIGHT * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      const accent = activeDoll?.accentColor ?? '#38BDF8';
      const sansFont = '"Space Grotesk", "Segoe UI", system-ui, sans-serif';
      const monoFont = '"JetBrains Mono", Consolas, monospace';

      // 1. Background
      const bgGrad = ctx.createLinearGradient(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      bgGrad.addColorStop(0, '#0C1322');
      bgGrad.addColorStop(0.55, '#090E1A');
      bgGrad.addColorStop(1, '#060911');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      // Accent radial glow
      const glow = ctx.createRadialGradient(210, 260, 20, 210, 260, 440);
      glow.addColorStop(0, `${accent}30`);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      // Subtle tactical grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.045)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= LOGICAL_WIDTH; gx += 36) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, LOGICAL_HEIGHT);
        ctx.stroke();
      }
      for (let gy = 0; gy <= LOGICAL_HEIGHT; gy += 36) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(LOGICAL_WIDTH, gy);
        ctx.stroke();
      }

      // Outer tactical border
      drawChamferedRect(ctx, 12, 12, LOGICAL_WIDTH - 24, LOGICAL_HEIGHT - 24, 16);
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Top corner amber accent bar
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(28, 11, 78, 3);
      ctx.fillStyle = accent;
      ctx.fillRect(112, 11, 28, 3);

      // 2. Left Column: Portrait Panel (x=28, y=28, w=364, h=619)
      const px = 28;
      const py = 28;
      const pw = 364;
      const ph = 619;

      ctx.save();
      drawChamferedRect(ctx, px, py, pw, ph, 14);
      ctx.fillStyle = '#0E1525';
      ctx.fill();
      ctx.clip();

      if (portraitImg) {
        drawCoverImage(ctx, portraitImg, px, py, pw, ph);
      }

      // Top subtle dark vignette for badges
      const topScrim = ctx.createLinearGradient(px, py, px, py + 95);
      topScrim.addColorStop(0, 'rgba(6, 10, 18, 0.78)');
      topScrim.addColorStop(1, 'rgba(6, 10, 18, 0)');
      ctx.fillStyle = topScrim;
      ctx.fillRect(px, py, pw, 95);

      // Bottom dark scrim for Doll metadata
      const bottomScrim = ctx.createLinearGradient(px, py + 365, px, py + ph);
      bottomScrim.addColorStop(0, 'rgba(6, 10, 18, 0)');
      bottomScrim.addColorStop(0.32, 'rgba(7, 11, 20, 0.84)');
      bottomScrim.addColorStop(1, 'rgba(7, 11, 20, 0.98)');
      ctx.fillStyle = bottomScrim;
      ctx.fillRect(px, py + 365, pw, ph - 365);

      // Rarity stars + Element badge
      const stars = '★'.repeat(activeDoll?.rarity ?? 5);
      ctx.font = `700 15px ${sansFont}`;
      ctx.fillStyle = '#F59E0B';
      ctx.fillText(stars, px + 18, py + 32);

      // Element & Class Pill
      const elemText = `${(activeDoll?.element ?? 'FREEZE').toUpperCase()} · ${(activeDoll?.role ?? 'SUPPORT').toUpperCase()}`;
      ctx.font = `700 11px ${monoFont}`;
      const elemW = ctx.measureText(elemText).width + 18;
      drawRoundedRect(ctx, px + pw - elemW - 16, py + 16, elemW, 24, 5);
      ctx.fillStyle = 'rgba(10, 16, 28, 0.85)';
      ctx.fill();
      ctx.strokeStyle = `${accent}AA`;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.fillText(elemText, px + pw - elemW - 7, py + 32);

      // Doll Name
      ctx.font = `700 36px ${sansFont}`;
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(
        fitText(ctx, (activeDoll?.name ?? build.dollId).toUpperCase(), pw - 36),
        px + 18,
        py + ph - 134,
      );

      // Level, Fortification, Affinity Row
      let badgeX = px + 18;
      const badgeY = py + ph - 118;

      const drawBadge = (label: string, bg: string, fg: string, border?: string) => {
        ctx.font = `700 12px ${monoFont}`;
        const bw = ctx.measureText(label).width + 18;
        drawRoundedRect(ctx, badgeX, badgeY, bw, 26, 5);
        ctx.fillStyle = bg;
        ctx.fill();
        if (border) {
          ctx.strokeStyle = border;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.fillStyle = fg;
        ctx.fillText(label, badgeX + 9, badgeY + 17);
        badgeX += bw + 8;
      };

      drawBadge(`LV.${build.level}`, 'rgba(15, 23, 42, 0.92)', '#F8FAFC', '#334155');
      drawBadge(`V${build.fortification}`, '#F59E0B', '#090D16');
      drawBadge(`AFFINITY ${build.affinity}`, 'rgba(15, 23, 42, 0.92)', '#FDA4AF', '#475569');
      drawBadge(
        activeDoll?.weaponType ?? 'SMG',
        'rgba(15, 23, 42, 0.92)',
        accent,
        `${accent}66`,
      );

      // Fortification pips (V1-V6)
      const pipY = py + ph - 78;
      const pipGap = 6;
      const pipW = (pw - 36 - pipGap * 5) / 6;
      for (let i = 1; i <= 6; i++) {
        const filled = i <= build.fortification;
        drawRoundedRect(ctx, px + 18 + (i - 1) * (pipW + pipGap), pipY, pipW, 8, 2);
        ctx.fillStyle = filled ? '#F59E0B' : 'rgba(51, 65, 85, 0.7)';
        ctx.fill();
      }

      // Combat Effectiveness Bar
      drawRoundedRect(ctx, px + 18, py + ph - 58, pw - 36, 40, 6);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.65)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.font = `600 11px ${monoFont}`;
      ctx.fillStyle = '#94A3B8';
      ctx.fillText('COMBAT EFFECTIVENESS', px + 30, py + ph - 34);

      const ceText = build.combatEffectiveness.toLocaleString('en-US');
      ctx.font = `700 20px ${monoFont}`;
      ctx.fillStyle = '#F59E0B';
      const ceW = ctx.measureText(ceText).width;
      ctx.fillText(ceText, px + pw - 30 - ceW, py + ph - 31);

      ctx.restore();

      // Portrait border stroke
      drawChamferedRect(ctx, px, py, pw, ph, 14);
      ctx.strokeStyle = `${accent}77`;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 3. Right Header Bar (x=412..1172, y=28..58)
      const rx = 412;
      const rw = 760;

      ctx.font = `700 13px ${monoFont}`;
      ctx.fillStyle = '#F59E0B';
      ctx.fillText('EXILIUM //', rx, 46);
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText('T-DOLL BUILD DOSSIER', rx + 88, 46);

      const metaParts: string[] = [];
      if (build.meta.playerName?.trim()) metaParts.push(build.meta.playerName.trim());
      if (build.meta.uid?.trim()) metaParts.push(`UID ${build.meta.uid.trim()}`);
      if (build.meta.server) metaParts.push(build.meta.server.toUpperCase());

      if (metaParts.length > 0) {
        const metaStr = metaParts.join('  |  ');
        ctx.font = `600 12px ${monoFont}`;
        ctx.fillStyle = '#94A3B8';
        const mw = ctx.measureText(metaStr).width;
        ctx.fillText(metaStr, rx + rw - mw, 46);
      }

      ctx.strokeStyle = 'rgba(51, 65, 85, 0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rx, 58);
      ctx.lineTo(rx + rw, 58);
      ctx.stroke();

      // 4. Primary Stats Grid (3 cols x 2 rows) y=72..196
      const statGapX = 14;
      const statGapY = 12;
      const statW = (rw - statGapX * 2) / 3;
      const statH = 56;
      const statStartY = 72;

      BASE_STAT_KEYS.forEach((statKey, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        const sx = rx + col * (statW + statGapX);
        const sy = statStartY + row * (statH + statGapY);

        drawRoundedRect(ctx, sx, sy, statW, statH, 7);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(51, 65, 85, 0.65)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Left colored accent bar
        drawRoundedRect(ctx, sx, sy + 10, 3, statH - 20, 1.5);
        ctx.fillStyle = idx >= 3 ? '#F59E0B' : accent;
        ctx.fill();

        ctx.font = `600 11px ${monoFont}`;
        ctx.fillStyle = '#94A3B8';
        ctx.fillText(STAT_LABELS[statKey].toUpperCase(), sx + 14, sy + 23);

        const valStr = formatStatValue(statKey, build.baseStats[statKey] ?? 0);
        ctx.font = `700 22px ${monoFont}`;
        ctx.fillStyle = '#F8FAFC';
        const vw = ctx.measureText(valStr).width;
        ctx.fillText(valStr, sx + statW - 14 - vw, sy + 43);
      });

      // 5. Weapon Banner (y=210, h=86)
      const wy = 210;
      const wh = 86;

      drawChamferedRect(ctx, rx, wy, rw, wh, 10);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.7)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Weapon silhouette box
      drawRoundedRect(ctx, rx + 12, wy + 12, 158, 62, 6);
      ctx.fillStyle = '#0A101D';
      ctx.fill();
      ctx.strokeStyle = 'rgba(51, 65, 85, 0.6)';
      ctx.stroke();

      if (weaponImg) {
        ctx.save();
        drawRoundedRect(ctx, rx + 12, wy + 12, 158, 62, 6);
        ctx.clip();
        drawCoverImage(ctx, weaponImg, rx + 12, wy + 12, 158, 62);
        ctx.restore();
      }

      // Weapon title & metadata
      const wTextX = rx + 186;
      ctx.font = `600 11px ${monoFont}`;
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(
        `WEAPON // ${(activeWeapon?.weaponType ?? activeDoll?.weaponType ?? 'SMG').toUpperCase()}`,
        wTextX,
        wy + 26,
      );

      ctx.font = `700 22px ${sansFont}`;
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(
        fitText(ctx, activeWeapon?.name ?? build.weapon.weaponId, 340),
        wTextX,
        wy + 54,
      );

      ctx.font = `600 12px ${monoFont}`;
      ctx.fillStyle = '#F59E0B';
      ctx.fillText('★'.repeat(activeWeapon?.rarity ?? 5), wTextX, wy + 74);
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText(`LV.${build.weapon.level}`, wTextX + 76, wy + 74);

      // Calibration R1-R6 pill
      const calLabel = `R${build.weapon.calibration}`;
      drawRoundedRect(ctx, rx + rw - 66, wy + 16, 50, 28, 6);
      ctx.fillStyle = '#F59E0B';
      ctx.fill();
      ctx.font = `700 15px ${monoFont}`;
      ctx.fillStyle = '#090D16';
      const calW = ctx.measureText(calLabel).width;
      ctx.fillText(calLabel, rx + rw - 66 + (50 - calW) / 2, wy + 35);

      // Compute active Attachment Set summary (ignore "none" e.g. Muzzle slot)
      const setCounts = new Map<string, number>();
      for (const att of build.weapon.attachments) {
        if (!att.setBonusId || att.setBonusId === 'none') continue;
        setCounts.set(att.setBonusId, (setCounts.get(att.setBonusId) ?? 0) + 1);
      }
      const setSummaryParts = [...setCounts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 2)
        .map(([id, count]) => `${count}pc ${setMap.get(id) ?? id}`);
      const setSummary = setSummaryParts.join(' / ') || 'No Set';

      ctx.font = `600 12px ${monoFont}`;
      ctx.fillStyle = accent;
      const sumW = ctx.measureText(setSummary).width;
      ctx.fillText(setSummary, rx + rw - 16 - sumW, wy + 70);

      // 6. Attachments 2x2 Grid (y=310, h=202)
      const attStartY = 310;
      const attGapX = 14;
      const attGapY = 12;
      const attW = (rw - attGapX) / 2;
      const attH = 95;

      ATTACHMENT_SLOTS.forEach((slot, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const ax = rx + col * (attW + attGapX);
        const ay = attStartY + row * (attH + attGapY);

        const att = build.weapon.attachments.find((a) => a.slot === slot);
        const setName = att ? setMap.get(att.setBonusId) ?? att.setBonusId : '—';

        drawRoundedRect(ctx, ax, ay, attW, attH, 7);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(51, 65, 85, 0.65)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Slot header strip
        ctx.font = `700 11px ${monoFont}`;
        ctx.fillStyle = '#F59E0B';
        ctx.fillText(ATTACHMENT_SLOT_LABELS[slot].toUpperCase(), ax + 12, ay + 21);

        ctx.font = `600 11px ${sansFont}`;
        ctx.fillStyle = '#94A3B8';
        const setLabel = fitText(ctx, setName, attW - 130);
        const setW = ctx.measureText(setLabel).width;
        ctx.fillText(setLabel, ax + attW - 12 - setW, ay + 21);

        ctx.strokeStyle = 'rgba(51, 65, 85, 0.45)';
        ctx.beginPath();
        ctx.moveTo(ax + 10, ay + 29);
        ctx.lineTo(ax + attW - 10, ay + 29);
        ctx.stroke();

        // Substats (2x2 inside attachment card)
        const substats = att?.substats ?? [];
        if (substats.length === 0) {
          ctx.font = `500 12px ${monoFont}`;
          ctx.fillStyle = '#475569';
          ctx.fillText('No substats configured', ax + 12, ay + 62);
        } else {
          const chipGapX = 8;
          const chipGapY = 6;
          const chipW = (attW - 24 - chipGapX) / 2;
          const chipH = 24;

          substats.slice(0, 4).forEach((sub, sIdx) => {
            const scol = sIdx % 2;
            const srow = Math.floor(sIdx / 2);
            const cx = ax + 12 + scol * (chipW + chipGapX);
            const cy = ay + 36 + srow * (chipH + chipGapY);

            drawRoundedRect(ctx, cx, cy, chipW, chipH, 4);
            ctx.fillStyle = 'rgba(9, 14, 26, 0.9)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(51, 65, 85, 0.6)';
            ctx.lineWidth = 1;
            ctx.stroke();

            ctx.font = `600 11px ${sansFont}`;
            ctx.fillStyle = '#94A3B8';
            ctx.fillText(STAT_LABELS[sub.key], cx + 8, cy + 16);

            const valText = `+${formatStatValue(sub.key, sub.value)}`;
            ctx.font = `700 11px ${monoFont}`;
            ctx.fillStyle = '#F8FAFC';
            const valW = ctx.measureText(valText).width;
            ctx.fillText(valText, cx + chipW - 8 - valW, cy + 16);
          });
        }
      });

      // 7. Neural Helix Panel (y=526, h=121)
      const hy = 526;
      const hh = 121;

      if (helixIcons && helixImgs.length === 7) {
        const fixedImgs = helixImgs.slice(0, 3);
        const expansionImg = helixImgs[3];
        const commonImgs = helixImgs.slice(4, 7);

        const drawIconGroup = (
          gx: number,
          gw: number,
          title: string,
          accentHex: string,
          imgs: Array<HTMLImageElement | null>,
          iconSize: number,
        ) => {
          drawRoundedRect(ctx, gx, hy, gw, hh, 7);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(51, 65, 85, 0.65)';
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.font = `700 11px ${monoFont}`;
          ctx.fillStyle = accentHex;
          ctx.fillText(title, gx + 12, hy + 21);

          const count = imgs.length;
          const totalIconsW = count * iconSize;
          const gap = count > 1 ? Math.min(20, (gw - 24 - totalIconsW) / (count - 1)) : 0;
          const startX = gx + (gw - (totalIconsW + gap * (count - 1))) / 2;
          const iy = hy + 34 + (76 - iconSize) / 2;

          imgs.forEach((img, idx) => {
            const ix = startX + idx * (iconSize + gap);
            const r = iconSize / 2;
            const cx = ix + r;
            const cy = iy + r;

            // Circular icon frame
            ctx.save();
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.closePath();
            ctx.fillStyle = '#0B1220';
            ctx.fill();
            ctx.clip();
            if (img) {
              ctx.drawImage(img, ix, iy, iconSize, iconSize);
            }
            ctx.restore();

            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.strokeStyle = `${accentHex}99`;
            ctx.lineWidth = 1.75;
            ctx.stroke();
          });
        };

        // 294 + 14 + 144 + 14 + 294 = 760
        drawIconGroup(rx, 294, 'NEURAL HELIX // FIXED KEYS', '#F59E0B', fixedImgs, 70);
        drawIconGroup(rx + 308, 144, 'EXPANSION', '#FACC15', [expansionImg], 74);
        drawIconGroup(rx + 466, 294, 'NEURAL HELIX // COMMON KEYS', '#38BDF8', commonImgs, 70);
      } else {
        const hColW = (rw - 14) / 2;

        const drawHelixColumn = (
          colX: number,
          title: string,
          badgeColor: string,
          items: Array<{ tag?: string; name: string }>,
        ) => {
          drawRoundedRect(ctx, colX, hy, hColW, hh, 7);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(51, 65, 85, 0.65)';
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.font = `700 11px ${monoFont}`;
          ctx.fillStyle = badgeColor;
          ctx.fillText(title, colX + 12, hy + 21);

          for (let i = 0; i < 3; i++) {
            const item = items[i];
            const ky = hy + 30 + i * 28;
            drawRoundedRect(ctx, colX + 10, ky, hColW - 20, 23, 4);
            ctx.fillStyle = item ? 'rgba(15, 23, 42, 0.98)' : 'rgba(9, 14, 26, 0.55)';
            ctx.fill();
            ctx.strokeStyle = item ? `${badgeColor}55` : 'rgba(51, 65, 85, 0.35)';
            ctx.lineWidth = 1;
            ctx.stroke();

            if (item) {
              let textStartX = colX + 18;
              if (item.tag) {
                ctx.font = `700 10px ${monoFont}`;
                ctx.fillStyle = badgeColor;
                ctx.fillText(item.tag, textStartX, ky + 15);
                textStartX += 30;
              }
              ctx.font = `600 12px ${sansFont}`;
              ctx.fillStyle = '#E2E8F0';
              ctx.fillText(
                fitText(ctx, item.name, colX + hColW - 18 - textStartX),
                textStartX,
                ky + 15,
              );
            } else {
              ctx.font = `500 11px ${monoFont}`;
              ctx.fillStyle = '#475569';
              ctx.fillText('— Empty Key Slot —', colX + 18, ky + 15);
            }
          }
        };

        const selectedFixed = build.neuralHelix.fixedKeys.map((id) => {
          const entry = fixedKeyMap.get(id);
          if (entry) {
            return { tag: entry.node, name: entry.name };
          }
          const nodeMatch = id.match(/-node-(\d-\d)$/);
          if (nodeMatch) {
            return { tag: nodeMatch[1], name: `Fixed Key ${nodeMatch[1]}` };
          }
          return { tag: 'FX', name: id };
        });
        const selectedCommon = build.neuralHelix.commonKeys.map((id) => {
          const entry = commonKeyMap.get(id);
          return { tag: 'CM', name: entry?.name ?? id };
        });

        drawHelixColumn(rx, 'NEURAL HELIX // FIXED KEYS', '#F59E0B', selectedFixed);
        drawHelixColumn(rx + hColW + 14, 'NEURAL HELIX // COMMON KEYS', '#38BDF8', selectedCommon);
      }
    }

    render();
    return () => {
      cancelled = true;
    };
  }, [
    build,
    customPortraitUrl,
    customWeaponUrl,
    helixIcons,
    activeDoll,
    activeWeapon,
    setMap,
    fixedKeyMap,
    commonKeyMap,
  ]);

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `gfl2-${build.dollId}-v${build.fortification}-build.png`;
      link.href = dataUrl;
      link.click();
      setExportStatus('PNG exported!');
      setTimeout(() => setExportStatus(null), 2200);
    } catch {
      setExportStatus('Export failed.');
      setTimeout(() => setExportStatus(null), 2500);
    }
  };

  const handleCopyShareUrl = async () => {
    try {
      const shareUrl = buildShareUrl(build, window.location.href);
      await navigator.clipboard.writeText(shareUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      // Fallback prompt if clipboard API is unavailable
      const shareUrl = buildShareUrl(build, window.location.href);
      window.prompt('Copy your shareable build URL:', shareUrl);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          <h2 className="text-xs font-mono uppercase tracking-widest text-slate-300">
            Live Card Preview (1200×675 @ 2×)
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyShareUrl}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors"
          >
            {copiedUrl ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                Link Copied
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5 text-sky-400" />
                Copy Share Link
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            Export PNG
          </button>
        </div>
      </div>

      {/* Responsive 16:9 Canvas Container */}
      <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-[#070b12] shadow-2xl">
        <canvas
          ref={canvasRef}
          width={LOGICAL_WIDTH * DPR}
          height={LOGICAL_HEIGHT * DPR}
          className="block w-full aspect-[16/9] h-auto"
        />
      </div>

      <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 px-1">
        <span>100% Client-Side Canvas 2D • Zero External Uploads</span>
        <span className="inline-flex items-center gap-1 text-emerald-400">
          {exportStatus && (
            <>
              <Copy className="w-3 h-3" />
              {exportStatus}
            </>
          )}
        </span>
      </div>
    </div>
  );
}
