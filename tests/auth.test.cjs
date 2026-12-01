const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.resolve(__dirname, '../auth/firebase-config.js'), 'utf8') + '\n' + fs.readFileSync(path.resolve(__dirname, '../auth/manager.js'), 'utf8');
function fixture({ token = 'fixture-token', restored = null, desktop = true } = {}) {
    const calls = { bridge: 0, credentials: [], popup: 0, initialization: 0, signOut: 0 };
    const listeners = new Set();
    const auth = { currentUser: restored, signInWithCredential: async value => calls.credentials.push(value), signInWithPopup: async provider => { calls.popup++; assert.equal(provider.parameters.prompt, 'select_account'); }, signOut: async () => calls.signOut++, onAuthStateChanged(callback) { listeners.add(callback); callback(auth.currentUser); return () => listeners.delete(callback); } };
    const firebase = { apps: [], initializeApp() { calls.initialization++; this.apps.push({}); }, auth: () => auth };
    firebase.auth.GoogleAuthProvider = class { setCustomParameters(parameters) { this.parameters = parameters; } static credential(idToken) { return { idToken }; } };
    const context = { firebase, window: desktop ? { DesktopBridge: { isDesktop: true, signInWithGoogle: async () => { calls.bridge++; return token ? { idToken: token } : {}; } } } : {} };
    vm.runInNewContext(source, context);
    return { manager: context.window.AuthManager, calls, listeners };
}
test('a restored account is returned without starting a new login', () => {
    const value = fixture({ restored: { uid: 'existing-player' } }); let observed;
    value.manager.onAuthChanged(user => observed = user);
    assert.equal(observed.uid, 'existing-player'); assert.equal(value.manager.getCurrentUser().uid, 'existing-player');
    assert.equal(value.calls.bridge, 0); assert.equal(value.calls.initialization, 1);
});
test('first-time accounts stay signed out until a Google credential is verified', async () => {
    const value = fixture(); let observed = 'not-called';
    value.manager.onAuthChanged(user => observed = user); assert.equal(observed, null);
    await value.manager.signInWithGoogle();
    assert.equal(value.calls.bridge, 1); assert.equal(value.calls.credentials[0].idToken, 'fixture-token'); assert.equal(value.calls.popup, 0);
});
test('a missing desktop credential cannot fall back to an embedded Google popup', async () => {
    const value = fixture({ token: null });
    await assert.rejects(value.manager.signInWithGoogle(), /尚未完成/);
    assert.equal(value.calls.credentials.length, 0); assert.equal(value.calls.popup, 0);
});
test('browser callback starts its Google popup directly and account observers unsubscribe', async () => {
    const value = fixture({ desktop: false }); const unsubscribe = value.manager.onAuthChanged(() => {});
    await value.manager.signInWithGoogle(); assert.equal(value.calls.popup, 1);
    unsubscribe(); assert.equal(value.listeners.size, 0);
    await value.manager.signOut(); assert.equal(value.calls.signOut, 1);
});
