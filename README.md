<div align="center">
  <img src="public/logo.png" alt="Bass Master XR Logo" width="128" height="128" />

  # Bass Master XR — Spatial 3D Car Audio & SPL Competition Simulator

  **Build custom 3D car audio trunk rigs, tune enclosure acoustics & cabin resonance, feel real-time HRTF spatial bass, and compete in a roaring night-time SPL Competition Arena — on Desktop or natively in Meta Quest 3 VR & Color Passthrough Mixed Reality.**

  ![Three.js](https://img.shields.io/badge/Three.js-0.169-black?style=flat-square&logo=threedotjs)
  ![React Three Fiber](https://img.shields.io/badge/React_Three_Fiber-v8-0ea5e9?style=flat-square&logo=react)
  ![WebXR](https://img.shields.io/badge/Meta_Quest_3-WebXR_90Hz-6366f1?style=flat-square&logo=meta)
  ![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178c6?style=flat-square&logo=typescript)
  ![Web Audio API](https://img.shields.io/badge/Audio-HRTF_Spatial_3D-22d3ee?style=flat-square)
</div>

---

## Screenshots & What to Expect

### Pro Custom Audio Garage Bay & Live Sound Console
Inspect sculpted metallic-clearcoat vehicles on an audio-reactive hydraulic lift turntable, open trunks & doors, customize paint and LEDs, switch between Sealed / Ported / 4th-Order Bandpass acoustics, and pump live bass tracks while watching subwoofer cones physically oscillate.

![Pro Custom Audio Garage Bay](docs/screenshots/garage-bay.png)

### Night-Time SPL Competition Arena
Roll into the metered dB Drag lane beneath sweeping volumetric truss spotlights and a live **LED Jumbotron SPL Scoreboard** displaying 7-segment dB readings, Peak Hold, and a 32-band RTA spectrum analyzer alongside rival demo vehicles, a drag staging tree, and a reacting crowd. Push past 114.5+ dB to trigger the 56-shard 3D **Glass Breaker** windshield shatter!

![Night-Time SPL Competition Arena](docs/screenshots/spl-competition-arena.png)

### 3D Car Audio Shop & In-World Quest 3 Spatial Kiosk
Browse 16 pro components with a live 3D turntable inspector and instant trunk installation. On Meta Quest 3, use the floating curved **3D Spatial Control Kiosk** beside the car with controller rays or hand tracking without ever taking off your headset.

![Pro Car Audio Shop & Spatial VR Kiosk](docs/screenshots/audio-shop-3d.png)

### Career Telemetry & Achievements
Track your career SPL records, competition earnings, lane run history, and unlock rarity-tiered badges including **Decibel Demon**, **Bass God**, **Spark Show**, and **Glass Breaker**.

![Career Statistics & Achievements](docs/screenshots/career-achievements.png)

---

## Key Features

### High-Fidelity Procedural PBR 3D World
- **4 Sculpted 3D Vehicle Archetypes**: **Apex GT-S Sedan**, **Volt RS-3 Hatchback**, **Titan XL Competition SUV**, and **Goliath 2500 Show Truck**, rendered with `MeshPhysicalMaterial` automotive clearcoat paints (6 custom finishes), instanced alloy wheels & brake calipers, LED DRLs, bass-reactive neon underglow, spring-animated hinged trunks/doors, cabin interiors, and passenger-side Term-Lab windshield SPL sensors.
- **Realistic 3D Car Audio Equipment**: 16 pro components across 8 categories (subwoofers, Class-D monoblock amplifiers, pro midrange arrays, AGM & LTO lithium battery banks, stiffening capacitors, butyl sound deadening, RGBW LED kits, and 32-bit competition DSPs).
  - Subwoofers physically pump (`conePhase × bassEnergy × xmax`) in real time with the audio signal.
  - Amplifiers feature extruded heatsink fins, plexi windows, copper toroids, and live Power/Clip LEDs.
  - Click-to-select, 5cm grid placement, 90° rotation, and elastic drop-in install animations directly inside the 3D trunk.
- **Physics-Driven Bass Flex & Legendary VFX**:
  - Real-time chassis/mirror/trunk bass vibration and windshield flex.
  - **Glass Breaker Achievement (114.5+ dB & 4500W+ RMS)**: Shatters the windshield into a 56-shard 3D tempered glass burst with gravity and floor bounce physics.
  - **Electrical Overload Failures**: Pushing past alternator/battery reserve triggers crackling blue-white electric arcs, rising smoke plumes, and amplifier protect mode.
  - **Championship Confetti & Acoustic Shockwaves**: Expanding translucent pressure rings radiating from the trunk/windshield plus celebratory confetti on 1st-place finishes.

### Two Immersive 3D Venues (+ Mixed Reality Passthrough)
- **Pro Custom Audio Garage Bay**: Polished epoxy concrete floor, hydraulic lift turntable with audio-reactive cyan halo, acoustic foam walls, overhead LED shop tubes, tool cabinet, oscilloscope workbench, wall subwoofer showcase, and hanging 0-gauge OFC wire spools.
- **Night-Time SPL Competition Arena**: Overhead aluminum truss gantry with 6 sweeping volumetric stage spotlights, a live **LED Jumbotron SPL Scoreboard** (7-segment dB readout, Peak Hold, 32-band RTA spectrum, Hz/Voltage/RMS telemetry), Judge's Metering Booth with drag-style Christmas-tree staging lights, flanking rival demo vehicles, and 200 instanced cheering spectators who react as SPL climbs past 95 / 105 / 115 dB.
- **Quest 3 Color Passthrough MR**: Hides virtual walls/floor and drops a subtle shadow catcher so your full-scale show car and pumping subwoofers sit right inside your real room or garage.

### Real-Time 3D Spatial Audio & Acoustic Simulation
- **Zero-Dependency Web Audio API Synthesizer**: Anchored to an HRTF `PannerNode` at the vehicle's trunk—walk around your car in VR and hear binaural 3D bass localization shift around your head.
- **4 Procedural Bass Demo Modes**: *32Hz Slow & Low*, *42Hz Comp Burp*, *Trap 808*, and *Sine Sweep*, plus >100 dB mechanical trunk-rattle harmonics and 9 synthesized SFX (trunk servo, install ratchet, staging beeps, crowd roar, glass shatter, electrical arc, victory fanfare).
- **Acoustic & Electrical Physics**: Compare **Sealed**, **Ported**, and **4th-Order Bandpass** enclosures, tune test frequency (25–65 Hz) to match each vehicle's cabin resonance peak, and manage alternator amperage, battery Ah reserve, capacitor boost, and live voltage sag.

### Meta Quest 3 Native WebXR Support
- **90Hz Target Refresh Rate** (`xrSession.updateTargetFrameRate(90)`) with low draw-call instancing and ~6 MB procedural PBR texture budget.
- **Comfort-First Locomotion**: Smooth walk capped at 1.4 m/s (left thumbstick), 45° snap turn (right thumbstick), and 5 glowing floor teleport rings around the car and arena.
- **Controllers + Hand Tracking + Live Bass Haptics**: Touch Plus controllers pulse in sync with sub-bass energy and competition burps.
- **In-World 3D Spatial Control Kiosk**: Curved diegetic console beside the car with large ray/poke-friendly 3D buttons so you can switch venues, open/close trunk & doors, cycle paint, play bass demos, sweep frequency, upgrade electricals, and launch SPL competitions without taking off the headset.

---

## Tech Stack

| Layer | Technology |
|---|---|
| UI & Framework | React 18, TypeScript 5.5, Vite 5, Tailwind CSS, Lucide Icons |
| 3D Rendering | Three.js `0.169`, `@react-three/fiber` v8, `@react-three/drei` v9 |
| WebXR (Quest 3) | `@react-three/xr` v6 (VR, AR Passthrough, Hand Tracking, Controllers, Locomotion, Haptics) |
| State & Persistence | Zustand + `localStorage` Career Mode (zero-config offline) with optional Supabase client support |
| Audio | Native Web Audio API (`AudioContext`, `PannerNode` HRTF, `AnalyserNode` 32-band FFT) |
| Local HTTPS | `@vitejs/plugin-basic-ssl` for untethered Quest 3 LAN WebXR |

---

## Prerequisites

- **Node.js** `>= 20.19.0` (tested on Node 20–26) and **npm**
- A WebGL2-capable desktop browser (Chrome / Edge / Firefox)
- *(Optional, for VR/MR)* **Meta Quest 3** headset with **Meta Quest Browser**
  - For USB-C direct testing: Meta VR CLI (`metavr`) or Android `adb` with Developer Mode enabled on the headset

---

## Installation & Quick Start

1. **Clone the repository**
   ```bash
   git clone https://github.com/Strongfabandrepair/Custom_Audio_Sim.git
   cd Custom_Audio_Sim
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the development server (Desktop)**
   ```bash
   npm run dev
   ```
   Open [http://localhost:5173](http://localhost:5173) in your browser. The app launches immediately in **Local Career Mode** with a starter **Apex GT-S Sedan**, starter subwoofer/amp/LED build, and `$6,500` cash (no external database setup required).

---

## Running on Meta Quest 3 (VR & Passthrough MR)

WebXR requires a **secure context** (`localhost` or `https://`). You can run on Quest 3 in two ways:

### Option A: USB-C Cable (Recommended — Instant, Zero Certificate Prompts)
1. Connect your Meta Quest 3 to your PC via USB-C and accept the USB debugging prompt inside the headset.
2. Start the dev server on your PC:
   ```bash
   npm run dev -- --host
   ```
3. Forward port `5173` from the headset to your PC using `metavr` (or `adb`):
   ```bash
   metavr adb reverse tcp:5173 tcp:5173
   ```
4. Open **Meta Quest Browser** on your headset and navigate to:
   ```text
   http://localhost:5173
   ```
5. Tap **Enter VR** (full Garage & Night SPL Arena) or **Passthrough** (Mixed Reality in your room).

### Option B: Untethered Over Wi-Fi (HTTPS)
1. Start the HTTPS LAN server (uses `@vitejs/plugin-basic-ssl`):
   ```bash
   npm run dev:quest
   ```
2. Note the **Network** URL printed in the terminal (e.g., `https://192.168.1.15:5173`).
3. Ensure your PC firewall allows incoming TCP traffic on port `5173` on your private network.
4. On your Quest 3 (same Wi-Fi network), open **Meta Quest Browser** and visit `https://<PC-IP>:5173`.
5. Accept the self-signed dev certificate once (**Advanced → Proceed**), then tap **Enter VR** or **Passthrough**.

---

## Controls & How to Play

### Desktop Controls
- **Orbit / Zoom**: Left-click drag to orbit around the vehicle, scroll wheel to zoom, right-click drag to pan.
- **Camera Presets**: Use the top floating pills (`Overview`, `Trunk`, `Cabin`, `Arena`) or click glowing floor rings.
- **3D Trunk Editing**: Click any installed gear in the 3D trunk (or the right panel list) to select it, then click anywhere on the glowing 5cm trunk floor grid to reposition, or use the nudge/rotate/remove controls.
- **Hide HUD**: Click **Hide HUD** in the top bar for an unobstructed full-screen 3D view.
- **Sandbox Testing**: Open **Shop** and click **+$10k Sponsor Grant** anytime to quickly build a 115+ dB Glass Breaker monster rig.

### Meta Quest 3 VR / MR Controls
| Input | Action |
|---|---|
| **Left Thumbstick** | Comfort smooth walk (1.4 m/s) around the garage, trunk, and arena |
| **Right Thumbstick** | 45° snap turn (comfort-first, zero smooth-turn nausea) |
| **Trigger / Pinch on Floor Rings** | Teleport directly to Trunk Bay, Driver Door, Windshield Meter, Judge's Booth, or Arena Grandstand |
| **Controller Ray / Hand Poke** | Press buttons on the curved 3D Spatial Kiosk beside the car or select trunk equipment |
| **Touch Plus Haptics** | Automatic live bass haptic pulses synced to subwoofer excursion & SPL competition burps |

### Deep-Link URL Parameters
You can launch directly into any view via query string:
- `http://localhost:5173/?view=garage`
- `http://localhost:5173/?view=shop`
- `http://localhost:5173/?view=competition`
- `http://localhost:5173/?view=stats`

---

## Project Structure

```text
src/
├── audio/
│   ├── audioTelemetry.ts        # Zero-allocation mutable bridge for 90Hz Three.js loops
│   └── spatialAudioEngine.ts    # Pure Web Audio API HRTF 3D bass synth, SFX & 32-band FFT
├── components/
│   ├── AchievementNotification.tsx
│   ├── CareerStatsPanel.tsx     # Career KPIs, run history, achievement showcase
│   ├── CompetitionPanel.tsx     # 5-tier Arena selector, Term-Lab broadcast meter, podium modal
│   ├── GaragePanel.tsx          # Vehicle dealer, paint booth, acoustics, sound console, electricals
│   ├── QuestGuideModal.tsx      # Meta Quest 3 USB/Wi-Fi setup & controls cheat sheet
│   ├── ShopPanel.tsx            # Equipment catalog + single-canvas 3D turntable inspector
│   └── TopBar.tsx               # Floating glassmorphic nav, telemetry & Enter VR/MR buttons
├── lib/
│   ├── catalog.ts               # Vehicles, paint finishes, 16 equipment items, classes, achievements
│   ├── dataService.ts           # Persistent localStorage career store with starter build
│   ├── gameEngine.ts            # SPL, enclosure gain, cabin resonance, voltage sag & failure physics
│   └── supabase.ts              # Typed models + optional Supabase client (graceful offline fallback)
├── scene/
│   ├── CompetitionArena3D.tsx   # Night SPL arena, truss spotlights, LED Jumbotron, crowd, rival cars
│   ├── CompetitionVFX.tsx       # Bass shockwaves, particles, electrical arcs/smoke, win confetti
│   ├── EquipmentMeshes3D.tsx    # Procedural PBR 3D gear meshes + audio cone excursion + turntable
│   ├── GarageEnvironment3D.tsx  # Pro audio garage bay, scissor lift, neon sign, studio lighting
│   ├── SceneCanvas.tsx          # Unified R3F Canvas, XR wrapper, camera controller & comp director
│   ├── SpatialUIPanel3D.tsx     # In-world curved 3D VR control kiosk
│   ├── Vehicle3D.tsx            # Sculpted PBR vehicles, animated trunk/doors, glass shatter physics
│   ├── XRControllerRig.tsx      # Quest 3 locomotion, 90Hz setup, teleport rings, haptics & HRTF sync
│   ├── materials.ts             # Cached procedural CanvasTexture PBR maps (~6 MB GPU budget)
│   └── xrStore.ts               # @react-three/xr store & Enter VR / Enter AR helpers
├── store/
│   └── useSimStore.ts           # Central Zustand store shared across HUD, 3D scenes, XR & audio
├── App.tsx
└── main.tsx
```

---

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start local Vite dev server on port `5173` |
| `npm run dev:quest` | Start HTTPS LAN Vite dev server (`VITE_HTTPS=1`) for wireless Meta Quest 3 WebXR |
| `npm run typecheck` | Run strict TypeScript checking (`tsc --noEmit -p tsconfig.app.json`) |
| `npm run lint` | Run ESLint across `src/` |
| `npm run build` | Build production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |

---

## Optional Supabase Configuration

The app runs 100% standalone using browser `localStorage` out of the box. If you wish to connect a Supabase backend using the schema in `supabase/migrations/`, create a `.env` file in the project root (ignored by git):

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

---

## Troubleshooting

- **"Enter VR" button shows WebXR unavailable**: Ensure you are opening the app inside **Meta Quest Browser** over either `http://localhost:5173` (via USB `adb reverse`) or `https://<PC-IP>:5173` (via `npm run dev:quest`). Plain `http://<LAN-IP>:5173` is blocked by browser WebXR security rules.
- **Quest Browser says `ERR_CONNECTION_REFUSED` on `localhost:5173`**: Re-run `metavr adb reverse tcp:5173 tcp:5173` while the headset is connected and awake, and confirm `npm run dev` is running on your PC.
- **No sound on initial load**: Browsers require a user gesture to unlock Web Audio—click **Play Bass Demo**, click anywhere on the 3D canvas, or start a competition run.
