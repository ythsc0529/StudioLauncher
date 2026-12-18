const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const localRequire = createRequire(path.resolve(__dirname, '../main.cjs'));

test('game starts fullscreen and its exit IPC returns to launcher even during update checks', async t => {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'uptoyou-game-window-'));
    t.after(() => fs.rm(directory, { recursive: true, force: true }));
    const gameRoot=path.join(directory,'game');await fs.mkdir(gameRoot);
    await fs.writeFile(path.join(gameRoot,'index.html'),'<!doctype html>');
    const expected={id:'neoncard',version:'2.8.13',entry:'index.html',files:[{path:'index.html',size:15,sha256:require('node:crypto').createHash('sha256').update('<!doctype html>').digest('hex')}]};
    let started;
    const ready = new Promise(resolve => { started = resolve; });
    const updater = new EventEmitter();
    updater.checkForUpdates = async () => { updater.emit('update-not-available'); started(); return {}; };
    const ipc = new Map(), windows = [];
    class FakeWindow extends EventEmitter {
        constructor(options) {
            super(); this.options = options; this.destroyed = false; this.shown = 0; this.focused = 0; windows.push(this);
            this.webContents = new EventEmitter();
            Object.assign(this.webContents, { id: windows.length, mainFrame: { url: '' }, send() {}, setWindowOpenHandler() {} });
        }
        isDestroyed() { return this.destroyed; }
        show() { this.shown++; } focus() { this.focused++; } hide() {}
        async loadURL(url) { this.webContents.mainFrame.url = url; }
        close() { this.destroyed = true; this.emit('closed'); }
    }
    class FakeManager extends EventEmitter {
        constructor(){super();this.root=directory;}
        async installed() { return { id: 'neoncard', version: '2.8.13', entry: 'index.html' }; }
        async activate() {} versionRoot() { return gameRoot; } pause() {}
    }
    const app = new EventEmitter();
    Object.assign(app, { isPackaged: true, requestSingleInstanceLock: () => true, quit() { assert.fail('exit must not quit launcher'); }, whenReady: () => Promise.resolve(), getPath: () => directory, getVersion: () => '0.1.4' });
    require('./window-fixture.cjs').addWindowGeometry(FakeWindow);
    const electron = { screen: require('./window-fixture.cjs').screen, app, BrowserWindow: FakeWindow, protocol: { registerSchemesAsPrivileged() {} }, session: { fromPartition: () => ({ setPermissionRequestHandler() {}, setPermissionCheckHandler() {}, protocol: { handle() {} } }) }, ipcMain: { handle: (name, fn) => ipc.set(name, fn) }, dialog: { showErrorBox: (...args) => assert.fail(args.join(' ')) }, shell: {}, net: {} };
    vm.runInNewContext(await fs.readFile(path.resolve(__dirname, '../main.cjs'), 'utf8'), {
        require: name => name === 'electron' ? electron : name === 'electron-updater' ? { autoUpdater: updater } : name === './lib/install-manager.cjs' ? { InstallManager: FakeManager } : name === './lib/catalog.cjs' ? { loadCatalog: async () => [expected] } : localRequire(name),
        __dirname: path.resolve(__dirname, '..'), process: { env: {}, resourcesPath: directory }, URL, Response, Headers, setTimeout: () => 0, clearTimeout() {}
    });
    await ready;
    const launcher = windows[0];
    const event = window => ({ sender: window.webContents, senderFrame: window.webContents.mainFrame });
    assert.equal(launcher.options.fullscreen, false);
    assert.equal(launcher.options.useContentSize, true);
    assert.equal(launcher.options.width, 1920);
    assert.equal(launcher.options.height, 1080);
    assert.equal(launcher.listenerCount('will-resize'), 1);
    assert.deepEqual(launcher.contentSize, [1712, 963]);
    await ipc.get('studio:launch')(event(launcher), 'neoncard');
    const game = windows[1];
    assert.equal(game.options.fullscreen, true);
    assert.equal(game.webContents.mainFrame.url, 'neoncard://studio/intro.html');
    assert.equal(game.options.webPreferences.partition, launcher.options.webPreferences.partition);
    await ipc.get('studio:launch')(event(launcher), 'neoncard');
    assert.equal(windows.length, 2, 'repeat launch reuses the game');
    await assert.rejects(ipc.get('studio:quit-game')(event(launcher)), /此視窗/);
    await assert.rejects(ipc.get('studio:quit-game')({ sender: game.webContents, senderFrame: { url: 'neoncard://studio/games/neoncard/index.html' } }), /無效/);
    game.webContents.mainFrame.url = 'https://example.com/';
    await assert.rejects(ipc.get('studio:quit-game')(event(game)), /無效/);
    game.webContents.mainFrame.url = 'neoncard://studio/games/neoncard/index.html';
    updater.emit('checking-for-update');
    await assert.rejects(ipc.get('studio:launch')(event(launcher), 'neoncard'), /啟動器/);
    await ipc.get('studio:quit-game')(event(game));
    await new Promise(setImmediate);
    assert.equal(game.destroyed, true);
    assert.ok(launcher.shown > 0 && launcher.focused > 0);
    assert.equal((await ipc.get('studio:state')(event(launcher))).running, false);
    await assert.rejects(ipc.get('studio:quit-game')(event(game)), /此視窗/);
});

test('preload exposes quitGame only through the dedicated IPC channel', async () => {
    let bridge; const channels = [];
    vm.runInNewContext(await fs.readFile(path.resolve(__dirname, '../preload.cjs'), 'utf8'), { require: () => ({ contextBridge: { exposeInMainWorld(name, value) { assert.equal(name, 'DesktopBridge'); bridge = value; } }, ipcRenderer: { invoke: async channel => channels.push(channel) } }) });
    await bridge.quitGame();
    assert.deepEqual(channels, ['studio:quit-game']);
});
