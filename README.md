# WARNING-VIRUS- — 3D Humans Sandbox

Interactive browser-based **3D sandbox** featuring real rigged and animated 3D human characters (`Soldier.glb` and `Xbot.glb`), completely self-hosted with zero external CDNs and a strict Content Security Policy (CSP).

Live Demo (GitHub Pages): https://jonimoni09.github.io/WARNING-VIRUS-/

## Features

- **Real rigged 3D humans**: `Soldier` (`Idle`, `Walk`, `Run`, `TPose`) and `X-Bot` (`idle`, `walk`, `run`, `agree`, `headShake`, `sneak_pose`, `sad_pose`).
- **Multiple characters at once**: A second autonomous 3D human starts active alongside the player; spawn up to 8 characters and take control of any of them at any time.
- **Desktop & mobile controls**:
  - **WASD / Arrow keys**: Camera-relative movement
  - **Shift** / **Sprint button**: Run
  - **Space** / **Jump button**: Jump with gravity
  - **Touch joystick**: Responsive mobile steering
  - **C**: Toggle follow camera vs. free orbit camera
  - **Tab**: Switch control to the next 3D human
  - **Mouse drag / pinch**: Orbit and zoom the camera
- **Day / Night lighting presets** and cylinder/box collision detection against plaza pillars and benches.
- **Strict CSP & self-hosted**: Three.js (`vendor/three/`) and all GLB models (`assets/models/`) are served locally from the repository. Zero inline scripts, zero inline styles, and zero `.innerHTML` XSS sinks.

## Project Structure

- `index.html` — HTML5 shell with strict CSP meta policy
- `css/styles.css` — Mobile-first stylesheet with Z-index layer separation (`Canvas: 1`, `HUD: 100`, `Buttons: 101`) and safe-area insets
- `js/config.js` — Character definitions, GLB paths, animation mappings, and physics constants
- `js/world.js` — Arena geometry, lighting, shadows (`PCFShadowMap`), and colliders
- `js/character.js` — GLB loader, `AnimationMixer` cross-fading, jump physics, and autonomous NPC wandering
- `js/input.js` — Unified keyboard and mobile touch joystick controller
- `js/main.js` — Main render loop, UI controls, character switching, and NPC spawning
- `assets/models/` — `Soldier.glb`, `Xbot.glb` (from the Three.js examples / Mixamo)
- `vendor/three/` — Self-hosted Three.js ES modules
- `legacy/shortcut-builder.html` — Archived previous version of the site
