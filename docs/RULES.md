# Engineering & Security Rules

## 1. Language & Naming

- All source files, comments, UI text, error messages, documentation, tests, commit messages, and PRs MUST be written strictly in **English**.
- Keep the repository brand focused on **Solaris Arena 3D** (`JONIMONI09/solaris-arena-3d`). Do not reference deprecated names in active code or docs.

## 2. Modular Architecture

- Keep HTML structure in `index.html`, styles in `css/styles.css`, pure logic in `js/logic.js`, configuration in `js/config.js`, and 3D/runtime modules under `js/`.
- Extract every pure calculation (XP, leveling, combat rules, collision clamping, pause gating, CI update checks) into `js/logic.js` so it remains unit-testable in Node.js without WebGL.

## 3. UI & Mobile Layering Standards

- Background 3D canvas: `z-index: 1`, locked to `position: fixed; inset: 0;`.
- Non-blocking HUD wrapper: `z-index: 100`, `pointer-events: none;`.
- All interactive controls/buttons/joysticks: `z-index: 101+`, `pointer-events: auto; touch-action: manipulation;`, minimum `44px × 44px` touch target.
- Use `100dvh` and `env(safe-area-inset-*)` so notched mobile devices and compact landscape screens never clip controls.

## 4. Security & CSP Hygiene

- Self-host all libraries (`vendor/three/`) and assets (`assets/models/`). Never depend on third-party JS/CSS CDNs in production.
- Maintain strict CSP in `index.html` (`default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self' https://api.github.com; font-src 'self'; object-src 'none'; base-uri 'self';`).
- Never use `innerHTML`, `outerHTML`, `document.write`, `eval`, `new Function`, or inline `on*=` attributes.
- Never commit secrets, tokens, or private credentials.

## Strict Quality & Verification Gates (v7.6.0)
- **Read-Before-Edit**: Inspect target functions, imports, and CSS class definitions before modifying any file.
- **CSS Class Parity**: Every dynamically created shop row and button MUST use canonical classes (`upgrade-info`, `upgrade-name`, `upgrade-desc`, `upgrade-buy-btn`, `upgrade-buy-btn equipped`). Never invent unstyled button classes.
- **Non-Conflated Team Counting**: Never let bodyguards or summoned allies block Daemon infection caps; track `countInfectedUnits()` independently.
- **Mobile Entity Caps**: Cap simultaneous active vehicles (`2` on mobile, `4` on desktop) and dispose destroyed/excess meshes immediately.
- **Mandatory Tests**: Every fix or feature must ship with passing `node --input-type=module --check` and `npm test` regression checks.
