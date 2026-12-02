const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { migrateSession, migrateLibrary } = require('../lib/branding.cjs');
const { InstallManager } = require('../lib/install-manager.cjs');
async function temp(t) {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'uptoyou-branding-'));
    t.after(() => fs.rm(root, { recursive: true, force: true }));
    return root;
}
test('session migration preserves stored content and is repeatable', async t => {
    const root = await temp(t);
    const legacy = path.join(root, 'Partitions/suibian-studio/IndexedDB');
    await fs.mkdir(legacy, { recursive: true });
    await fs.writeFile(path.join(legacy, 'fixture'), 'isolated-session');
    await migrateSession(root);
    await migrateSession(root);
    assert.equal(await fs.readFile(path.join(root, 'Partitions/uptoyou-studio/IndexedDB/fixture'), 'utf8'), 'isolated-session');
    await assert.rejects(fs.access(path.join(root, 'Partitions/suibian-studio')), { code: 'ENOENT' });
});
test('session migration never merges or overwrites existing profiles', async t => {
    const root = await temp(t);
    for (const name of ['suibian-studio', 'uptoyou-studio']) {
        const dir = path.join(root, 'Partitions', name);
        await fs.mkdir(dir, { recursive: true });
        await fs.writeFile(path.join(dir, 'fixture'), name);
    }
    await migrateSession(root);
    for (const name of ['suibian-studio', 'uptoyou-studio']) assert.equal(await fs.readFile(path.join(root, 'Partitions', name, 'fixture'), 'utf8'), name);
});
test('library migration preserves installed receipts and resumable downloads', async t => {
    const root = await temp(t), old = path.join(root, 'SuibianGames');
    await fs.mkdir(path.join(old, 'neoncard/versions/1.0.0'), { recursive: true });
    await fs.mkdir(path.join(old, 'neoncard/staging/1.0.1'), { recursive: true });
    const receipt = { id: 'neoncard', version: '1.0.0', entry: 'index.html', files: [] };
    await fs.writeFile(path.join(old, 'neoncard/installed.json'), JSON.stringify(receipt));
    await fs.writeFile(path.join(old, 'neoncard/versions/1.0.0/index.html'), 'game');
    await fs.writeFile(path.join(old, 'neoncard/staging/1.0.1/index.html.part'), 'partial');
    const current = await migrateLibrary(old);
    assert.equal(current, path.join(root, 'UptoyouGames'));
    const manager = new InstallManager(current);
    assert.deepEqual(await manager.installed('neoncard'), receipt);
    assert.equal(await fs.readFile(path.join(manager.versionRoot(receipt), 'index.html'), 'utf8'), 'game');
    assert.equal(await fs.readFile(path.join(current, 'neoncard/staging/1.0.1/index.html.part'), 'utf8'), 'partial');
    assert.equal(await migrateLibrary(old), current, 'recover if settings save was interrupted');
});
test('library migration preserves both libraries on collision and respects custom names', async t => {
    const root = await temp(t), old = path.join(root, 'SuibianGames');
    await fs.mkdir(old);
    await fs.mkdir(path.join(root, 'UptoyouGames'));
    assert.equal(await migrateLibrary(old), old);
    assert.equal(await migrateLibrary(path.join(root, 'MyGames')), path.join(root, 'MyGames'));
});
test('fresh profile migration does not create legacy directories', async t => {
    const root = await temp(t);
    await migrateSession(root);
    assert.deepEqual(await fs.readdir(root), []);
});
