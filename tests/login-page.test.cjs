'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const firebase = require('firebase/compat/app');
require('firebase/compat/auth');
const { browserLogin } = require('../lib/oauth.cjs');
const source = fs.readFileSync(path.resolve(__dirname, '../web/desktop-login.js'), 'utf8');
const fixtureToken = 'fixture-google-id-token-'.repeat(8);
const fixtureResult = () => ({ credential: firebase.auth.GoogleAuthProvider.credential(fixtureToken), user: { getIdToken() { throw new Error('Firebase session token must not replace Google credential'); } } });
function page({ result, url = 'https://uptocard.netlify.app/desktop-login.html#callback=http%3A%2F%2F127.0.0.1%3A4567%2Fcomplete&state=' + 'n'.repeat(43), fetchImpl }) {
    const elements = Object.fromEntries(['status', 'login', 'cancel'].map(id => [id, { textContent: '', disabled: false, hidden: false, handlers: {}, addEventListener(name, handler) { this.handlers[name] = handler; } }]));
    vm.runInNewContext(source, { URL, URLSearchParams, AbortSignal, location: new URL(url), history: { replaceState() {} }, document: { getElementById: id => elements[id] }, firebase, AuthManager: { signInWithGoogle: async () => result }, fetch: fetchImpl });
    return elements;
}
test('compat popup credential reaches the one-use launcher callback and success waits for acceptance', async t => {
    let open;
    const opened = new Promise(resolve => { open = resolve; });
    const login = browserLogin({ loginURL: 'https://uptocard.netlify.app/desktop-login.html', open, timeout: 5000 });
    t.after(() => login.cancel());
    const outcome = login.result;
    outcome.catch(() => {});
    let requests = 0;
    const elements = page({ result: fixtureResult(), url: await opened, fetchImpl: async (url, options) => {
        requests++;
        assert.equal(elements.login.hidden, false);
        assert.equal(options.method, 'POST');
        assert.equal(JSON.parse(options.body).idToken, fixtureToken);
        return fetch(url, { ...options, headers: { ...options.headers, Origin: 'https://uptocard.netlify.app' } });
    } });
    await elements.login.handlers.click();
    assert.equal(requests, 1);
    assert.equal((await outcome).idToken, fixtureToken);
    assert.equal(elements.login.hidden, true);
    assert.equal(elements.cancel.hidden, true);
    assert.match(elements.status.textContent, /帳號驗證完成/);
});
test('a popup without a Google credential stays retryable and never forwards the Firebase session token', async () => {
    let requests = 0;
    const elements = page({ result: { user: fixtureResult().user }, fetchImpl: async () => { requests++; } });
    await elements.login.handlers.click();
    assert.equal(requests, 0);
    assert.equal(elements.login.disabled, false);
    assert.equal(elements.login.hidden, false);
    assert.match(elements.status.textContent, /未取得登入憑證/);
});
test('a rejected launcher callback cannot display login success', async () => {
    const elements = page({ result: fixtureResult(), fetchImpl: async () => ({ ok: false, status: 403 }) });
    await elements.login.handlers.click();
    assert.equal(elements.login.disabled, false);
    assert.equal(elements.login.hidden, false);
    assert.match(elements.status.textContent, /啟動器未接受登入/);
});

test('login HTML avoids the URL previously cached by old game workers and requests a worker update', () => {
    const html = fs.readFileSync(path.resolve(__dirname, '../web/desktop-login.html'), 'utf8');
    assert.match(html, /src="desktop-login\.js\?v=20261201-compat2"/);
    assert.match(html, /src="launcher-auth\.js\?v=20261201-compat2"/);
    assert.match(html, /registration\?\.update\(\)/);
    assert.doesNotMatch(html, /\.unregister\(|caches\.delete\(/);
});
