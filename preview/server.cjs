'use strict';
const http = require('node:http');
const { desktopPreview } = require('./handler.cjs');
http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    try {
        if (desktopPreview(req, res, url)) return;
        res.writeHead(404); res.end('找不到預覽頁面');
    } catch { res.writeHead(500); res.end('預覽載入失敗'); }
}).listen(4175, '127.0.0.1', () => console.log('StudioLauncher preview: http://127.0.0.1:4175/preview/launcher.html'));
