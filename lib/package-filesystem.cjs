'use strict';
// Downloaded game archives are opaque signed files, not virtual directories.
// Keep Electron's ASAR support enabled for the launcher's own bundled resources.
module.exports = process.versions.electron ? require('original-fs') : require('node:fs');
