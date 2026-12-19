'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const {EventEmitter}=require('node:events');
const localRequire=require('node:module').createRequire(path.resolve(__dirname,'../main.cjs'));
const security=require('../lib/package-security.cjs');
test('real launch IPC blocks modified, missing and forged EXE packages before exporting login or spawning a process',async t=>{
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'neoncard-prelaunch-'));t.after(()=>fs.rm(directory,{recursive:true,force:true}));
 const gameRoot=path.join(directory,'game');await fs.mkdir(gameRoot);await fs.writeFile(path.join(gameRoot,'NeonCard.exe'),'verified EXE');
 const files=[{path:'NeonCard.exe',size:12,sha256:crypto.createHash('sha256').update('verified EXE').digest('hex')}];
 const receipt={id:'neoncard',version:'2.9.0',entry:'NeonCard.exe',format:'win-exe-v1',files};
 const {publicKey,privateKey}=crypto.generateKeyPairSync('ed25519');const payload=Buffer.from(JSON.stringify({schema:1,...receipt}));
 receipt.signedManifest={payload:payload.toString('base64'),signature:crypto.sign(null,payload,privateKey).toString('base64')};
 const expected=structuredClone(receipt);let started;const ready=new Promise(resolve=>started=resolve),updater=new EventEmitter();
 updater.checkForUpdates=async()=>{updater.emit('update-not-available');started();return {};};
 const ipc=new Map(),windows=[];
 class FakeWindow extends EventEmitter{constructor(options){super();this.options=options;windows.push(this);this.webContents=new EventEmitter();Object.assign(this.webContents,{id:windows.length,mainFrame:{url:''},send(){},setWindowOpenHandler(){},executeJavaScript(){assert.fail('A damaged game must not export account data');}});}isDestroyed(){return false;}show(){}focus(){}hide(){}async loadURL(url){this.webContents.mainFrame.url=url;}}
 class FakeManager extends EventEmitter{constructor(){super();this.root=directory;}async installed(){return receipt;}async activate(){}versionRoot(){return gameRoot;}pause(){}}
 class ForbiddenProcess{constructor(){assert.fail('A damaged game must never spawn');}}
 const app=new EventEmitter();Object.assign(app,{isPackaged:true,requestSingleInstanceLock:()=>true,quit(){assert.fail('Unexpected quit');},whenReady:()=>Promise.resolve(),getPath:()=>directory,getVersion:()=>'0.2.0'});
 require('./window-fixture.cjs').addWindowGeometry(FakeWindow);
    const electron = { screen: require('./window-fixture.cjs').screen, app,BrowserWindow:FakeWindow,protocol:{registerSchemesAsPrivileged(){}},session:{fromPartition:()=>({setPermissionRequestHandler(){},setPermissionCheckHandler(){},protocol:{handle(){}}})},ipcMain:{handle:(name,fn)=>ipc.set(name,fn)},dialog:{showErrorBox(){assert.fail('Unexpected dialog');}},shell:{},net:{}};
 vm.runInNewContext(await fs.readFile(path.resolve(__dirname,'../main.cjs'),'utf8'),{require:name=>name==='electron'?electron:name==='electron-updater'?{autoUpdater:updater}:name==='./lib/install-manager.cjs'?{InstallManager:FakeManager}:name==='./lib/catalog.cjs'?{loadCatalog:async()=>[expected]}:name==='./lib/package-security.cjs'?{verifyInstalledPackage:(m,r,c)=>security.verifyInstalledPackage(m,r,c,publicKey)}:name==='./lib/game-session.cjs'?{GameSession:ForbiddenProcess}:localRequire(name),__dirname:path.resolve(__dirname,'..'),process:{env:{},resourcesPath:directory},URL,Response,Headers,setTimeout:()=>0,clearTimeout(){}});
 await ready;const event={sender:windows[0].webContents,senderFrame:windows[0].webContents.mainFrame};
 await fs.writeFile(path.join(gameRoot,'NeonCard.exe'),'modified EXE');
 await assert.rejects(ipc.get('studio:launch')(event,'neoncard'),/修復/);
 assert.equal((await ipc.get('studio:state')(event)).integrity.phase,'repair-required');
 await fs.unlink(path.join(gameRoot,'NeonCard.exe'));
 await assert.rejects(ipc.get('studio:launch')(event,'neoncard'),/修復/);
 await fs.writeFile(path.join(gameRoot,'NeonCard.exe'),'verified EXE');receipt.signedManifest={...receipt.signedManifest,signature:Buffer.alloc(64).toString('base64')};
 await assert.rejects(ipc.get('studio:launch')(event,'neoncard'),/簽章/);assert.equal(windows.length,1);
});
test('noncredential storage keeps settings and bookmarks while excluding authentication material and oversized entries',()=>{
 const {gameStorage}=require('../lib/game-storage.cjs');
 assert.deepEqual(gameStorage({'neonCardSettings':'{}',bookmark:'chapter-three','firebase:authUser:public-key':'secret',refreshToken:'secret',authSession:'secret',password:'secret',tooBig:'x'.repeat(16001),object:{secret:true}}),{neonCardSettings:'{}',bookmark:'chapter-three'});
});
test('an undated future major release retains its full article and own poster without inventing a publication date',()=>{
 const {forGame}=require('../ui/release-history.js'),release=require('../config/windows-game-release.json');const item=forGame({version:'2.11.0',notes:release.notes,announcement:release})[0];
 assert.equal(item.date,null);assert.equal(item.kind,'major');assert.equal(item.image,release.image);assert.equal(item.body.length,release.body.length);assert.ok(item.body.flatMap(s=>s.paragraphs).length>=8);
});
