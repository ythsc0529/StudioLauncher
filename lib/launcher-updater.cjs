'use strict';
const { EventEmitter } = require('node:events');

class LauncherUpdater extends EventEmitter {
    constructor(updater, enabled = true) {
        super();
        this.updater = updater;
        this.enabled = enabled;
        this.requiredVersion = null;
        this.pending = null;
        this.state = { phase: enabled ? 'checking' : 'development' };
        if (!enabled) return;
        updater.autoDownload = true;
        updater.autoInstallOnAppQuit = false;
        updater.allowDowngrade = false;
        updater.allowPrerelease = false;
        updater.on('checking-for-update', () => this.set({ phase: 'checking' }));
        updater.on('update-available', info => {
            if (!/^\d+\.\d+\.\d+$/.test(info.version)) return this.fail();
            this.requiredVersion = info.version;
            this.set({ phase: 'downloading', version: info.version, percent: 0 });
        });
        updater.on('update-not-available', () => {
            // A retry cannot forget an update already confirmed during this launch.
            if (this.requiredVersion) this.fail();
            else this.set({ phase: 'current' });
        });
        updater.on('download-progress', progress => {
            if (this.state.phase !== 'downloading') return;
            const percent = Number.isFinite(progress.percent) ? Math.max(0, Math.min(100, progress.percent)) : 0;
            this.set({ ...this.state, percent });
        });
        updater.on('update-downloaded', info => {
            if (!this.requiredVersion || info.version !== this.requiredVersion) return this.fail();
            this.set({ phase: 'downloaded', version: info.version, percent: 100 });
        });
        updater.on('error', () => this.fail());
    }
    snapshot() {
        return { ...this.state, required: !!this.requiredVersion, version: this.requiredVersion || this.state.version,
            blocking: this.enabled && this.state.phase !== 'current' };
    }
    set(state) { this.state = state; this.emit('change', this.snapshot()); }
    fail() {
        this.set({ phase: 'error', message: this.requiredVersion
            ? '新版啟動器尚未完成更新。請確認網路後重試，更新完成才能繼續。'
            : '無法確認啟動器版本。請確認網路後重試，確認完成才能繼續。' });
    }
    assertCurrent() {
        if (this.snapshot().blocking) throw new Error(this.requiredVersion ? '請先完成啟動器更新，再繼續操作。' : '請先完成啟動器版本檢查，再繼續操作。');
    }
    async check() {
        if (!this.enabled) return this.snapshot();
        if (this.pending) return this.pending;
        if (['downloading', 'downloaded', 'installing'].includes(this.state.phase)) return this.snapshot();
        this.set({ phase: 'checking' });
        this.pending = (async () => {
            try {
                const result = await this.updater.checkForUpdates();
                if (!result || this.state.phase === 'checking') this.fail();
                if (result?.downloadPromise) {
                    // electron-updater's download runs after checkForUpdates resolves.
                    void result.downloadPromise.catch(() => this.fail());
                }
            } catch { this.fail(); }
            return this.snapshot();
        })();
        try { return await this.pending; } finally { this.pending = null; }
    }
    install({ running = false, downloading = false } = {}) {
        if (this.state.phase === 'installing') return this.snapshot();
        if (this.state.phase !== 'downloaded') throw new Error('啟動器更新尚未下載完成。');
        if (running || downloading) throw new Error('請先關閉遊戲並等待下載暫停，再安裝啟動器更新。');
        this.set({ phase: 'installing', version: this.requiredVersion, percent: 100 });
        try { this.updater.quitAndInstall(true, true); }
        catch { this.fail(); }
        return this.snapshot();
    }
}
module.exports = { LauncherUpdater };
