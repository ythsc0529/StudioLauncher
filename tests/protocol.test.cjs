'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const root = path.resolve(__dirname, '..');
const localRequire = createRequire(path.join(root, 'main.cjs'));
const { fileResponse } = require('../lib/protocol-response.cjs');

test('media responses handle open, suffix, clamped, invalid and empty ranges', async t => {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'uptoyou-ranges-'));
    t.after(() => fs.rm(directory, { recursive: true, force: true }));
    const file = path.join(directory, 'fixture.mp3');
    await fs.writeFile(file, '0123456789');
    let fetches = 0;
    const fetchFile = async (_url, options) => {
        fetches++;
        const match = options?.headers.Range.match(/^bytes=(\d+)-(\d+)$/);
        const body = match ? '0123456789'.slice(Number(match[1]), Number(match[2]) + 1) : '0123456789';
        return new Response(body, { headers: { 'Content-Type': 'audio/mpeg' } });
    };
    for (const [range, status, body, contentRange] of [
        [null, 200, '0123456789', null], ['bytes=0-3', 206, '0123', 'bytes 0-3/10'],
        ['bytes=7-', 206, '789', 'bytes 7-9/10'], ['bytes=-3', 206, '789', 'bytes 7-9/10'],
        ['bytes=8-50', 206, '89', 'bytes 8-9/10'], ['bytes=-50', 206, '0123456789', 'bytes 0-9/10']
    ]) {
        const response = await fileResponse(file, { headers: new Headers(range ? { Range: range } : {}) }, fetchFile);
        assert.equal(response.status, status);
        assert.equal(response.headers.get('content-range'), contentRange);
        assert.equal(response.headers.get('content-length'), String(body.length));
        assert.equal(await response.text(), body);
    }
    const previous = fetches;
    for (const range of ['bytes=10-', 'bytes=8-3', 'bytes=-0', 'bytes=-', 'bytes=1-2,4-5', 'nope', 'bytes=9007199254740992-']) {
        const response = await fileResponse(file, { headers: new Headers({ Range: range }) }, fetchFile);
        assert.equal(response.status, 416);
        assert.equal(response.headers.get('content-range'), 'bytes */10');
        assert.equal(await response.text(), '');
    }
    await fs.writeFile(file, '');
    assert.equal((await fileResponse(file, { headers: new Headers({ Range: 'bytes=0-' }) }, fetchFile)).status, 416);
    assert.equal(fetches, previous);
});

test('desktop protocol enables streamed audio, preserves ranges, and permits only the pinned PeerJS script', async t => {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'uptoyou-protocol-'));
    t.after(() => fs.rm(directory, { recursive: true, force: true }));
    await fs.mkdir(path.join(directory, 'audio/Music'), { recursive: true });
    await fs.writeFile(path.join(directory, 'audio/Music/Neon Shuffle.mp3'), Buffer.alloc(50));
    let handler, schemes, ready;
    const started = new Promise(resolve => { ready = resolve; });
    const requests = [];
    const updater = new EventEmitter();
    updater.checkForUpdates = async () => { updater.emit('update-not-available'); ready(); return {}; };
    class Window extends EventEmitter {
        constructor() { super(); this.webContents = new EventEmitter(); Object.assign(this.webContents, { send() {}, setWindowOpenHandler() {} }); }
        async loadURL() {} isDestroyed() { return false; } show() {}
    }
    class Manager extends EventEmitter {
        async installed() { return { files: [{ path: 'audio/Music/Neon Shuffle.mp3' }] }; }
        versionRoot() { return directory; } pause() {}
    }
    const app = new EventEmitter();
    Object.assign(app, { isPackaged: true, requestSingleInstanceLock: () => true, whenReady: () => Promise.resolve(), getPath: () => directory, getVersion: () => 'fixture', quit() {} });
    require('./window-fixture.cjs').addWindowGeometry(Window);
    const electron = {
        screen: require('./window-fixture.cjs').screen, app, BrowserWindow: Window, protocol: { registerSchemesAsPrivileged(value) { schemes = value; } },
        session: { fromPartition: () => ({ setPermissionRequestHandler() {}, setPermissionCheckHandler() {}, protocol: { handle(_scheme, fn) { handler = fn; } } }) },
        ipcMain: { handle() {} }, dialog: { showErrorBox: (...args) => assert.fail(args.join(' ')) }, shell: {},
        net: { fetch: async (url, options) => { requests.push({ url, options }); return new Response('mp3', { status: 206, headers: { 'Content-Type': 'audio/mpeg', 'Content-Range': 'bytes 10-12/50', 'Content-Length': '3' } }); } }
    };
    vm.runInNewContext(await fs.readFile(path.join(root, 'main.cjs'), 'utf8'), {
        require: name => name === 'electron' ? electron : name === 'electron-updater' ? { autoUpdater: updater } : name === './lib/install-manager.cjs' ? { InstallManager: Manager } : name === './lib/catalog.cjs' ? { loadCatalog: async () => [] } : localRequire(name),
        __dirname: root, process: { env: {}, resourcesPath: directory }, URL, Response, Headers, setTimeout: () => 0, clearTimeout() {}
    });
    await started;
    const privileges = schemes[0].privileges;
    assert.equal(privileges.stream, true);
    assert.notEqual(privileges.bypassCSP, true);
    const request = (url, method = 'GET', headers = {}) => handler({ url, method, headers: new Headers(headers) });
    const response = await request('neoncard://studio/games/neoncard/audio/Music/Neon%20Shuffle.mp3', 'GET', { Range: 'bytes=10-12', Authorization: 'fixture-must-not-forward' });
    assert.equal(response.status, 206);
    assert.equal(response.headers.get('content-type'), 'audio/mpeg');
    assert.equal(response.headers.get('content-range'), 'bytes 10-12/50');
    assert.equal(response.headers.get('content-length'), '3');
    assert.equal(await response.text(), 'mp3');
    assert.deepEqual(JSON.parse(JSON.stringify(requests[0].options)), { headers: { Range: 'bytes=10-12' } });
    const policy = response.headers.get('content-security-policy');
    const scriptSources = policy.match(/script-src ([^;]+)/)[1].split(' ');
    assert.ok(scriptSources.includes('https://unpkg.com/peerjs@1.5.2/dist/peerjs.min.js'));
    assert.ok(!scriptSources.includes('https:') && !scriptSources.includes('*') && !scriptSources.includes('https://unpkg.com'));
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    await request('neoncard://studio/games/neoncard/audio/Music/Neon%20Shuffle.mp3');
    assert.equal(requests[1].options, undefined);
    for (const [url, method, status] of [
        ['neoncard://elsewhere/ui/index.html', 'GET', 403],
        ['neoncard://studio/index.html', 'POST', 403],
        ['neoncard://studio/games/neoncard/private.txt', 'GET', 404],
        ['neoncard://studio/games/neoncard/..%5csecret', 'GET', 404]
    ]) assert.equal((await request(url, method)).status, status);
    assert.equal(requests.length, 2, 'rejected routes never access the filesystem');
});
