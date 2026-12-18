'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const releaseHistory = require('../ui/release-history.js');
const { hashFile } = require('../lib/install-manager.cjs');
const output = path.resolve(__dirname, '../artifacts');
const assetDirs = ['css', 'js', 'pic', 'hao_pic', 'item_pic', 'race_pic', 'logo', 'audio'];
const htmlFiles = ['index', 'balance', 'game', 'characters', 'missions', 'pass', 'player', 'privacy', 'profile', 'redeem', 'shop', 'story_menu', 'story_runner', 'strategy', 'team', 'treasure', 'trial'].map(name => name + '.html');
async function walk(root, directory) {
    const entries = await fs.readdir(path.join(root, directory), { withFileTypes: true });
    const all = [];
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
        const relative = directory + '/' + entry.name;
        if (entry.isDirectory()) all.push(...await walk(root, relative));
        else if (entry.isFile() && !/\.(?:map|log|bak|tmp)$/i.test(entry.name)) all.push(relative);
    }
    return all;
}
async function buildGame(sourceRoot) {
    if (!sourceRoot) throw new Error('請以 --source 或 NEONCARD_SOURCE 指定霓虹牌來源目錄；啟動器本身不包含遊戲來源。');
    const root = path.resolve(sourceRoot);
    const version = JSON.parse(await fs.readFile(path.join(root, 'version.json'), 'utf8'));
    if (!/^\d+\.\d+\.\d+$/.test(version.version)) throw new Error('無效的遊戲版號');
    const files = [...htmlFiles, 'manifest.json'];
    for (const directory of assetDirs) files.push(...await walk(root, directory));
    const packageRoot = path.join(output, 'feed/neoncard', version.version);
    const entries = [];
    for (const file of files) {
        const source = path.join(root, file);
        const target = path.join(packageRoot, file);
        await fs.mkdir(path.dirname(target), { recursive: true });
        await fs.copyFile(source, target);
        entries.push({ path: file, size: (await fs.stat(target)).size, sha256: await hashFile(target), url: `neoncard/${version.version}/${file.split('/').map(encodeURIComponent).join('/')}` });
    }
    const catalog = { schema: 1, games: [{ id: 'neoncard', title: '霓虹牌', version: version.version, entry: 'index.html', notes: version.notes || [], history: releaseHistory.normalize(releaseHistory.releases).filter(item=>releaseHistory.compareVersions(item.version,version.version)<=0), files: entries }] };
    await fs.writeFile(path.join(output, 'feed/catalog.json'), JSON.stringify(catalog));
    console.log(`遊戲下載包 ${version.version}: ${entries.length} 個檔案，${(entries.reduce((n, f) => n + f.size, 0) / 1024 ** 2).toFixed(1)} MiB`);
    return catalog;
}
if (require.main === module) {
    const index = process.argv.indexOf('--source');
    buildGame(index >= 0 ? process.argv[index + 1] : process.env.NEONCARD_SOURCE).catch(error => { console.error(error.message); process.exitCode = 1; });
}
module.exports = { buildGame };
