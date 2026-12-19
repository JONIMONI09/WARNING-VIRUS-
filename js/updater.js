import { REPO_SLUG } from './config.js';
import { isNewerUpdate, isNewerVersionManifest } from './logic.js';

export class UpdateWatcher {
  constructor(onUpdateAvailable, onStatusChange) {
    this.onUpdateAvailable = onUpdateAvailable;
    this.onStatusChange = onStatusChange;
    this.localManifest = null;
    this.timerId = null;
    this.notified = false;
  }

  async start() {
    try {
      const res = await fetch('version.json', { cache: 'no-store' });
      if (res.ok) {
        this.localManifest = await res.json();
        this._emitStatus(`v${this.localManifest.version} · Checking CI...`);
      }
    } catch {
      this._emitStatus('Offline mode');
      return;
    }

    await this.checkNow();
    this.timerId = window.setInterval(() => {
      this.checkNow();
    }, 60000);
  }

  stop() {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  _emitStatus(label, state = 'neutral') {
    if (this.onStatusChange) {
      this.onStatusChange(label, state);
    }
  }

  async checkNow() {
    if (this.notified) return;

    // 1. Check same-origin deployed version.json
    try {
      const verRes = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (verRes.ok) {
        const remoteManifest = await verRes.json();
        if (this.localManifest && isNewerVersionManifest(this.localManifest, remoteManifest)) {
          this.notified = true;
          this._emitStatus(`Update v${remoteManifest.version} Ready`, 'update');
          this.onUpdateAvailable(
            `New build v${remoteManifest.version} is live! Reload to play the latest update.`
          );
          return;
        }
      }
    } catch {
      // Ignore transient network errors
    }

    // 2. Check public GitHub Actions CI run status on main
    try {
      const apiUrl = `https://api.github.com/repos/${REPO_SLUG}/actions/runs?branch=main&per_page=1`;
      const ciRes = await fetch(apiUrl, { cache: 'no-store' });
      if (!ciRes.ok) {
        this._emitStatus('Up to date', 'ok');
        return;
      }
      const data = await ciRes.json();
      const latest = data && Array.isArray(data.workflow_runs) ? data.workflow_runs[0] : null;
      if (!latest) {
        this._emitStatus('Up to date', 'ok');
        return;
      }

      if (latest.status === 'in_progress' || latest.status === 'queued') {
        this._emitStatus('CI building...', 'building');
        return;
      }

      if (latest.conclusion === 'success') {
        const localBuild = this.localManifest ? this.localManifest.buildTimestamp : null;
        if (isNewerUpdate(localBuild, latest.updated_at || latest.created_at, latest.conclusion)) {
          this.notified = true;
          this._emitStatus('CI Green · New Update', 'update');
          this.onUpdateAvailable(
            'GitHub CI passed with a new live build! Reload the page to get the update.'
          );
        } else {
          this._emitStatus('CI Green · Up to date', 'ok');
        }
      } else {
        this._emitStatus(`CI: ${latest.conclusion || 'unknown'}`, 'warn');
      }
    } catch {
      this._emitStatus('Up to date', 'ok');
    }
  }
}
