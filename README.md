# 🌌 MITRE ATT&CK Solar System

> **NASA-grade cyber threat intelligence platform with REAL-TIME MITRE mapping.**
> An interactive 3D galaxy where every planet is a MITRE tactic, every moon a technique, and every signal an opportunity to detect, hunt, and respond.

Built with React 18 · TypeScript · Three.js · Tailwind · Framer Motion · Zustand · Google Gemini AI.

---

## 🛰️ Real-time MITRE ATT&CK ingestion

This app does **not** ship with a stale, hand-maintained dataset. On first load it streams the **official MITRE ATT&CK Enterprise STIX 2.1 bundle** (~50 MB) directly from MITRE's source-of-truth GitHub repo:

```
https://github.com/mitre-attack/attack-stix-data
```

The bundle is parsed in-browser into typed objects (tactics, techniques, sub-techniques, threat actors, software, mitigations, relationships) and **cached in IndexedDB** for instant subsequent loads. On every reload, the app does a lightweight check against MITRE's `index.json` to see if a new release has been published — and if so, refreshes automatically.

**As of MITRE ATT&CK v19** (released Nov 2025) you'll see exactly:

- 🪐 **15 Tactics** — including the v19 split of *Defense Evasion* into **Stealth** (`TA0005`) and **Defense Impairment** (`TA0112`)
- 🌑 **222 Techniques**
- 🌒 **475 Sub-Techniques**
- 🦹 **178+ Threat Actors / Intrusion Sets**
- 🦠 **800+ Pieces of Malware & Tools**
- 🛡️ **44 Mitigations**

Numbers update automatically when MITRE publishes future releases — no rebuild needed.

### How it works

```
src/services/stixLoader.ts          ← real-time fetch + IndexedDB cache
       │
       ├─ fetch()  GitHub raw / jsDelivr fallback
       ├─ stream parse into AttackBundle
       ├─ resolve `uses` / `mitigates` STIX relationships
       └─ derive heuristic severity from APT + malware + CVE prevalence

src/store/useStore.ts                ← Zustand bundle store + selectors
src/data/mitre.ts                    ← TypeScript interfaces + tactic visual metadata
```

When you open the app you'll see a **MITRE SYNC** banner showing live progress (`downloading… parsing… mapping… caching…`). Once the bundle is parsed, the HUD pill flips to **MITRE LIVE · ATT&CK 2.1** and the solar system populates with real data.

If GitHub is unreachable, the loader falls back to **jsDelivr's CDN mirror** automatically. If both are unreachable, a previously cached bundle is served. If no cache exists either, an error banner is surfaced — but the UI still functions.

---

## ✨ Features

### 🪐 3D Solar System
- **MITRE ATT&CK Core** sun at the center with pulsing energy rings, sparkles, and dynamic lighting
- All **15 tactics** orbit as glowing planets, each with severity-coded glow
- Real techniques spawn as orbiting moons with trail effects when a tactic is selected
- Smooth **camera lerp focus** on selection, autorotate when idle

### 🤖 Gemini AI Threat Intelligence Engine
On any technique selection, the AI generates a complete intel dossier:
- **Attacker Thinking** — motivation, behavior, real-world TTPs, APT mapping
- **Detection Engineering** — best telemetry, log sources, Event IDs
- **Important Logs** — Sysmon, Defender XDR, Sentinel, Azure AD, CloudTrail, Okta…
- **Detection Logic** — correlation, hunting, behavioral analytics, UEBA
- **5 KQL Queries** — basic / advanced / correlation / hunting / UEBA
- **Use Cases** — SOC, SOAR, IR playbooks
- **Threat Intel** — malware, threat actors, CVEs, IOCs, emerging trends
- **Defensive Recommendations** — Zero Trust, hardening, IAM, segmentation
- **Attack Simulation** — red/purple team, Atomic Red Team, Caldera scenarios

Real-time MITRE relationships (which APT uses this technique, which malware implements it, which CVEs are referenced) are passed into the prompt for grounding.

### 💬 Floating AI Chat Assistant
Holographic chat bot with quick prompts: *"Generate KQL for ransomware detection"*, *"Hunt for impossible travel"*, *"DCSync detection"*.

