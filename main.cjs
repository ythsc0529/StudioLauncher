'use strict';
const { app, BrowserWindow, protocol, session, ipcMain, dialog, shell, net, screen } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const { fileResponse } = require('./lib/protocol-response.cjs');
const { InstallManager } = require('./lib/install-manager.cjs');
const { loadCatalog } = require('./lib/catalog.cjs');
const { inside, writeJSON } = require('./lib/paths.cjs');
const { browserLogin } = require('./lib/oauth.cjs');
const distribution = require('./config/distribution.json');
const { sessionPartition, libraryFolder, migrateSession, migrateLibrary } = require('./lib/branding.cjs');
const { verifyInstalledPackage } = require('./lib/package-security.cjs');
const { gameStorage } = require('./lib/game-storage.cjs');
const { GameSession } = require('./lib/game-session.cjs');
const { LauncherUpdater } = require('./lib/launcher-updater.cjs');
const { configureLauncherWindow } = require('./lib/window-layout.cjs');

protocol.registerSchemesAsPrivileged([{ scheme: 'neoncard', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();
const origin = 'neoncard://studio';
let launcher, gameWindow, manager, settings, catalog = [], catalogError = '', checking = null, login = null;
let launcherUpdates;
let launching = null, gameProcess = null, integrity = {phase:'unchecked',damaged:0};
const isGameRunning = () => !!gameWindow && !gameWindow.isDestroyed() || !!gameProcess?.running;
const development = !app.isPackaged;
if (development) app.setPath('userData', path.join(__dirname, '.dev-data'));
const feedURL = development && process.env.STUDIO_DEV_FEED || distribution.gameCatalogUrl;
const loginURL = distribution.loginUrl;
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
const runtime = name => app.isPackaged ? path.join(process.resourcesPath, 'runtime', name) : path.join(__dirname, 'artifacts/runtime', name);

async function state() {
    const installed = await manager.installed('neoncard');
    return { launcherVersion: app.getVersion(), library: settings.library, development, catalogError, checking: !!checking,
        games: catalog.map(({ files, ...game }) => game), installed: installed && { id: installed.id, version: installed.version, format:installed.format },
        progress: manager.progress, running: isGameRunning(), integrity, launching:!!launching, launcherUpdate: launcherUpdates.snapshot() };
}
async function broadcast() { if (launcher && !launcher.isDestroyed()) launcher.webContents.send('studio:state-changed', await state()); }
function createManager() { manager = new InstallManager(settings.library); let last = 0; manager.on('progress', progress => { if(progress.phase==='ready') integrity={phase:'unchecked',damaged:0}; if(progress.phase==='error'&&integrity.phase==='repairing')integrity.phase='repair-required'; if (Date.now() - last > 150 || progress.phase !== 'downloading') { last = Date.now(); void broadcast(); } }); }
async function check() {
    if (checking) return checking;
    checking = (async () => {
        try { const fresh = await loadCatalog(feedURL, development); catalog = fresh; catalogError = ''; }
        catch (error) { catalogError = error.message; }
    })();
    await broadcast();
    try { await checking; } finally { checking = null; await broadcast(); }
    return state();
}
function harden(window) {
    window.webContents.setWindowOpenHandler(({ url }) => {
        if (/^https:\/\/(?:uptocard\.netlify\.app|play\.google\.com)(?:\/|$)/.test(url)) void shell.openExternal(url);
        return { action: 'deny' };
    });
    window.webContents.on('will-navigate', (event, url) => { if (!url.startsWith(origin + '/')) event.preventDefault(); });
    window.webContents.on('will-attach-webview', event => event.preventDefault());
}
function makeWindow(title, width, height, { fullscreen = false, widescreen = false } = {}) {
    const window = new BrowserWindow({ title, width, height, fullscreen, useContentSize: widescreen, minWidth: widescreen ? 0 : 860, minHeight: widescreen ? 0 : 620, backgroundColor: '#fffdf7', show: false, autoHideMenuBar: true,
        icon: path.join(__dirname, 'ui/studio.png'), webPreferences: { preload: path.join(__dirname, 'preload.cjs'), partition: sessionPartition, contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, autoplayPolicy: 'no-user-gesture-required' } });
    if (widescreen) configureLauncherWindow(window, screen);
    harden(window);
    window.once('ready-to-show', () => window.show());
    const reveal = setTimeout(() => { if (!window.isDestroyed()) window.show(); }, 1500);
    window.once('closed', () => clearTimeout(reveal));
    return window;
}
function authorize(event, role = 'launcher') {
    const frame = event.senderFrame;
    if (!frame || frame !== event.sender.mainFrame || !frame.url.startsWith(origin + '/')) throw new Error('無效的視窗來源');
    const isLauncher = launcher && event.sender.id === launcher.webContents.id;
    const isGame = gameWindow && !gameWindow.isDestroyed() && event.sender.id === gameWindow.webContents.id;
    if (role === 'launcher' && (!isLauncher || !frame.url.startsWith(origin + '/index.html')) || role === 'game' && !isGame || role === 'either' && !isLauncher && !isGame) throw new Error('此視窗無法執行這項操作');
}
function handle(channel, role, callback) {
    ipcMain.handle('studio:' + channel, async (event, ...args) => {
        authorize(event, role);
        try {
            if (!['state', 'update-launcher', 'restart-launcher', 'show', 'pause', 'cancel-login', 'quit-game'].includes(channel)) launcherUpdates.assertCurrent();
            return await callback(...args);
        } catch (error) { throw new Error(error.message || '操作失敗'); }
    });
}
function gameFor(id) { const game = catalog.find(game => game.id === id); if (!game || id !== 'neoncard') throw new Error('找不到遊戲，請先檢查更新'); return game; }
function launch(id) {
    if (!launching) launching = launchGame(id).finally(() => {launching = null;void broadcast();});
    return launching;
}
async function launchGame(id) {
    launcherUpdates.assertCurrent();
    if (id !== 'neoncard') throw new Error('找不到遊戲');
    if(gameProcess?.running){gameProcess.focus();return;}
    if (gameWindow && !gameWindow.isDestroyed()) { gameWindow.show(); gameWindow.focus(); return; }
    if (manager.controller) throw new Error('請先暫停或完成下載');
    await manager.activate(id);
    const installed = await manager.installed(id);
    if (!installed) throw new Error('請先安裝遊戲');
    integrity={phase:'checking',damaged:0};await broadcast();
    try {
        const result=await verifyInstalledPackage(manager,installed,catalog);
        if(result.damaged.length){integrity={phase:'repair-required',damaged:result.damaged.length};throw Error('遊戲檔案有變更或遺失，請先修復再啟動');}
        integrity={phase:'ready',damaged:0};
    } catch(error) {
        if(integrity.phase!=='repair-required')integrity={phase:'repair-required',damaged:0};
        await broadcast();throw Error(error.message||'無法驗證遊戲檔案，請修復');
    }
    launcherUpdates.assertCurrent();
    if(installed.format==='win-exe-v1'){
        const seed=await launcher.webContents.executeJavaScript("(()=>{const user=window.AuthManager?.getCurrentUser();if(!user)throw Error('請先登入');return {user:user.toJSON(),settings:localStorage.getItem('neonCardSettings'),storage:Object.fromEntries(Object.entries(localStorage).filter(([key])=>!(/firebase|token|password|credential|^auth/i.test(key))))};})()");
        seed.storage=gameStorage(seed.storage);
        const next=new GameSession();gameProcess=next;
        next.on('show-launcher',()=>{launcher.show();launcher.focus();});
        next.on('settings',value=>{if(!launcher.isDestroyed())void launcher.webContents.executeJavaScript('localStorage.setItem("neonCardSettings",'+JSON.stringify(value)+')').catch(()=>{});});
        next.once('closed',()=>{if(gameProcess===next)gameProcess=null;if(!launcher.isDestroyed()){launcher.show();launcher.focus();}void manager.activate(id).then(broadcast).catch(error=>{catalogError=error.message;void broadcast();});});
        try {await next.start(inside(manager.versionRoot(installed),installed.entry),{...seed,version:installed.version},{cwd:manager.versionRoot(installed),userData:path.join(app.getPath('userData'),'game-runtime')});}
        catch(error){next.stop();if(gameProcess===next)gameProcess=null;await broadcast();throw error;}
        await broadcast();return;
    }
    launcherUpdates.assertCurrent();
    gameWindow = makeWindow('霓虹牌', 1280, 820, { fullscreen: true });
    gameWindow.on('closed', () => {
        gameWindow = null;
        if (launcher && !launcher.isDestroyed()) { launcher.show(); launcher.focus(); }
        void manager.activate(id).then(broadcast).catch(error => { catalogError = error.message; void broadcast(); });
    });
    await gameWindow.loadURL(origin + '/intro.html');
    await broadcast();
}
function setupIPC() {
    handle('state', 'either', state);
    handle('check', 'launcher', check);
    handle('library', 'launcher', async () => {
        if (isGameRunning() || launching || manager.controller || await manager.installed('neoncard')) throw new Error('請在安裝遊戲前選擇位置；變更位置前請先解除安裝');
        const result = await dialog.showOpenDialog(launcher, { title: '選擇遊戲安裝位置', properties: ['openDirectory', 'createDirectory'] });
        if (!result.canceled) { settings.library = path.join(result.filePaths[0], libraryFolder); await writeJSON(settingsFile(), settings); createManager(); await broadcast(); }
        return state();
    });
    handle('install', 'launcher', async id => {
        const game = gameFor(id);
        if(launching)throw new Error('正在驗證或啟動遊戲，請稍候');
        if (manager.controller) throw new Error('下載仍在進行');
        if(integrity.phase==='repair-required')integrity={...integrity,phase:'repairing'};
        void manager.install(game, { running: isGameRunning }).catch(error => { catalogError = error.message; }).finally(broadcast);
        return state();
    });
    handle('pause', 'launcher', async () => { manager.pause(); return state(); });
    handle('launch', 'launcher', launch);
    handle('verify', 'launcher', async id => {
        if(id!=='neoncard'||isGameRunning()||manager.controller||launching)throw new Error('請先關閉遊戲並暫停下載');
        const installed=await manager.installed(id);if(!installed)throw Error('遊戲尚未安裝');
        let damaged=[];
        try{damaged=(await verifyInstalledPackage(manager,installed,catalog)).damaged;}
        catch{damaged=['發行資訊'];}
        if(damaged.length){integrity={phase:'repairing',damaged:damaged.length};const game=gameFor(id);void manager.install(game).catch(error=>{catalogError=error.message;}).finally(broadcast);}
        else integrity={phase:'ready',damaged:0};
        await broadcast();return {damaged:damaged.length};
    });
    handle('uninstall', 'launcher', async id => {
        if (id !== 'neoncard' || isGameRunning() || launching || manager.controller) throw new Error('請先關閉遊戲並暫停下載');
        const choice = await dialog.showMessageBox(launcher, { type: 'question', title: '解除安裝霓虹牌', message: '移除此電腦的霓虹牌遊戲檔案？', detail: '雲端帳號與遊戲進度會保留。', buttons: ['保留遊戲', '解除安裝'], defaultId: 0, cancelId: 0 });
        if (choice.response === 1) { await manager.uninstall(id); await broadcast(); }
    });
    handle('folder', 'launcher', async id => { if (id !== 'neoncard') throw new Error('找不到遊戲'); await fs.mkdir(settings.library, { recursive: true }); await shell.openPath(settings.library); });
    handle('login', 'either', async () => {
        if (login) throw new Error('請先完成瀏覽器中的登入');
        login = browserLogin({ loginURL, open: url => shell.openExternal(url) });
        try { return await login.result; } finally { login = null; }
    });
    handle('cancel-login', 'either', () => { login?.cancel(); });
    handle('show', 'either', () => { launcher.show(); launcher.focus(); });
    handle('quit-game', 'game', () => { gameWindow.close(); });
    handle('launch-context', 'game', async () => {
        const game = await manager.installed('neoncard');
        if (!game) throw new Error('遊戲未安裝');
        return { entry: `${origin}/games/neoncard/${game.entry}`, version: game.version };
    });
    handle('update-launcher', 'launcher', () => launcherUpdates.check());
    handle('restart-launcher', 'launcher', () => {
        return launcherUpdates.install({ running: isGameRunning(), downloading: !!manager.controller });
    });
}
async function setupProtocol() {
    const browserSession = session.fromPartition(sessionPartition);
    browserSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
    browserSession.setPermissionCheckHandler(() => false);
    browserSession.protocol.handle('neoncard', async request => {
        try {
            const url = new URL(request.url);
            if (url.hostname !== 'studio' || request.method !== 'GET') return new Response('', { status: 403 });
            let file;
            if (url.pathname.startsWith('/games/neoncard/')) {
                const game = await manager.installed('neoncard');
                if (!game) return new Response('', { status: 404 });
                const relative = decodeURIComponent(url.pathname.slice('/games/neoncard/'.length));
                // Capacitor only exists in the Android build; desktop already has its own bridge.
                if (relative === 'capacitor.js') return new Response('', { headers: { 'Content-Type': 'application/javascript' } });
                if (!game.files.some(entry => entry.path === relative)) return new Response('', { status: 404 });
                file = inside(manager.versionRoot(game), relative);
            } else if (url.pathname.startsWith('/shared/')) {
                const name = url.pathname.slice('/shared/'.length);
                if (!['auth.js', 'firebase-app-compat.js', 'firebase-auth-compat.js'].includes(name)) return new Response('', { status: 404 });
                file = runtime(name);
            }
            else file = inside(path.join(__dirname, 'ui'), decodeURIComponent(url.pathname.slice(1)) || 'index.html');
            const response = await fileResponse(file, request, (url, options) => net.fetch(url, options));
            const headers = new Headers(response.headers);
            headers.set('Cache-Control', 'no-store');
            headers.set('X-Content-Type-Options', 'nosniff');
            headers.set('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline' https://www.gstatic.com https://apis.google.com https://unpkg.com/peerjs@1.5.2/dist/peerjs.min.js; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; media-src 'self' blob:; connect-src 'self' https: wss:; frame-src 'self' https://*.firebaseapp.com https://accounts.google.com; object-src 'none'; base-uri 'self'");
            return new Response(response.body, { status: response.status, headers });
        } catch { return new Response('找不到資源', { status: 404 }); }
    });
}
function setupLauncherUpdater() {
    launcherUpdates = new LauncherUpdater(app.isPackaged ? require('electron-updater').autoUpdater : null, app.isPackaged);
    launcherUpdates.on('change', update => {
        if (update.blocking) { manager?.pause(); login?.cancel(); }
        if (update.phase === 'error' && launcher && !launcher.isDestroyed()) launcher.show();
        void broadcast();
    });
}
app.whenReady().then(async () => {
    await migrateSession(app.getPath('sessionData'));
    try { settings = JSON.parse(await fs.readFile(settingsFile(), 'utf8')); } catch { settings = {}; }
    if (!settings.library || !path.isAbsolute(settings.library)) settings.library = path.join(app.getPath('userData'), 'games');
    const library = await migrateLibrary(settings.library);
    if (library !== settings.library) { settings.library = library; await writeJSON(settingsFile(), settings); }
    createManager();
    await setupProtocol(); setupIPC(); setupLauncherUpdater();
    launcher = makeWindow('隨便你工作室 · 遊戲啟動器', 1920, 1080, { widescreen: true });
    launcher.on('close', event => { if (isGameRunning() || launching) { event.preventDefault(); launcher.hide(); } else if (manager.controller) { event.preventDefault(); manager.pause(); void dialog.showMessageBox(launcher, { message: '下載已暫停，可以關閉啟動器；下次開啟可繼續。' }); } });
    await launcher.loadURL(origin + '/index.html');
    // Every packaged launch starts blocked, before any player action is accepted.
    void launcherUpdates.check();
    await check();
}).catch(error => { dialog.showErrorBox('啟動器無法開啟', error.message); app.quit(); });
app.on('second-instance', () => { launcher?.show(); launcher?.focus(); });
app.on('window-all-closed', () => app.quit());
app.on('before-quit', () => { login?.cancel(); manager?.pause(); gameProcess?.stop(); });
