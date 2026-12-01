'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
async function prepareRuntime() {
    const runtime = path.join(root, 'artifacts/runtime');
    const web = path.join(root, 'artifacts/web');
    await fs.mkdir(runtime, { recursive: true });
    await fs.mkdir(web, { recursive: true });
    const auth = await fs.readFile(path.join(root, 'auth/firebase-config.js'), 'utf8') + '\n' + await fs.readFile(path.join(root, 'auth/manager.js'), 'utf8');
    await fs.writeFile(path.join(runtime, 'auth.js'), auth);
    await fs.writeFile(path.join(web, 'launcher-auth.js'), auth);
    for (const name of ['firebase-app-compat.js', 'firebase-auth-compat.js']) await fs.copyFile(path.join(root, 'node_modules/firebase', name), path.join(runtime, name));
    for (const name of ['desktop-login.html', 'desktop-login.js']) await fs.copyFile(path.join(root, 'web', name), path.join(web, name));
    return runtime;
}
if (require.main === module) prepareRuntime().catch(error => { console.error(error.message); process.exitCode = 1; });
module.exports = { prepareRuntime };
