'use strict';
const fs=require('./package-filesystem.cjs').promises;
const bundledFS=require('node:fs/promises');
const path=require('node:path');
const crypto=require('node:crypto');
const {safeRelative,inside}=require('./paths.cjs');
const {hashFile}=require('./install-manager.cjs');
const publicKeyFile=path.resolve(__dirname,'../config/game-package-public.pem');
function readSignedManifest(envelope,publicKey) {
    if(!envelope || typeof envelope.payload!=='string' || typeof envelope.signature!=='string' || envelope.payload.length>12*1024*1024) throw Error('遊戲發行簽章缺失，請重新下載修復');
    const bytes=Buffer.from(envelope.payload,'base64'),signature=Buffer.from(envelope.signature,'base64');
    if(signature.length!==64 || !crypto.verify(null,bytes,publicKey,signature))throw Error('遊戲發行簽章不符，請重新下載修復');
    const manifest=JSON.parse(bytes.toString('utf8'));
    if(manifest.schema!==1 || manifest.id!=='neoncard' || !/^\d+\.\d+\.\d+$/.test(manifest.version) || manifest.format!=='win-exe-v1' || !Array.isArray(manifest.files) || !manifest.files.length || manifest.files.length>12000)throw Error('遊戲發行清單錯誤');
    safeRelative(manifest.entry);
    if(!manifest.entry.endsWith('.exe'))throw Error('遊戲啟動檔格式錯誤');
    const names=new Set();
    for(const entry of manifest.files){
        safeRelative(entry.path);
        const name=entry.path.toLowerCase();
        if(names.has(name)||!Number.isSafeInteger(entry.size)||entry.size<0||entry.size>500*1024**2||!/^[a-f0-9]{64}$/.test(entry.sha256))throw Error('遊戲發行檔案資訊錯誤');
        names.add(name);
    }
    if(!names.has(manifest.entry.toLowerCase()))throw Error('遊戲發行清單缺少EXE');
    return manifest;
}
async function loadPublicKey(){return bundledFS.readFile(publicKeyFile,'utf8');}
async function verifyInstalledPackage(manager,receipt,catalog,publicKey) {
    let expected;
    if(receipt.format==='win-exe-v1'){
        expected=readSignedManifest(receipt.signedManifest,publicKey||await loadPublicKey());
        if(expected.id!==receipt.id||expected.version!==receipt.version||expected.entry!==receipt.entry)throw Error('遊戲安裝紀錄已變更，請重新下載修復');
    } else {
        // Legacy receipts have no signature: only the current trusted HTTPS catalog can authorize them.
        expected=catalog.find(game=>game.id===receipt.id&&game.version===receipt.version&&game.format!=='win-exe-v1');
        if(!expected)throw Error('無法確認舊版遊戲檔案，請下載新版修復');
        if(expected.entry!==receipt.entry)throw Error('遊戲啟動資訊已變更，請修復');
    }
    const root=manager.versionRoot(receipt),base=await fs.realpath(manager.root),actual=await fs.realpath(root);
    if(!actual.startsWith(base+path.sep))throw Error('遊戲目錄位置異常，請修復');
    const damaged=[];
    const entries=new Map(expected.files.map(file=>[file.path.toLowerCase(),file]));
    async function walk(directory,prefix=''){
        const stat=await fs.lstat(directory);
        if(stat.isSymbolicLink()){damaged.push(prefix||'遊戲目錄');return;}
        for(const item of await fs.readdir(directory,{withFileTypes:true})){
            const relative=prefix?prefix+'/'+item.name:item.name;
            const target=inside(root,relative);
            const info=await fs.lstat(target);
            if(info.isSymbolicLink()){damaged.push(relative);continue;}
            if(info.isDirectory())await walk(target,relative);
            else if(!info.isFile()||!entries.has(relative.toLowerCase()))damaged.push(relative);
        }
    }
    await walk(root);
    // Do not follow substituted parent directories, files or junctions during hashing.
    for(const entry of expected.files){
        const target=inside(root,entry.path);
        try {
            const info=await fs.lstat(target),resolved=await fs.realpath(target);
            if(!info.isFile()||info.isSymbolicLink()||!resolved.startsWith(actual+path.sep)||info.size!==entry.size||await hashFile(target)!==entry.sha256)damaged.push(entry.path);
        } catch {damaged.push(entry.path);}
    }
    return {damaged:[...new Set(damaged)],manifest:expected};
}
function assertCatalogSignature(game,publicKey){
    if(game.format!=='win-exe-v1')return;
    const signed=readSignedManifest(game.signedManifest,publicKey);
    const entries=files=>files.map(({path,size,sha256})=>({path,size,sha256})).sort((a,b)=>a.path.localeCompare(b.path));
    if(signed.id!==game.id||signed.version!==game.version||signed.entry!==game.entry||JSON.stringify(entries(signed.files))!==JSON.stringify(entries(game.files)))throw Error('遊戲目錄與發行簽章不符');
}
module.exports={readSignedManifest,verifyInstalledPackage,assertCatalogSignature,loadPublicKey};
