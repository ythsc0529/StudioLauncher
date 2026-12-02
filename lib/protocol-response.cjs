'use strict';
const fs = require('node:fs/promises');
const { pathToFileURL } = require('node:url');

// Electron's file fetch returns the requested bytes but does not consistently
// supply HTTP range metadata. Media seeking requires the complete 206 response.
async function fileResponse(file, request, fetchFile) {
    const { size } = await fs.stat(file);
    const range = request.headers.get('range');
    let start = 0, end = size - 1;
    if (range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(range);
        if (!match || !size || !match[1] && !match[2]) return unsatisfied(size);
        if (match[1]) {
            start = Number(match[1]);
            end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
        } else {
            const suffix = Number(match[2]);
            if (!Number.isSafeInteger(suffix) || suffix <= 0) return unsatisfied(size);
            start = Math.max(0, size - suffix);
        }
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= size) return unsatisfied(size);
    }
    const response = await fetchFile(pathToFileURL(file).href, range ? { headers: { Range: `bytes=${start}-${end}` } } : undefined);
    if (!response.ok) return response;
    const headers = new Headers(response.headers);
    headers.set('Accept-Ranges', 'bytes');
    headers.set('Content-Length', String(range ? end - start + 1 : size));
    if (range) headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
    return new Response(response.body, { status: range ? 206 : response.status, headers });
}
function unsatisfied(size) {
    return new Response(null, { status: 416, headers: { 'Accept-Ranges': 'bytes', 'Content-Range': `bytes */${size}` } });
}
module.exports = { fileResponse };
