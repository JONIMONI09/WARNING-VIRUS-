# Private, Account-Free Background Bot Architecture

## 1. Fundamental GitHub Constraints (Verified)

1. **Public Issues Are Always Public**: On a public GitHub repository, no setting or bot can make standard Issues visible only to maintainers.
2. **Only Native Maintainer-Only Inbox on GitHub**: **Private Vulnerability Reporting (Security Advisories)** — enabled on this repository and customized via `.github/VULNERABILITY_REPORT.yml` — is strictly visible only to the reporter and repository maintainers.
3. **Static GitHub Pages Cannot Hold Secrets**: A browser cannot hold a GitHub App private key or write token. To accept player submissions **without creating public issues** and **without requiring players to sign in to GitHub**, a tiny server-side relay must hold the credential.

## 2. How the Zero-Account Background Flow Works

```text
Player Browser (No GitHub Account)
  -> POST JSON (profile / score / friendAction / clanAction)
  -> Cloudflare Worker (workers/sync-proxy/worker.js)
       * Strict CORS allowlist (https://jonimoni09.github.io)
       * Payload byte cap (8 KB) & linear-time SA3D-XXXXXXXX check
       * Optional Cloudflare Turnstile verification
       * Server-only secret: env.GITHUB_TOKEN (never exposed to browser)
  -> GitHub API: POST /repos/JONIMONI09/solaris-arena-3d/dispatches (sa3d_sync)
  -> GitHub Actions: .github/workflows/game-manager-bot.yml
  -> Runs scripts/manager-bot.mjs -> commits validated data/*.json
  -> Returns immediate JSON response { ok: true, status: "queued" } to the player!
```

**Result:**
- Zero public GitHub Issues created.
- Zero GitHub accounts needed for players.
- Secrets remain strictly on the Worker server.

## 3. Developer Setup (Register & Install Your Own GitHub App)

Because no hosted third-party bot server holds write access to your repository, **you** register and install your own bot/token:

1. **Create a GitHub App (optional but recommended over PATs):**
   - Open: https://github.com/settings/apps/new
   - Set **Repository permissions -> Contents: Read and write** (no public Issues write permission required!).
   - Install it on `JONIMONI09/solaris-arena-3d` only.
2. **Or create a Fine-Grained Personal Access Token:**
   - Scope strictly to `JONIMONI09/solaris-arena-3d`.
   - Grant **Contents: Read and write** (required to trigger `repository_dispatch`).
3. **Deploy the Background Relay Worker:**
   - Upload `workers/sync-proxy/worker.js` to Cloudflare Workers (Free Plan).
   - Store your token as an encrypted Worker secret named `GITHUB_TOKEN`.
   - Never commit `GITHUB_TOKEN` to Git or client-side `js/`.
4. **Disable Public Issues (Optional Once Relay Is Live):**
   - After your Worker relay is verified live, you can disable **Issues** in repository settings (`Settings -> General -> Features`) so all submissions flow exclusively through the background Worker + Private Vulnerability Reporting.

## 4. Direct Links

- **Private Security Report Form (live):** https://github.com/JONIMONI09/solaris-arena-3d/security/advisories/new
- **Repository Security Settings:** https://github.com/JONIMONI09/solaris-arena-3d/settings/security_analysis
- **Register New GitHub App:** https://github.com/settings/apps/new

- **One-Click Pre-Filled GitHub App Setup (Manifest):** https://jonimoni09.github.io/solaris-arena-3d/setup-bot.html
