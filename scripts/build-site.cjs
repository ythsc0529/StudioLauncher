'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { prepareRuntime } = require('./prepare-runtime.cjs');
const { buildGame } = require('./build-game.cjs');
const root = path.resolve(__dirname, '..');
async function buildSite(source, gameFeed) {
    await prepareRuntime();
    const config = JSON.parse(await fs.readFile(path.join(root, 'config/distribution.json'), 'utf8'));
    if (!source && !gameFeed) {
        if (!/^[a-f0-9]{40}$/.test(config.gameSourceCommit || '')) throw new Error('尚未設定遊戲來源提交，請明確指定 --source。');
        const parent = path.join(root, 'artifacts/source');
        await fs.mkdir(parent, { recursive: true });
        source = await fs.mkdtemp(path.join(parent, 'neoncard-'));
        const run = args => execFileSync('git', args, { cwd: source, stdio: 'inherit', windowsHide: true });
        run(['init']);
        run(['remote', 'add', 'origin', config.gameSourceRepository]);
        run(['fetch', '--depth', '1', 'origin', config.gameSourceCommit]);
        run(['checkout', '--detach', 'FETCH_HEAD']);
    }
    const feedSource=gameFeed?path.resolve(gameFeed):path.join(root,'artifacts/feed');
    const catalog=gameFeed?JSON.parse(await fs.readFile(path.join(feedSource,'catalog.json'),'utf8')):await buildGame(source);
    require('../lib/catalog.cjs').validateCatalog(catalog,config.gameCatalogUrl);
    const catalogName=path.basename(new URL(config.gameCatalogUrl).pathname);
    if(catalogName==='catalog-v2.json' && catalog.games.some(game=>game.format!=='win-exe-v1'))throw Error('EXE 發布請使用 --game-feed 指定已簽章的遊戲包');
    const site = path.join(root, 'artifacts/site');
    // This absolute target is a generated child of artifacts, never a source folder.
    if (!site.startsWith(path.join(root, 'artifacts') + path.sep)) throw new Error('輸出路徑不安全');
    await fs.rm(site, { recursive: true, force: true });
    await fs.mkdir(site, { recursive: true });
    await fs.cp(path.join(root, 'artifacts/web'), site, { recursive: true });
    // Publish only files in this catalog; old staging files cannot leak into the site.
    const feed = path.join(site, 'desktop-releases');
    await fs.mkdir(feed, { recursive: true });
    await fs.copyFile(path.join(feedSource, 'catalog.json'), path.join(feed, catalogName));
    for (const game of catalog.games) for (const entry of game.files) {
        const relative = decodeURIComponent(entry.url);
        const destination = path.join(feed, relative);
        await fs.mkdir(path.dirname(destination), { recursive: true });
        await fs.copyFile(require('../lib/paths.cjs').inside(feedSource,relative), destination);
    }
    const version = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8')).version;
    // Installer distribution belongs to the future official website.
    // This site publishes authentication callbacks and the game feed only.
    await fs.copyFile(path.join(root, 'web/_headers'), path.join(site, '_headers'));
    console.log('下載站已準備：啟動器 ' + version + '，霓虹牌 ' + catalog.games[0].version + '。');
}
if (require.main === module) {
    const index = process.argv.indexOf('--source');
    buildSite(index >= 0 ? process.argv[index + 1] : process.env.NEONCARD_SOURCE,process.argv.includes('--game-feed')?process.argv[process.argv.indexOf('--game-feed')+1]:undefined).catch(error => { console.error(error.message); process.exitCode = 1; });
}
module.exports = { buildSite };
