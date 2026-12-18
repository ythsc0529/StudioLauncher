'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
test('real Electron installs, resumes, verifies and repairs a real ASAR from packaged launcher modules', {timeout:45000}, async t=>{
    const directory=await fs.mkdtemp(path.join(os.tmpdir(),'uptoyou-asar-install-'));
    t.after(()=>fs.rm(directory,{recursive:true,force:true}));
    const app=path.join(directory,'launcher-source');await fs.mkdir(app);
    await fs.cp(path.resolve(__dirname,'../lib'),path.join(app,'lib'),{recursive:true});
    await fs.mkdir(path.join(app,'config'));
    await fs.copyFile(path.resolve(__dirname,'../config/game-package-public.pem'),path.join(app,'config/game-package-public.pem'));
    const asar=require('@electron/asar');await asar.createPackage(app,path.join(directory,'launcher.asar'));
    const game=path.join(directory,'game-source');await fs.mkdir(game);
    await fs.writeFile(path.join(game,'index.html'),'<!doctype html><title>ASAR regression</title>');
    await asar.createPackage(game,path.join(directory,'game.asar'));
    const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
    const result=spawnSync(require('electron'),[path.join(__dirname,'fixtures/electron-package-install.cjs'),directory],{env,windowsHide:true,encoding:'utf8',timeout:35000});
    assert.equal(result.status,0,result.error?.message||result.stderr||result.stdout);
    assert.match(result.stdout,/ASAR install, resume, repair and signed verification passed/);
});
