const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const crypto = require('node:crypto');
const vm = require('node:vm');
const { validateCatalog } = require('../lib/catalog.cjs');
const { inside, safeRelative } = require('../lib/paths.cjs');
const { InstallManager } = require('../lib/install-manager.cjs');
const { browserLogin } = require('../lib/oauth.cjs');
const sha = text => crypto.createHash('sha256').update(text).digest('hex');
const entry = (text, url = 'https://example.test/feed/index.html') => ({ path: 'index.html', size: Buffer.byteLength(text), sha256: sha(text), url });
const game = (text, url, version = '1.0.0') => ({ id: 'neoncard', title: '霓虹牌', version, entry: 'index.html', notes: [], size: Buffer.byteLength(text), files: [entry(text, url)] });
async function temp(t) { const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'neoncard-desktop-')); t.after(() => fs.rm(directory, { recursive: true, force: true })); return directory; }
async function server(t, handler) { const s = http.createServer(handler); await new Promise(resolve => s.listen(0, '127.0.0.1', resolve)); t.after(() => new Promise(resolve => { s.closeAllConnections(); s.close(resolve); })); return `http://127.0.0.1:${s.address().port}/`; }

test('desktop paths reject traversal, Windows device names, alternate streams and encoded paths', () => {
    for (const value of ['../outside', '/absolute', 'a\\b', 'file:stream', 'a//b', 'a/%2e', 'a/..', 'con.html', 'NUL', 'a.']) assert.throws(() => safeRelative(value));
    assert.equal(inside(path.resolve('library'), 'pic/卡牌.png'), path.resolve('library', 'pic/卡牌.png'));
});
test('catalog accepts only hashed files within its HTTPS update directory', () => {
    const source = 'https://example.test/feed/catalog.json';
    const raw = { schema: 1, games: [game('hello')] };
    assert.equal(validateCatalog(raw, source)[0].size, 5);
    for (const url of ['http://example.test/feed/x', 'https://other.test/feed/x', 'https://example.test/outside/x']) assert.throws(() => validateCatalog({ schema: 1, games: [game('hello', url)] }, source));
    const duplicate = game('hello'); duplicate.files.push({ ...duplicate.files[0], path: 'INDEX.HTML' });
    assert.throws(() => validateCatalog({ schema: 1, games: [duplicate] }, source));
});
test('installation verifies content and failed updates preserve the installed version', async t => {
    const root = await temp(t);
    let content = 'first';
    const url = await server(t, (_req, res) => res.end(content));
    const manager = new InstallManager(root);
    await manager.install(game(content, url));
    assert.equal((await manager.installed('neoncard')).version, '1.0.0');
    content = 'corrupt';
    await assert.rejects(manager.install(game('second', url, '1.0.1')), /驗證|大小/);
    assert.equal((await manager.installed('neoncard')).version, '1.0.0');
    assert.equal(await fs.readFile(path.join(root, 'neoncard/versions/1.0.0/index.html'), 'utf8'), 'first');
    assert.deepEqual(await manager.verify('neoncard'), []);
});
test('updates downloaded during a game wait for activation, then use the new version', async t => {
    const root = await temp(t); let content = 'first';
    const url = await server(t, (_req, res) => res.end(content));
    const manager = new InstallManager(root);
    await manager.install(game(content, url));
    content = 'second';
    await manager.install(game(content, url, '1.0.1'), { running: true });
    assert.equal(manager.progress.phase, 'pending');
    assert.equal((await manager.installed('neoncard')).version, '1.0.0');
    await Promise.all([manager.activate('neoncard'), manager.activate('neoncard')]);
    assert.equal((await manager.installed('neoncard')).version, '1.0.1');
    await assert.rejects(manager.install(game(content, url, '1.0.1'), { running: true }), /關閉/);
});
test('download resume uses Range and validates the completed file', async t => {
    const root = await temp(t), content = 'first-second-third'; let range;
    const url = await server(t, (req, res) => { range = req.headers.range; res.writeHead(206, { 'Content-Range': `bytes 6-${content.length - 1}/${content.length}` }); res.end(content.slice(6)); });
    const stage = path.join(root, 'neoncard/staging/1.0.0'); await fs.mkdir(stage, { recursive: true }); await fs.writeFile(path.join(stage, 'index.html.part'), content.slice(0, 6));
    const manager = new InstallManager(root); await manager.install(game(content, url));
    assert.equal(range, 'bytes=6-'); assert.deepEqual(await manager.verify('neoncard'), []);
});
test('download locks before its first await and activates if the game closes while downloading', async t => {
    const root = await temp(t); let running = false;
    const url = await server(t, (_req, res) => { running = false; res.end('first'); });
    const manager = new InstallManager(root);
    const download = manager.install(game('first', url), { running: () => running });
    await assert.rejects(manager.install(game('first', url)), /另一項/);
    await download;
    running = true;
    const second = game('second', url, '1.0.1');
    second.files = [entry('first', url)]; second.size = 5;
    // Use changed content to force a request while the running window closes.
    await fs.writeFile(path.join(root, 'neoncard/versions/1.0.0/index.html'), 'wrong');
    await manager.install(second, { running: () => running });
    assert.equal((await manager.installed('neoncard')).version, '1.0.1');
    assert.equal(manager.progress.phase, 'ready');
});
test('pause waits for workers, preserves partial data and never activates an incomplete game', async t => {
    const root = await temp(t), content = 'abcdefghij'; let response;
    const url = await server(t, (_req, res) => { response = res; res.write(content.slice(0, 5)); });
    const manager = new InstallManager(root);
    let pauseRequested = false;
    manager.on('progress', p => { if (p.completed > 0 && !pauseRequested) { pauseRequested = true; manager.pause(); } });
    await manager.install(game(content, url)); response.destroy();
    assert.equal(manager.controller, null); assert.equal(manager.progress.phase, 'paused');
    assert.equal(await manager.installed('neoncard'), null);
    assert.equal((await fs.stat(path.join(root, 'neoncard/staging/1.0.0/index.html.part'))).size, 5);
});
test('repair detects corrupt files and replaces them without redownloading good files', async t => {
    const root = await temp(t); let calls = 0;
    const url = await server(t, (_req, res) => { calls++; res.end('first'); });
    const manager = new InstallManager(root); await manager.install(game('first', url));
    await fs.writeFile(path.join(root, 'neoncard/versions/1.0.0/index.html'), 'wrong');
    assert.deepEqual(await manager.verify('neoncard'), ['index.html']);
    await manager.install(game('first', url));
    assert.deepEqual(await manager.verify('neoncard'), []); assert.equal(calls, 1);
    assert.match((await manager.installed('neoncard')).directory, /^1\.0\.0-[a-f0-9]{12}$/);
    assert.equal(await fs.readFile(path.join(root, 'neoncard/versions/1.0.0/index.html'), 'utf8'), 'wrong', 'repair switches to an immutable new directory instead of overwriting the old installation');
});

test('browser login rejects wrong origins and states, then accepts one valid credential', async t => {
    let redirect; const opened = new Promise(resolve => redirect = resolve);
    const flow = browserLogin({ loginURL: 'https://example.test/desktop-login.html', open: redirect, timeout: 10000 }); t.after(flow.cancel);
    const url = new URL(await opened); const params = new URLSearchParams(url.hash.slice(1)); const callback = params.get('callback');
    const send = (origin, state) => fetch(callback, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ state, idToken: 'x'.repeat(110) }) });
    assert.equal((await send('https://evil.test', params.get('state'))).status, 403);
    assert.equal((await send('https://example.test', 'bad-state')).status, 403);
    assert.equal((await send('https://example.test', params.get('state'))).status, 200);
    assert.equal((await flow.result).idToken.length, 110);
});
test('browser login cancels and times out without returning a credential', async () => {
    const cancelled = browserLogin({ loginURL: 'https://example.test/login', open() {}, timeout: 5000 });
    cancelled.cancel(); await assert.rejects(cancelled.result, /取消/);
    const expired = browserLogin({ loginURL: 'https://example.test/login', open() {}, timeout: 20 });
    await assert.rejects(expired.result, /逾時/);
});
