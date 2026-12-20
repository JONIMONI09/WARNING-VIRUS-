/**
 * Solaris Arena 3D — GitHub App Manifest Step 3 Helper (Zero Inline JS, Strict CSP).
 * Detects `?code=...` after GitHub redirects back from creating a GitHub App manifest,
 * displays the exact `gh api` conversion command, and supports optional browser conversion
 * to finalize App registration (POST /app-manifests/{code}/conversions).
 */

const params = new URLSearchParams(window.location.search);
const code = params.get('code');

const codeCard = document.getElementById('manifest-code-card');
const codeText = document.getElementById('manifest-code-value');
const cmdText = document.getElementById('manifest-cli-cmd');
const finishBtn = document.getElementById('btn-finish-manifest');
const resultEl = document.getElementById('manifest-result');

function isValidManifestCode(raw) {
  if (typeof raw !== 'string') return false;
  if (raw.length < 10 || raw.length > 128) return false;
  return /^[A-Za-z0-9_-]+$/.test(raw);
}

if (code && isValidManifestCode(code)) {
  if (codeCard) codeCard.classList.remove('hidden');
  if (codeText) codeText.textContent = `Temporary Code: ${code}`;
  if (cmdText) {
    cmdText.textContent = `gh api -X POST /app-manifests/${code}/conversions`;
  }

  if (finishBtn) {
    finishBtn.addEventListener('click', async () => {
      finishBtn.disabled = true;
      if (resultEl) resultEl.textContent = 'Finalizing GitHub App registration...';
      try {
        const resp = await fetch(
          `https://api.github.com/app-manifests/${encodeURIComponent(code)}/conversions`,
          {
            method: 'POST',
            headers: {
              'Accept': 'application/vnd.github+json',
              'X-GitHub-Api-Version': '2022-11-28',
            },
          }
        );
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data?.message || `HTTP ${resp.status}`);
        }
        if (resultEl) {
          resultEl.textContent = `App created: ${data.name || data.slug} (ID: ${data.id}). Save your App ID and private key securely on your Worker server only — never commit them to Git.`;
        }
      } catch (err) {
        finishBtn.disabled = false;
        if (resultEl) {
          resultEl.textContent = `Could not auto-convert in browser (${err instanceof Error ? err.message : String(err)}). Run the gh command above within 1 hour instead.`;
        }
      }
    });
  }
}
