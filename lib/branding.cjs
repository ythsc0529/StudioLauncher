'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');

const sessionPartition = 'persist:uptoyou-studio';
const libraryFolder = 'UptoyouGames';
async function exists(directory) {
    try { await fs.lstat(directory); return true; }
    catch (error) { if (error.code === 'ENOENT') return false; throw error; }
}
async function migrateDirectory(parent, legacyName, currentName) {
    // Resolve both fixed sibling names before moving; never merge or overwrite data.
    const base = path.resolve(parent);
    const legacy = path.resolve(base, legacyName);
    const current = path.resolve(base, currentName);
    if (path.dirname(legacy) !== base || path.dirname(current) !== base) throw new Error('資料移轉路徑不安全');
    if (!await exists(legacy)) return current;
    if (await exists(current)) return legacy;
    await fs.rename(legacy, current);
    return current;
}
async function migrateSession(sessionData) {
    await migrateDirectory(path.join(sessionData, 'Partitions'), 'suibian-studio', 'uptoyou-studio');
}
async function migrateLibrary(library) {
    if (path.basename(library).toLowerCase() !== 'suibiangames') return library;
    return migrateDirectory(path.dirname(library), path.basename(library), libraryFolder);
}
module.exports = { sessionPartition, libraryFolder, migrateSession, migrateLibrary };
