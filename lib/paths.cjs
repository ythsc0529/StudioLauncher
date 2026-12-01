'use strict';
const path = require('node:path');
const fs = require('node:fs/promises');

function safeRelative(value) {
    if (typeof value !== 'string' || !value || value.length > 240 || /[\\:%\x00-\x1f?#]/.test(value)) throw new Error('不安全的資源路徑');
    const parts = value.split('/');
    if (parts.some(p => !p || p === '.' || p === '..' || /[. ]$/.test(p) || /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(p))) throw new Error('不安全的資源路徑');
    return parts.join('/');
}
function inside(root, relative) {
    const target = path.resolve(root, safeRelative(relative));
    if (!target.startsWith(path.resolve(root) + path.sep)) throw new Error('資源超出安裝目錄');
    return target;
}
function transportURL(value, development = false) {
    const url = new URL(value);
    if (url.username || url.password || url.hash || !(url.protocol === 'https:' || development && url.protocol === 'http:' && url.hostname === '127.0.0.1')) throw new Error('下載來源必須使用 HTTPS');
    return url;
}
async function writeJSON(file, data) {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const temp = file + '.tmp';
    await fs.writeFile(temp, JSON.stringify(data, null, 2));
    await fs.rename(temp, file);
}
module.exports = { safeRelative, inside, transportURL, writeJSON };
