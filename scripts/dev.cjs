'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { buildGame } = require('./build-game.cjs');
const { inside } = require('../lib/paths.cjs');
const { prepareRuntime } = require('./prepare-runtime.cjs');
(async () => {
    await prepareRuntime();
    const index = process.argv.indexOf('--source');
    const source = index >= 0 ? process.argv[index + 1] : process.env.NEONCARD_SOURCE;
    const feedIndex=process.argv.indexOf('--game-feed');
    const gameFeed=feedIndex>=0?process.argv[feedIndex+1]:null;
    if (!source && !gameFeed) {
        const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
        const child = spawn(require('electron'), [path.resolve(__dirname, '..')], { env, stdio: 'inherit', windowsHide: true });
        child.on('exit', code => process.exitCode = code || 0);
        return;
    }
    if(!gameFeed)await buildGame(source);
    const feed = gameFeed?path.resolve(gameFeed):path.resolve(__dirname, '../artifacts/feed');
    require('../lib/catalog.cjs').validateCatalog(JSON.parse(fs.readFileSync(path.join(feed,'catalog.json'),'utf8')),'http://127.0.0.1/catalog.json',true);
    const server = http.createServer((req, res) => {
        try {
            const file = inside(feed, decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname.slice(1)));
            const stat = fs.statSync(file);
            res.setHeader('Cache-Control', 'no-store');
            res.setHeader('Content-Length', stat.size);
            fs.createReadStream(file).pipe(res);
        } catch { res.writeHead(404); res.end(); }
    });
    server.listen(0, '127.0.0.1', () => {
        const env = { ...process.env, STUDIO_DEV_FEED: `http://127.0.0.1:${server.address().port}/catalog.json` };
        delete env.ELECTRON_RUN_AS_NODE;
        const child = spawn(require('electron'), [path.resolve(__dirname, '..')], { env, stdio: 'inherit', windowsHide: true });
        child.on('exit', code => { server.close(); process.exitCode = code || 0; });
        child.on('error', error => { console.error(error.message); server.close(); });
    });
})().catch(error => { console.error(error.message); process.exitCode = 1; });
