const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { LauncherUpdater } = require('../lib/launcher-updater.cjs');
function fixture(check) {
    const updater = new EventEmitter();
    updater.checkForUpdates = check || (async () => { updater.emit('update-not-available'); return {}; });
    const installs = [];
    updater.quitAndInstall = (...args) => installs.push(args);
    return { updater, installs, gate: new LauncherUpdater(updater) };
}
test('startup blocks actions until an explicit no-update result; subsequent checks block again', async () => {
    const { gate } = fixture();
    assert.throws(() => gate.assertCurrent(), /版本檢查/);
    assert.equal(gate.snapshot().blocking, true);
    await gate.check();
    assert.equal(gate.snapshot().phase, 'current');
    gate.assertCurrent();
    const check = gate.check();
    assert.equal(gate.snapshot().blocking, false, 'synchronous no-update event confirms the fixture immediately');
    await check;
});
test('concurrent checks share one request and never expose an unverified version', async () => {
    let finish, calls = 0;
    const { gate, updater } = fixture(() => { calls++; return new Promise(resolve => { finish = resolve; }); });
    const first = gate.check(), second = gate.check();
    assert.equal(calls, 1);
    assert.equal(gate.snapshot().blocking, true);
    updater.emit('update-not-available'); finish({});
    await Promise.all([first, second]);
    assert.equal(gate.snapshot().blocking, false);
});
test('a newer version downloads automatically, remains mandatory and installs silently with relaunch', async () => {
    const { gate, updater, installs } = fixture();
    updater.checkForUpdates = async () => { updater.emit('update-available', { version: '0.1.4' }); return {}; };
    await gate.check();
    assert.equal(updater.autoDownload, true);
    assert.equal(updater.autoInstallOnAppQuit, false);
    assert.equal(updater.allowDowngrade, false);
    assert.equal(updater.allowPrerelease, false);
    assert.equal(gate.snapshot().required, true);
    assert.throws(() => gate.assertCurrent(), /更新/);
    updater.emit('download-progress', { percent: 42 });
    assert.equal(gate.snapshot().percent, 42);
    updater.emit('update-downloaded', { version: '0.1.4' });
    assert.equal(gate.snapshot().blocking, true);
    assert.throws(() => gate.install({ running: true }), /關閉遊戲/);
    assert.throws(() => gate.install({ downloading: true }), /下載暫停/);
    gate.install(); gate.install();
    assert.deepEqual(installs, [[true, true]]);
    assert.equal(gate.snapshot().phase, 'installing');
    assert.equal(gate.snapshot().blocking, true);
});
test('network, missing feed and disabled updater results remain blocked, then retry can recover', async () => {
    const { gate, updater } = fixture(async () => { throw new Error('HTTP 404'); });
    await gate.check();
    assert.equal(gate.snapshot().phase, 'error');
    assert.equal(gate.snapshot().blocking, true);
    updater.checkForUpdates = async () => null;
    await gate.check();
    assert.equal(gate.snapshot().blocking, true);
    updater.checkForUpdates = async () => { updater.emit('update-not-available'); return {}; };
    await gate.check(); gate.assertCurrent();
});
test('a download rejection cannot unlock the launcher or become an unhandled rejection', async () => {
    const { gate, updater } = fixture();
    updater.checkForUpdates = async () => { updater.emit('update-available', { version: '0.1.4' }); return { downloadPromise: Promise.reject(new Error('download failed')) }; };
    await gate.check();
    await new Promise(setImmediate);
    assert.equal(gate.snapshot().phase, 'error');
    assert.equal(gate.snapshot().required, true);
    assert.throws(() => gate.assertCurrent(), /更新/);
    updater.checkForUpdates = async () => { updater.emit('update-not-available'); return {}; };
    await gate.check();
    assert.equal(gate.snapshot().blocking, true, 'a retry must not forget a known required update');
});
test('mismatched downloaded versions and installer failures stay blocked', () => {
    const { gate, updater } = fixture();
    updater.emit('update-downloaded', { version: '0.1.4' });
    assert.equal(gate.snapshot().phase, 'error');
    updater.emit('update-available', { version: '0.1.4' });
    updater.emit('update-downloaded', { version: '0.1.5' });
    assert.equal(gate.snapshot().phase, 'error');
    updater.emit('update-downloaded', { version: '0.1.4' });
    updater.quitAndInstall = () => { throw new Error('cannot launch installer'); };
    gate.install();
    assert.equal(gate.snapshot().phase, 'error');
    assert.equal(gate.snapshot().blocking, true);
});
test('development builds never check or install launcher updates', async () => {
    const gate = new LauncherUpdater(null, false);
    assert.equal((await gate.check()).phase, 'development');
    gate.assertCurrent();
    assert.throws(() => gate.install(), /尚未下載/);
});
