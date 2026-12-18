const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const localRequire = createRequire(path.resolve(__dirname, '../main.cjs'));
test('the real main entry checks on every packaged startup and rejects bypasses through IPC', async t => {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'uptoyou-startup-'));
    t.after(() => fs.rm(directory, { recursive: true, force: true }));
    let started, checks = 0, downloads = 0, launches = 0;
    const checked = new Promise(resolve => { started = resolve; });
    const updater = new EventEmitter();
    updater.checkForUpdates = async () => { checks++; started(); updater.emit('update-available', { version: '0.1.4' }); return {}; };
    updater.quitAndInstall = () => {};
    const ipc = new Map();
    const windows = [];
    class FakeWindow extends EventEmitter {
        constructor() {
            super(); windows.push(this);
            this.webContents = new EventEmitter();
            Object.assign(this.webContents, { id: windows.length, mainFrame: { url: 'neoncard://studio/index.html' }, send() {}, setWindowOpenHandler() {} });
        }
        isDestroyed() { return false; }
        show() {} focus() {} hide() {}
        async loadURL() { launches++; }
    }
    class FakeManager extends EventEmitter {
        async installed() { return null; }
        pause() {}
        async install() { downloads++; }
    }
    const app = new EventEmitter();
    Object.assign(app, { isPackaged: true, requestSingleInstanceLock: () => true, quit() {}, whenReady: () => Promise.resolve(), getPath: () => directory, getVersion: () => '0.1.3' });
    require('./window-fixture.cjs').addWindowGeometry(FakeWindow);
    const electron = { screen: require('./window-fixture.cjs').screen, app, BrowserWindow: FakeWindow, protocol: { registerSchemesAsPrivileged() {} }, session: { fromPartition: () => ({ setPermissionRequestHandler() {}, setPermissionCheckHandler() {}, protocol: { handle() {} } }) }, ipcMain: { handle: (name, callback) => ipc.set(name, callback) }, dialog: { showErrorBox: (...args) => assert.fail(args.join(' ')) }, shell: {}, net: {} };
    const code = await fs.readFile(path.resolve(__dirname, '../main.cjs'), 'utf8');
    vm.runInNewContext(code, {
        require: name => name === 'electron' ? electron : name === 'electron-updater' ? { autoUpdater: updater } : name === './lib/install-manager.cjs' ? { InstallManager: FakeManager } : name === './lib/catalog.cjs' ? { loadCatalog: async () => [] } : localRequire(name),
        __dirname: path.resolve(__dirname, '..'), process: { env: {}, resourcesPath: directory }, URL, Response, Headers, setTimeout: () => 0, clearTimeout() {}
    });
    await checked;
    assert.equal(checks, 1, 'startup checks without the settings button');
    const window = windows[0];
    const event = { sender: window.webContents, senderFrame: window.webContents.mainFrame };
    for (const [channel, args] of [['launch', ['neoncard']], ['install', ['neoncard']], ['login', []], ['library', []]]) {
        await assert.rejects(ipc.get('studio:' + channel)(event, ...args), /啟動器更新/);
    }
    const state = await ipc.get('studio:state')(event);
    assert.equal(state.launcherUpdate.required, true);
    assert.equal(state.launcherUpdate.blocking, true);
    assert.equal(downloads, 0);
    assert.equal(launches, 1, 'only the launcher window can open before updating');
});
