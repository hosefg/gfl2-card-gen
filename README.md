# GFL2: Exilium Build Card Generator

> **Live App:** **[https://gfl2-exilium-cards.pages.dev](https://gfl2-exilium-cards.pages.dev)**

Create crisp, shareable **1200×675** T-Doll build cards for *Girls' Frontline 2: Exilium* (Global server — all **60 playable T-Dolls**). Everything runs **100% inside your browser** with zero account login, zero servers, and zero image uploads.

---

## Quick Start

### Option A — Use Online (No Setup Required)
1. Open **[https://gfl2-exilium-cards.pages.dev](https://gfl2-exilium-cards.pages.dev)** in your browser.
2. Drop or `Ctrl+V` paste your in-game screenshots into the **7 import slots** (fastest!) or edit any field manually — the live card on the right updates instantly.

### Option B — Run Locally
1. Clone the repository and start the local dev server:
   ```bash
   git clone https://github.com/hosefg/gfl2-card-gen.git
   cd gfl2-card-gen
   npm install
   npm run dev
   ```
2. Open **`http://localhost:3000`** in your browser.

---

## Workspace Overview

![Workspace Overview](docs/images/01-workspace-overview.png)

| # | Area | What It Does |
| :---: | :--- | :--- |
| **1** | **7-Slot Screenshot Import Board** | Dedicated upload tiles for **Unit Overview**, **Weapon Screen**, **Attachments 1–4**, and **Neural Helix Wheel** (auto-fills stats, substats, portrait, weapon art, and 7 key icons). |
| **2** | **3-Tab Manual Editor** | Fine-tune any value across **T-Doll & Stats**, **Weapon & Attachments**, and **Neural Helix**. |
| **3** | **Live Card Preview** | Real-time `1200×675` (2× high-DPI) tactical build card preview. |
| **4** | **Share & Export Bar** | Copy a compressed shareable link (`?b=...`) or download a crisp PNG image. |
| **5** | **Reset Build** | Clears your current draft back to defaults (uses a 2-click safety confirmation). |

---

## Step 1 — Pick Your T-Doll, Portrait & Stats

Open the **T-Doll & Stats** tab to set up or fine-tune your unit.

![Step 1: T-Doll, Portrait & Stats](docs/images/02-step1-doll-stats.png)

1. **Search & Filter the Global Roster (`1`):** Type a Doll name (e.g., `Klukai` or `Koleda`), weapon class (`AR`, `SMG`, `RF`), or role, or click the **All / 5★ / 4★** and **Element** pills (`Burn`, `Freeze`, `Hydro`, `Corrosion`, `Electric`, `Physical`, `Resonance`).
2. **Select a T-Doll (`2`):** Click any Doll card from the 60 Global units. Selecting a Doll automatically fills in her default signature weapon and baseline stats.
3. **Upload a Custom Portrait — Optional (`3`):** Click **Upload Portrait** to use your own character artwork (`PNG`, `JPG`, or `WebP`), or use the 1-click **Use Portrait** button after uploading a Unit Overview screenshot in Step 4.
   > **Privacy Note:** Custom portraits stay strictly in your browser memory and are **excluded from share links** so URLs remain short and private.
4. **Set Progression (`4`):** Enter **Level** (`1–60`), **Affinity** (`1–8`), and **Combat Effectiveness**, then click your **Fortification** tier (`V0–V6`).
5. **Enter Combat Attributes (`5`):** Type in your Doll's in-game **ATK**, **DEF**, **HP**, **Crit Rate %**, **Crit DMG %**, and **Stability**. Scroll down slightly to add an optional **Commander Name**, **UID watermark**, and **Server** (`Darkwinter`, `HaoPlay`, or `CN`).

---

## Step 2 — Equip Weapon & 4 Attachments

Switch to the **Weapon & Attachments** tab.

![Step 2: Weapon & Attachments](docs/images/03-step2-weapon-attachments.png)

1. **Choose Weapon & Level (`1`):** Pick your equipped weapon from the dropdown (compatible weapons for your Doll's weapon type appear at the top) and enter its **Level** (`1–60`).
2. **Set Calibration (`2`):** Click **`R1`** through **`R6`** to match your weapon's calibration rank.
3. **Select Attachment Set Bonuses (`3`):** For each of the 4 slots (**Muzzle**, **Optic**, **Underbarrel**, **Magazine**), pick the Set Bonus (e.g., `Summon Boost`, `Phase Strike`, `Burn Boost`, or `None` for Muzzle). The card header automatically tallies your active set (such as **`3pc Summon Boost`**).
4. **Add & Edit Substats (`4`):** Pick each substat type (`ATK %`, `ATK`, `Crit Rate`, `Crit DMG`, etc.) and enter its value. Click **`+ Add Substat`** (up to 4 per slot) or the trash icon to remove a line.

---

## Step 3 — Select Neural Helix Keys (Manual or Auto-Cropped Icons)

Switch to the **Neural Helix** tab if you want text labels for your keys — or skip straight to Step 4 to auto-crop all **7 real in-game key icons** onto your card in one upload.

![Step 3: Neural Helix Keys](docs/images/04-step3-neural-helix.png)

1. **Pick Fixed Keys (`1`):** Click up to **3 Fixed Keys** (`2-1` through `6-3`) for your active T-Doll. Once 3 are chosen, remaining cards dim automatically — click any selected key again to swap it out.
2. **Pick Common Keys (`2`):** Click up to **3 Common Keys** from the universal list.
3. **Check Live Card (`3`):** Confirm your keys in the bottom-right **Neural Helix** panel of the card preview. *(If you uploaded a Neural Helix Wheel screenshot in Step 4, the card displays your 7 cropped key icons directly, and the wheel also appears at the top of this tab as a visual reference.)*

---

## Step 4 — Fast Import via the 7-Slot Screenshot Board (Recommended)

For the quickest workflow, drop or `Ctrl+V` paste your in-game screenshots directly into the **7 dedicated slots** at the top left. Click any tile to target it for `Ctrl+V` paste, or drag-and-drop straight onto the matching tile.

![Step 4: 7-Slot Screenshot Import & ROI Debug Overlay](docs/images/05-step4-ocr-import.png)

| Slot | What Screen to Upload | What It Automatically Extracts |
| :--- | :--- | :--- |
| **Unit Overview** | Refitting Room → Overview | Doll Name, Affinity, `V0–V6`, Level, Combat Effectiveness, `ATK / HP / DEF / Crit DMG / Stability`, Weapon `R` & `Lv` + **`Use Portrait`** crop |
| **Weapon Screen** | Weapon → Attachments Overview | Weapon Name (e.g., `Chernobog`), Active Set Bonus (e.g., `Summon Boost`) + **`Use Art`** crop |
| **Att 1: Muzzle** | Slot 1 popup open | All 4 Muzzle substats (`None` set bonus) |
| **Att 2: Sight / Optic** | Slot 2 popup open | 3 Optic substats + Set Bonus |
| **Att 3: Foregrip** | Slot 3 popup open | 3 Foregrip substats + Set Bonus |
| **Att 4: Underbarrel** | Slot 4 popup open | 3 Underbarrel substats + Set Bonus |
| **Neural Helix Wheel** | Neural Helix icon wheel | Auto-crops all **7 real key icons** (3 Fixed + Expansion + 3 Common) onto the card |

1. **Auto-Crop Portrait & Weapon Art (`1`):** After uploading **Unit Overview** and **Weapon Screen**, click **`Use Portrait`** and **`Use Art`** to pull your standing T-Doll and rifle artwork straight onto the build card.
2. **Upload Attachments 1–4 (`2`):** Drop each slot's popup screenshot into **Att 1–4** — each tile is calibrated to that slot's exact horizontal popup position on `16:9`, `16:10`, and `21:9` screens.
3. **Auto-Crop Neural Helix Icons (`3`):** Drop your Neural Helix wheel into **Neural Helix Wheel** — all 7 key icons (3 Fixed + Expansion + 3 Common) are cropped and rendered straight onto the card with zero manual lookup.
4. **Inspect ROI Boxes (`4`):** Click **`ROI`** on any OCR slot to verify that the colored boxes line up neatly over your in-game text.
5. **Nudge & Re-scan (`5`):** Playing windowed or in an unusual aspect ratio? Drag **Offset X**, **Offset Y**, and **ROI Scale** until the boxes align, then click **Re-scan ROI** (or switch to **Cropped Snippet** mode at the top right for `Win+Shift+S` crops).

> **Tip on Amber Warnings:** Any field where OCR confidence is **below 80%** shows an **amber border** so you can double-check it quickly. Remember to fill in **Crit Rate %** manually from the in-game `+` details popup (since Crit Rate is not shown on the Overview screen).

---

## Step 5 — Export PNG & Share Your Build

When your build card looks ready, use the controls above the live preview.

![Step 5: Export PNG & Copy Share Link](docs/images/06-step5-export-share.png)

1. **Copy Share Link (`1`):** Click **Copy Share Link** to copy a compressed `?b=...` URL to your clipboard (the button turns green and reads **Link Copied**). Anyone who opens your link on [gfl2-exilium-cards.pages.dev](https://gfl2-exilium-cards.pages.dev) gets your exact build stats, attachments, and keys loaded automatically.
2. **Export PNG (`2`):** Click **Export PNG** to download a crisp high-resolution PNG file named `gfl2-<doll>-v<fort>-build.png` — including your cropped portrait, weapon art, and all 7 Neural Helix icons.
3. **Final Build Card (`3`):** Your active build is **automatically saved** in browser `localStorage`, so refreshing won't lose your edits. Click **Reset Build** twice in the top-right header to start fresh.

---

## Troubleshooting & FAQ

| Question | Quick Fix |
| :--- | :--- |
| **Why didn't my cropped portrait, weapon art, or Neural Helix icons appear in a shared `?b=` link?** | Local images stay strictly in your browser so share URLs stay short and never upload images anywhere. Use **Export PNG** to share the full visual card, and **Copy Share Link** to share editable build data. |
| **Crit Rate or Stability didn't update from Unit Overview.** | **Crit Rate** is hidden on the in-game Overview screen (only inside the `+` details popup), and single-digit **Stability** can be tiny on compressed screenshots — type those two values directly in the **T-Doll & Stats** tab. |
| **OCR boxes don't line up on my windowed screenshot.** | Click **`ROI`** on that slot, drag **Offset X / Offset Y / ROI Scale** until the boxes match, and click **Re-scan ROI** — or switch to **Cropped Snippet** mode and paste a `Win+Shift+S` crop. |
| **Does this tool ever ask for my GFL2 login or UID API?** | **No.** *Girls' Frontline 2: Exilium* has no public UID API. Any UID you enter is only drawn as an optional text watermark on your card. |

---

## Tech Stack

- **Framework:** Next.js 15 (App Router, `output: 'export'`), React 19, TypeScript, Tailwind CSS
- **State & Validation:** Zustand + Zod + `lz-string` URL compression
- **Card Rendering:** Native HTML5 Canvas 2D (`1200×675` @ 2× DPR)
- **Client-Side OCR:** `tesseract.js` Web Workers + `fuse.js` fuzzy matching
- **Hosting:** Cloudflare Pages ([https://gfl2-exilium-cards.pages.dev](https://gfl2-exilium-cards.pages.dev))
