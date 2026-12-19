import { APP_BUILD_TIMESTAMP, APP_VERSION, REPO_SLUG } from './config.js';
import { isNewerUpdate, isNewerVersionManifest } from './logic.js';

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

  async start() {
    this._emitStatus(`v${APP_VERSION} · Checking updates...`, 'neutral');
    await this.checkNow(false);

    // Poll frequently (20s) so updates appear reliably while playing
    this.timerId = window.setInterval(() => {
      this.checkNow(false);
    }, 20000);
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
    await this.checkNow(true);
  }

  async checkNow(manual = false) {
    // 1. Check same-origin deployed version.json with cache-busting query param
    try {
      const verRes = await fetch(`version.json?cb=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (verRes.ok) {
        const remoteManifest = await verRes.json();
        this.remoteManifest = remoteManifest;

        const versionChanged =
          remoteManifest.version && remoteManifest.version !== APP_VERSION;
        const manifestNewer = isNewerVersionManifest(
          this.localManifest,
          remoteManifest
        );

        if (versionChanged || manifestNewer) {
          const targetKey = `${remoteManifest.version || ''}:${remoteManifest.buildTimestamp || ''}`;
          this._emitStatus(`Update v${remoteManifest.version} Ready`, 'update');
          if (this.notifiedVersion !== targetKey || manual) {
            this.notifiedVersion = targetKey;
            this.onUpdateAvailable(
              `Update v${remoteManifest.version} is live! Reload to continue with the latest build.`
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

    // 2. Check public GitHub Actions CI run status on main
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
        if (
          isNewerUpdate(
            this.localManifest.buildTimestamp,
            latest.updated_at || latest.created_at,
            latest.conclusion
          )
        ) {
          const targetKey = `ci:${latest.id}`;
          this._emitStatus(`v${APP_VERSION} · New CI Build`, 'update');
          if (this.notifiedVersion !== targetKey || manual) {
            this.notifiedVersion = targetKey;
            this.onUpdateAvailable(
              'GitHub CI passed with a new live build! Reload to continue seamlessly.'
            );
          }
        } else {
          this._emitStatus(`v${APP_VERSION} · CI Green · Up to date`, 'ok');
        }
      } else {
        this._emitStatus(`v${APP_VERSION} · CI: ${latest.conclusion || 'unknown'}`, 'warn');
      }
    } catch {
      this._emitStatus(`v${APP_VERSION} · Up to date`, 'ok');
    }
  }
}

/**
 * Reloads the page bypassing browser HTTP cache so newly deployed assets load cleanly.
 */
export function reloadWithCacheBust() {
  const url = new URL(window.location.href);
  url.searchParams.set('u', String(Date.now()));
  window.location.replace(url.toString());
}
