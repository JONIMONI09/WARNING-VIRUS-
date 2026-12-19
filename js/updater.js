import { APP_BUILD_TIMESTAMP, APP_VERSION, REPO_SLUG } from './config.js?v=7.2.0';
import { compareSemver } from './logic.js?v=7.2.0';

const RELOADED_VERSION_KEY = 'solaris_reloaded_version_v1';

export class UpdateWatcher {
  constructor(onUpdateAvailable, onStatusChange) {
    this.onUpdateAvailable = onUpdateAvailable;
    this.onStatusChange = onStatusChange;
    this.localManifest = {
      version: APP_VERSION,
      buildTimestamp: APP_BUILD_TIMESTAMP,
    };
    this.remoteManifest = null;
    this.timerId = null;
    this.notifiedVersion = null;
    this._onVisibility = () => {
      if (document.visibilityState === 'visible') {
        this.checkNow(false);
      }
    };
    this._onOnline = () => this.checkNow(false);
  }

  _getReloadedVersion() {
    try {
      return window.sessionStorage.getItem(RELOADED_VERSION_KEY);
    } catch {
      return null;
    }
  }

  markReloadedForLatest() {
    const target = this.remoteManifest && this.remoteManifest.version
      ? this.remoteManifest.version
      : this.notifiedVersion;
    if (!target) return;
    try {
      window.sessionStorage.setItem(RELOADED_VERSION_KEY, target);
    } catch {
      // Ignore storage failures
    }
  }

  async start() {
    // If we already reloaded for the current APP_VERSION, clear the guard cleanly
    const prevReload = this._getReloadedVersion();
    if (prevReload && compareSemver(APP_VERSION, prevReload) >= 0) {
      try {
        window.sessionStorage.removeItem(RELOADED_VERSION_KEY);
      } catch {
        // Ignore
      }
    }

    this._emitStatus(`v${APP_VERSION} · Checking updates...`, 'neutral');
    await this.checkNow(false);

    this.timerId = window.setInterval(() => {
      this.checkNow(false);
    }, 30000);
    document.addEventListener('visibilitychange', this._onVisibility);
    window.addEventListener('online', this._onOnline);
  }

  stop() {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    document.removeEventListener('visibilitychange', this._onVisibility);
    window.removeEventListener('online', this._onOnline);
  }

  _emitStatus(label, state = 'neutral') {
    if (this.onStatusChange) {
      this.onStatusChange(label, state);
    }
  }

  async forceCheck() {
    this._emitStatus(`v${APP_VERSION} · Checking...`, 'building');
    this.notifiedVersion = null;
    try {
      window.sessionStorage.removeItem(RELOADED_VERSION_KEY);
    } catch {
      // Ignore
    }
    await this.checkNow(true);
  }

  async checkNow(manual = false) {
    // 1. Compare deployed version.json strictly by semver (> APP_VERSION)
    try {
      const verRes = await fetch(`version.json?cb=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (verRes.ok) {
        const remoteManifest = await verRes.json();
        this.remoteManifest = remoteManifest;

        const remoteVer = typeof remoteManifest.version === 'string' ? remoteManifest.version : APP_VERSION;
        const cmp = compareSemver(remoteVer, APP_VERSION);

        if (cmp > 0) {
          const alreadyReloadedFor = this._getReloadedVersion();
          if (alreadyReloadedFor === remoteVer && !manual) {
            // Avoid infinite reload toast loop while CDN propagates cached ES modules
            this._emitStatus(`v${APP_VERSION} · Propagating v${remoteVer}...`, 'building');
            return;
          }
          this._emitStatus(`Update v${remoteVer} Ready`, 'update');
          if (this.notifiedVersion !== remoteVer || manual) {
            this.notifiedVersion = remoteVer;
            this.onUpdateAvailable(
              `Update v${remoteVer} is live! Click Reload & Continue to apply.`
            );
          }
          return;
        }
      }
    } catch {
      if (manual) {
        this._emitStatus(`v${APP_VERSION} · Offline`, 'warn');
        return;
      }
    }

    // 2. Check GitHub Actions CI status on main (informational, never loops toast)
    try {
      const apiUrl = `https://api.github.com/repos/${REPO_SLUG}/actions/runs?branch=main&per_page=1&t=${Date.now()}`;
      const ciRes = await fetch(apiUrl, { cache: 'no-store' });
      if (!ciRes.ok) {
        this._emitStatus(`v${APP_VERSION} · Up to date`, 'ok');
        return;
      }
      const data = await ciRes.json();
      const latest =
        data && Array.isArray(data.workflow_runs) ? data.workflow_runs[0] : null;
      if (!latest) {
        this._emitStatus(`v${APP_VERSION} · Up to date`, 'ok');
        return;
      }

      if (latest.status === 'in_progress' || latest.status === 'queued') {
        this._emitStatus(`v${APP_VERSION} · CI building...`, 'building');
        return;
      }

      if (latest.conclusion === 'success') {
        this._emitStatus(`v${APP_VERSION} · CI Green · Up to date`, 'ok');
      } else {
        this._emitStatus(`v${APP_VERSION} · CI: ${latest.conclusion || 'unknown'}`, 'warn');
      }
    } catch {
      this._emitStatus(`v${APP_VERSION} · Up to date`, 'ok');
    }
  }
}

export function reloadWithCacheBust() {
  const url = new URL(window.location.href);
  url.searchParams.set('u', String(Date.now()));
  window.location.replace(url.toString());
}
