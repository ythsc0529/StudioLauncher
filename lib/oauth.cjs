'use strict';
const http = require('node:http');
const crypto = require('node:crypto');

// Credentials stay in memory. The browser returns them to a one-use loopback endpoint.
function browserLogin({ loginURL, open, timeout = 180000 }) {
    const expectedOrigin = new URL(loginURL).origin;
    const nonce = crypto.randomBytes(32).toString('base64url');
    let server, timer, settled = false;
    const result = new Promise((resolve, reject) => {
        function finish(error, credential) {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            server.close();
            if (error) reject(error); else resolve(credential);
        }
        server = http.createServer(async (req, res) => {
            res.setHeader('Cache-Control', 'no-store');
            if (req.headers.origin !== expectedOrigin || req.url !== '/complete') { res.writeHead(403); return res.end(); }
            res.setHeader('Access-Control-Allow-Origin', expectedOrigin);
            res.setHeader('Vary', 'Origin');
            res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
            res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
            res.setHeader('Access-Control-Allow-Private-Network', 'true');
            if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
            if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) { res.writeHead(405); return res.end(); }
            try {
                let body = '';
                for await (const chunk of req) {
                    body += chunk;
                    if (body.length > 16000) { res.writeHead(413); res.end(); req.destroy(); return; }
                }
                const data = JSON.parse(body);
                const received = Buffer.from(String(data.state || ''));
                const expected = Buffer.from(nonce);
                if (received.length !== expected.length || !crypto.timingSafeEqual(received, expected)) { res.writeHead(403); return res.end(); }
                if (data.cancelled) { res.writeHead(200); res.end('{}'); return finish(new Error('已取消 Google 登入')); }
                if (typeof data.idToken !== 'string' || data.idToken.length < 100 || data.idToken.length > 12000) { res.writeHead(400); return res.end(); }
                res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{}');
                finish(null, { idToken: data.idToken });
            } catch { res.writeHead(400); res.end(); }
        });
        server.requestTimeout = 10000;
        server.on('error', error => finish(error));
        server.listen(0, '127.0.0.1', () => {
            const url = new URL(loginURL);
            url.hash = new URLSearchParams({ callback: `http://127.0.0.1:${server.address().port}/complete`, state: nonce }).toString();
            Promise.resolve(open(url.href)).catch(error => finish(error));
        });
        timer = setTimeout(() => finish(new Error('登入等待逾時，請重試')), timeout);
        server.cancelLogin = () => finish(new Error('已取消 Google 登入'));
    });
    return { result, cancel: () => server?.cancelLogin?.() };
}
module.exports = { browserLogin };
