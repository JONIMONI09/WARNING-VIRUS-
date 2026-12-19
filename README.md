# WARNING-VIRUS- — 3D Menschen Sandbox

Interaktive **3D-Sandbox im Browser** mit echten geriggten und animierten 3D-Menschen (`Soldier.glb` & `Xbot.glb`), komplett ohne externe CDNs und mit strikter Content Security Policy (CSP).

Live-Demo (GitHub Pages): https://jonimoni09.github.io/WARNING-VIRUS-/

## Features

- **Echte geriggte 3D-Menschen**: `Soldat` (`Idle`, `Walk`, `Run`, `TPose`) und `X-Bot` (`idle`, `walk`, `run`, `agree`, `headShake`, `sneak_pose`, `sad_pose`).
- **Mehrere Charaktere gleichzeitig**: Zweiter autonomer 3D-Mensch ist direkt beim Start aktiv; bis zu 8 Menschen lassen sich spawnen und jederzeit übernehmen.
- **Desktop & Mobil-Steuerung**:
  - **WASD / Pfeiltasten**: Kamera-relatives Laufen
  - **Shift** / **Sprint-Button**: Rennen
  - **Leertaste** / **Springen-Button**: Springen mit Schwerkraft
  - **Touch-Joystick**: Flüssige Mobilsteuerung
  - **C**: Verfolgungskamera ↔ Freie Orbit-Kamera
  - **Tab**: Nächsten 3D-Menschen übernehmen
  - **Mausziehen / Pinch**: Kamera drehen und zoomen
- **Tag- / Nacht-Beleuchtung** und Kollisionsprüfung mit Säulen und Bänken.
- **Strict CSP & Self-Hosted**: Three.js (`vendor/three/`) und alle GLB-Modelle (`assets/models/`) liegen lokal im Repository. Keine Inline-Scripts, keine Inline-Styles, keine `.innerHTML`-Sinks.

## Projektstruktur

- `index.html` — HTML5-Shell mit strikter CSP
- `css/styles.css` — Mobile-first Styling mit Z-Index-Trennung (`Canvas: 1`, `HUD: 100`, `Buttons: 101`) und Safe-Area-Insets
- `js/config.js` — Charakterdefinitionen und Physik-Konstanten
- `js/world.js` — Arena, Beleuchtung, Schatten (`PCFShadowMap`), Kollisionen
- `js/character.js` — GLB-Loader, `AnimationMixer`-Blending, Sprungphysik, NPC-KI
- `js/input.js` — Tastatur- und Touch-Joystick-Eingabe
- `js/main.js` — Hauptschleife, UI-Steuerung, Charakterwechsel
- `assets/models/` — `Soldier.glb`, `Xbot.glb` (aus den Three.js-Beispielen / Mixamo)
- `vendor/three/` — Self-hosted Three.js ES-Module
- `legacy/shortcut-builder.html` — Archivierte frühere Version der Seite
