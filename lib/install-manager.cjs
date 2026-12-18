'use strict';
const packageFS = require('./package-filesystem.cjs');
const fs = packageFS.promises;
const { createReadStream, constants } = packageFS;
const path = require('node:path');
const crypto = require('node:crypto');
const { EventEmitter } = require('node:events');
const { downloadResponse } = require('./download-http.cjs');
const { inside, writeJSON } = require('./paths.cjs');

async function hashFile(file) {
    const hash = crypto.createHash('sha256');
    for await (const chunk of createReadStream(file)) hash.update(chunk);
    return hash.digest('hex');
}
async function valid(file, entry) {
    try { return (await fs.stat(file)).size === entry.size && await hashFile(file) === entry.sha256; } catch { return false; }
}
class InstallManager extends EventEmitter {
    constructor(root) { super(); this.root = root; this.controller = null; this.progress = null; }
    async installed(id) {
        try { const data = JSON.parse(await fs.readFile(inside(this.root, `${id}/installed.json`), 'utf8')); return data.id === id && /^\d+\.\d+\.\d+$/.test(data.version) ? data : null; } catch { return null; }
    }
    versionRoot(game) {
        const directory = game.directory || game.version;
        if (!new RegExp('^' + game.version.replaceAll('.', '\\.') + '(?:-[a-f0-9]{12})?$').test(directory)) throw new Error('版本目錄錯誤');
        return inside(this.root, `${game.id}/versions/${directory}`);
    }
    async install(game, { running = false } = {}) {
        if (this.controller) throw new Error('另一項下載仍在進行');
        this.controller = new AbortController();
        const isRunning = typeof running === 'function' ? running : () => running;
        const current = await this.installed(game.id);
        // Never modify the active version while its window is running, including repair.
        if (isRunning() && current?.version === game.version) { this.controller = null; throw new Error('請先關閉遊戲再修復'); }
        const signal = this.controller.signal;
        const stage = inside(this.root, `${game.id}/staging/${game.version}`);
        this.progress = { id: game.id, version: game.version, phase: 'downloading', completed: 0, total: game.size, speed: 0, file: '' };
        let completed = 0;
        const started = Date.now();
        const emit = (bytes, file) => {
            completed += bytes;
            this.progress = { ...this.progress, completed, speed: Math.round(completed / Math.max(1, (Date.now() - started) / 1000)), file };
            this.emit('progress', this.progress);
        };
        try {
            await fs.mkdir(stage, { recursive: true });
            const capacity = await fs.statfs(stage);
            if (capacity.bavail * capacity.bsize < game.size + 50 * 1024 ** 2) throw new Error('安裝磁碟空間不足');
            let cursor = 0;
            const worker = async () => {
                while (cursor < game.files.length) {
                    signal.throwIfAborted();
                    const entry = game.files[cursor++];
                    const target = inside(stage, entry.path);
                    await fs.mkdir(path.dirname(target), { recursive: true });
                    if (await valid(target, entry)) { emit(entry.size, entry.path); continue; }
                    // Reuse matching files from the previous version without downloading again.
                    if (current) {
                        const old = inside(this.versionRoot(current), entry.path);
                        if (await valid(old, entry)) { await fs.copyFile(old, target, constants.COPYFILE_FICLONE); emit(entry.size, entry.path); continue; }
                    }
                    const partial = target + '.part';
                    let offset = await fs.stat(partial).then(s => s.size).catch(() => 0);
                    if (offset > entry.size) { await fs.truncate(partial, 0); offset = 0; }
                    if (offset === entry.size && await valid(partial, entry)) { await fs.rename(partial, target); emit(entry.size, entry.path); continue; }
                    if (offset === entry.size) { await fs.truncate(partial, 0); offset = 0; }
                    const response = await downloadResponse(entry.url, { headers: offset ? { Range: `bytes=${offset}-` } : {}, signal });
                    if (!response.ok || !response.body) throw new Error(`下載失敗（HTTP ${response.status}）`);
                    if (response.status === 206 && !response.headers.get('content-range')?.startsWith(`bytes ${offset}-`)) throw new Error('下載續傳範圍錯誤');
                    if (response.status !== 206) offset = 0;
                    const handle = await fs.open(partial, offset ? 'a' : 'w');
                    let received = offset;
                    emit(offset, entry.path);
                    try {
                        for await (const chunk of response.body) {
                            signal.throwIfAborted();
                            received += chunk.length;
                            if (received > entry.size) throw new Error('下載大小與目錄不符');
                            await handle.write(chunk);
                            emit(chunk.length, entry.path);
                        }
                    } finally { await handle.close(); }
                    if (!await valid(partial, entry)) { await fs.unlink(partial).catch(() => {}); throw new Error('檔案驗證失敗，請重試下載'); }
                    await fs.rename(partial, target);
                }
            };
            const workers = await Promise.allSettled(Array.from({ length: 4 }, () => worker().catch(error => { this.controller.abort(error); throw error; })));
            const failed = workers.find(result => result.status === 'rejected');
            if (failed) throw failed.reason;
            signal.throwIfAborted();
            this.progress.phase = 'verifying'; this.emit('progress', this.progress);
            // Only manifest-listed files enter the version directory. Stale staging files never ship.
            const directory = await fs.stat(this.versionRoot(game)).then(() => `${game.version}-${crypto.randomBytes(6).toString('hex')}`).catch(() => game.version);
            const final = this.versionRoot({ ...game, directory });
            const next = final + '.next';
            await fs.rm(next, { recursive: true, force: true });
            await fs.mkdir(next, { recursive: true });
            for (const entry of game.files) {
                const target = inside(next, entry.path);
                await fs.mkdir(path.dirname(target), { recursive: true });
                await fs.copyFile(inside(stage, entry.path), target);
            }
            await fs.rename(next, final);
            const receipt = { id: game.id, version: game.version, format:game.format||'web-v1', signedManifest:game.signedManifest, directory, entry: game.entry, files: game.files.map(({ path, size, sha256 }) => ({ path, size, sha256 })) };
            await writeJSON(inside(this.root, `${game.id}/pending.json`), receipt);
            const waitForGame = isRunning();
            if (!waitForGame) await this.activate(game.id);
            this.progress.phase = waitForGame ? 'pending' : 'ready'; this.emit('progress', this.progress);
            return receipt;
        } catch (error) {
            const paused = signal.aborted && signal.reason?.message === 'paused';
            this.progress.phase = paused ? 'paused' : 'error';
            this.progress.error = paused ? '' : error.message;
            this.emit('progress', this.progress);
            if (!paused) throw error;
            return null;
        } finally { this.controller = null; }
    }
    pause() { this.controller?.abort(new Error('paused')); }
    activate(id) {
        const work = (this.activation || Promise.resolve()).then(() => this.activatePending(id), () => this.activatePending(id));
        this.activation = work;
        return work.finally(() => { if (this.activation === work) this.activation = null; });
    }
    async activatePending(id) {
        const file = inside(this.root, `${id}/pending.json`);
        let pending;
        try { pending = JSON.parse(await fs.readFile(file, 'utf8')); } catch (error) { if (error.code === 'ENOENT') return; throw error; }
        if (pending.id !== id || !/^\d+\.\d+\.\d+$/.test(pending.version)) throw new Error('待安裝版本資訊錯誤');
        await writeJSON(inside(this.root, `${id}/installed.json`), pending);
        await fs.unlink(file);
        if (this.progress?.id === id && this.progress.version === pending.version && this.progress.phase === 'pending') this.progress.phase = 'ready';
    }
    async verify(id) {
        const game = await this.installed(id);
        if (!game) throw new Error('遊戲尚未安裝');
        const damaged = [];
        for (const file of game.files) if (!await valid(inside(this.versionRoot(game), file.path), file)) damaged.push(file.path);
        return damaged;
    }
    async uninstall(id) {
        if (this.controller) throw new Error('請先暫停下載');
        const target = inside(this.root, id);
        // inside() validates an absolute path beneath the user-selected library.
        await fs.rm(target, { recursive: true, force: true });
        this.progress = null;
    }
}
module.exports = { InstallManager, hashFile };