### 📊 Live Dashboard Widgets
- **Critical Techniques** — derived from heuristic severity scoring on real APT + malware + CVE prevalence
- **Top Threat Actors** — ranked by technique-coverage from the live bundle
- **Active Malware / Tools** — top S-IDs across the dataset
- **Tactic Coverage** — bar chart of techniques per tactic

### 🔍 Global Search
Search across technique IDs, names, descriptions, threat actors, malware, CVEs, and platforms — all from the live bundle.

### ⛓️ Kill Chain Timeline
Bottom-mounted timeline showing all 15 tactics with intensity bars proportional to their technique counts.

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** 18+ and **npm** 9+
- A **Gemini API key** (optional — app gracefully falls back to baseline intel without it)

### Install

```bash
npm install
```

### Configure environment

```bash
cp .env.example .env
```

Edit `.env`:

```env
VITE_GEMINI_API_KEY=your_gemini_api_key_here
VITE_GEMINI_MODEL=gemini-2.0-flash-exp
```

> 🔐 **Security note:** API keys are loaded via Vite environment variables and never committed. The Gemini service layer also sanitizes prompts to mitigate injection.

Get a free Gemini API key at <https://aistudio.google.com/apikey>.

### Run dev server

```bash
npm run dev
```

Open <http://localhost:5173>. The first load will spend ~5–15 seconds streaming the MITRE bundle from GitHub; subsequent loads are instant (IndexedDB).

### Build for production

```bash
npm run build
npm run preview
```

---

## 🗂️ Project Structure

```
src/
├── App.tsx                      # Root layout — composes panels + canvas + boot fetch
├── main.tsx                     # React 18 entrypoint
├── vite-env.d.ts                # Typed env vars
│
├── three/
│   └── SolarSystem.tsx          # Full R3F scene — sun, planets, moons, camera, stars
│
├── components/
│   ├── HUD.tsx                  # Top status bar (live stats + MITRE sync + AI status)
│   ├── LeftPanel.tsx            # Tactics list + search + filters
│   ├── RightPanel.tsx           # AI intelligence dossier (auto-fetches on select)
│   ├── BottomTimeline.tsx       # Kill chain progression bar
│   ├── DashboardWidgets.tsx     # Idle-mode insight widgets
│   ├── AIChatAssistant.tsx      # Floating Gemini-powered chat
│   └── IntroOverlay.tsx         # Boot sequence intro
│
├── data/
│   └── mitre.ts                 # TYPE INTERFACES + tactic visual metadata
│                                # (NO dataset — that's fetched live!)
│
├── services/
│   ├── stixLoader.ts            # ⭐ Real-time MITRE STIX fetcher + IndexedDB cache
│   └── gemini.ts                # Gemini AI wrapper, sanitizer, response cache
│
├── store/
│   └── useStore.ts              # Zustand global state (bundle, selection, filters, bookmarks)
│
└── styles/
    └── globals.css              # Cyberpunk theme
```

---

## 🎨 Design System

| Token              | Value                                  |
| ------------------ | -------------------------------------- |
| Background         | `slate-950` with radial purple/cyan glows |
| Primary accent     | Neon cyan `#00f0ff`                    |
| Secondary accent   | Electric purple `#a855f7`              |
| Severity Critical  | Hot pink/red `#ef4444`                 |
| Display font       | **Orbitron** (futuristic display)      |
| UI font            | **Rajdhani** + **Inter**               |
| Code font          | **JetBrains Mono**                     |
| Surface treatment  | Glassmorphism (`backdrop-blur-xl`) + holographic borders |
| Motion             | Framer Motion + custom CSS keyframes (pulse-glow, scan, float) |

Tactic colors follow the kill-chain progression — cyan → indigo → purple → pink → red — so the visual matrix communicates *where* in the chain you are at a glance.

---

## 🧠 Real-time loader internals

`src/services/stixLoader.ts` is the heart of the system. It:

