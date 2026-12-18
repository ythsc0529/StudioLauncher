'use strict';
const { normalize: normalizeHistory } = require('../ui/release-history.js');
const { assertCatalogSignature } = require('./package-security.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { safeRelative, transportURL } = require('./paths.cjs');

function validateCatalog(raw, source, development = false) {
    const base = transportURL(source, development);
    if (raw?.schema !== 1 || !Array.isArray(raw.games) || raw.games.length > 30) throw new Error('遊戲目錄格式錯誤');
    const seen = new Set();
    return raw.games.map(game => {
        if (!/^[a-z][a-z0-9-]{0,40}$/.test(game.id) || seen.has(game.id)) throw new Error('遊戲識別碼錯誤');
        seen.add(game.id);
        if (!/^\d+\.\d+\.\d+$/.test(game.version) || !Array.isArray(game.files) || !game.files.length || game.files.length > 12000) throw new Error('遊戲版本格式錯誤');
        const files = new Set();
        const checked = game.files.map(file => {
            const relative = safeRelative(file.path);
            if (files.has(relative.toLowerCase()) || !Number.isSafeInteger(file.size) || file.size < 0 || file.size > 500 * 1024 * 1024 || !/^[a-f0-9]{64}$/.test(file.sha256)) throw new Error('遊戲檔案資訊錯誤');
            files.add(relative.toLowerCase());
            const url = transportURL(new URL(file.url, base).href, development);
            if (url.origin !== base.origin || !url.pathname.startsWith(new URL('.', base).pathname)) throw new Error('資源來源超出更新站');
            return { path: relative, size: file.size, sha256: file.sha256, url: url.href };
        });
        if(game.format && !['web-v1','win-exe-v1'].includes(game.format)) throw new Error('不支援的遊戲套件格式');
        if(game.format==='win-exe-v1') assertCatalogSignature(game,fs.readFileSync(path.join(__dirname,'../config/game-package-public.pem'),'utf8'));
        const entry = safeRelative(game.entry || 'index.html');
        if (!files.has(entry.toLowerCase())) throw new Error('遊戲缺少啟動頁');
        const size = checked.reduce((total, file) => total + file.size, 0);
        if (size > 2 * 1024 ** 3) throw new Error('遊戲套件超出大小限制');
        return { id: game.id, title: String(game.title || game.id).slice(0, 80), version: game.version, entry, notes: (Array.isArray(game.notes) ? game.notes : []).map(n => String(n).slice(0, 500)).slice(0, 30), history: normalizeHistory(game.history), announcement:normalizeHistory([{...game.announcement,version:game.version,date:'2000-01-01',notes:game.notes}]).map(({date,version,notes,...announcement})=>announcement)[0], format:game.format||'web-v1', signedManifest:game.signedManifest, files: checked, size };
    });
}
async function loadCatalog(source, development = false) {
    transportURL(source, development);
    const response = await fetch(source, { signal: AbortSignal.timeout(20000), redirect: 'error', cache: 'no-store' });
    if (!response.ok) throw new Error(`更新站尚未就緒（HTTP ${response.status}）`);
    const data = await response.text();
    if (Buffer.byteLength(data) > 8 * 1024 * 1024) throw new Error('目錄過大');
    return validateCatalog(JSON.parse(data), source, development);
}
module.exports = { validateCatalog, loadCatalog };