1. Opens an IndexedDB store `mitre-attck-cache` (object store: `bundles`, key: `enterprise-current`).
2. Calls `fetchUpstreamModified()` against `https://raw.githubusercontent.com/mitre-attack/attack-stix-data/master/index.json` — a tiny JSON listing every release.
3. If the cached bundle's `upstreamModified` matches MITRE's latest, returns the cached parse instantly.
4. Otherwise, streams the full bundle via `ReadableStream` (so we can show a real %-complete progress bar), trying GitHub raw first and falling back to `cdn.jsdelivr.net/gh/mitre-attack/...` on failure.
5. Runs `parseStixBundle()` which:
   - Buckets STIX objects by type (`x-mitre-tactic`, `attack-pattern`, `intrusion-set`, `malware`, `tool`, `course-of-action`, `relationship`)
   - Filters to enterprise + non-revoked + non-deprecated
   - Resolves `kill_chain_phases` → tactic short-ids
   - Walks `relationship` objects to wire up:
     - `intrusion-set --uses--> attack-pattern` (threat actor → technique)
     - `malware/tool --uses--> attack-pattern` (software → technique)
     - `course-of-action --mitigates--> attack-pattern` (mitigation → technique)
   - Derives a heuristic severity from per-technique APT/malware/CVE/platform counts
   - Strips `(Citation: …)` markdown from descriptions
6. Persists the parsed `AttackBundle` to IndexedDB along with the upstream timestamp.

A `clearAttackCache()` helper is exported so you can wire a "force refresh" button if desired.

---

## 🛡️ Security Considerations

- ✅ Gemini API key in `.env` only — never hardcoded, `.gitignore`d
- ✅ Prompt sanitization to mitigate injection
- ✅ Gemini safety filters enabled (HARM_CATEGORY_HARASSMENT, HATE_SPEECH, SEXUALLY_EXPLICIT, DANGEROUS_CONTENT)
- ✅ Response caching reduces token spend
- ✅ MITRE bundle fetched from official MITRE GitHub (no third-party mirror except CDN fallback)
- ✅ No analytics, no telemetry, no third-party trackers
- ✅ Pure client-side — no backend required

For production deployment, proxy Gemini calls through a backend (Node/Express) to keep the key server-side and add rate limiting.

---

## 🎯 Use Cases

Built for **SOC analysts**, **threat hunters**, **detection engineers**, and **purple teams**:

- 📚 Learn the MITRE ATT&CK framework visually
- 🔍 Generate detection logic and KQL on the fly
- 🧪 Plan red/purple team exercises by tactic
- 📈 Map detection coverage gaps
- 🎓 Train new SOC analysts with cinematic context
- 🏢 Embed in SOC dashboards as a knowledge interface

---

## ⚡ Performance

- **Code splitting** via Vite manualChunks (three / react / motion vendors isolated)
- **DPR clamp** `[1, 1.8]` and `powerPreference: 'high-performance'` on the canvas
- **Streaming download** of the STIX bundle with real-time progress
- **IndexedDB cache** — first load ~10s, subsequent loads <100ms
- **Lazy AI** — Gemini only fires on selection, with cache + fallback
- **Tactic-scoped technique rendering** — only spawns moons for the selected tactic, capped at top-30 by severity for scene readability
- Targets **60 FPS** on modern hardware

---

## 🛠️ Tech Stack

| Layer         | Tool                                                  |
| ------------- | ----------------------------------------------------- |
| Framework     | React 18 + TypeScript 5                               |
| Build         | Vite 5                                                |
| 3D            | three.js 0.169 + @react-three/fiber + @react-three/drei |
| Styling       | Tailwind CSS 3.4 + custom cyberpunk theme             |
| Animation     | Framer Motion 11                                      |
| State         | Zustand 5                                             |
| Icons         | lucide-react                                          |
| AI            | Google Gemini API (`gemini-2.0-flash-exp`)            |
| Data          | MITRE ATT&CK STIX 2.1 (live, official)                |

---

## 📜 License

MIT — built for the community of defenders.

---

## 🙏 Credits

- **MITRE ATT&CK®** — © The MITRE Corporation. ATT&CK is a registered trademark of MITRE. This app fetches and renders MITRE ATT&CK content directly from MITRE's [official STIX repository](https://github.com/mitre-attack/attack-stix-data).
- **Microsoft Sentinel & Defender XDR** — KQL table schemas referenced from official Microsoft documentation.
- **Google Gemini** — AI threat intelligence backbone.
- **jsDelivr** — CDN fallback for the STIX bundle.

---

> *"In space, no one can hear your alerts — but every defender can see them."* 🛰️
