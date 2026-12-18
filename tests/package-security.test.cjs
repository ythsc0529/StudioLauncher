'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {readSignedManifest,verifyInstalledPackage,assertCatalogSignature}=require('../lib/package-security.cjs');
const {InstallManager,hashFile}=require('../lib/install-manager.cjs');
async function fixture(t){
    const directory=await fs.mkdtemp(path.join(os.tmpdir(),'neoncard-package-'));
    t.after(()=>fs.rm(directory,{recursive:true,force:true}));
    const manager=new InstallManager(directory),receipt={id:'neoncard',version:'2.9.0',entry:'NeonCard.exe',format:'win-exe-v1'};
    const versionRoot=manager.versionRoot(receipt);await fs.mkdir(path.join(versionRoot,'resources'),{recursive:true});
    await fs.writeFile(path.join(versionRoot,'NeonCard.exe'),'verified executable fixture');await fs.writeFile(path.join(versionRoot,'resources','app.asar'),'verified game data');
    const files=[];for(const relative of ['NeonCard.exe','resources/app.asar']){const file=path.join(versionRoot,relative);files.push({path:relative,size:(await fs.stat(file)).size,sha256:await hashFile(file)});}
    const payload=Buffer.from(JSON.stringify({schema:1,id:receipt.id,version:receipt.version,format:receipt.format,entry:receipt.entry,files}));
    const {publicKey,privateKey}=crypto.generateKeyPairSync('ed25519');
    receipt.signedManifest={payload:payload.toString('base64'),signature:crypto.sign(null,payload,privateKey).toString('base64')};receipt.files=files;
    return {directory,manager,receipt,versionRoot,publicKey,privateKey};
}
test('a signed executable package validates every immutable file and works from its cached signature',async t=>{
    const f=await fixture(t);assert.equal(readSignedManifest(f.receipt.signedManifest,f.publicKey).entry,'NeonCard.exe');
    assert.deepEqual((await verifyInstalledPackage(f.manager,f.receipt,[],f.publicKey)).damaged,[]);
    assert.doesNotThrow(()=>assertCatalogSignature(f.receipt,f.publicKey));
});
test('modified game values, deleted EXE and injected DLL are detected; editing local hashes cannot authorize them',async t=>{
    const f=await fixture(t);const archive=path.join(f.versionRoot,'resources','app.asar');
    await fs.writeFile(archive,'modified attack value');f.receipt.files[1].size=21;f.receipt.files[1].sha256=await hashFile(archive);
    await fs.unlink(path.join(f.versionRoot,'NeonCard.exe'));await fs.writeFile(path.join(f.versionRoot,'rogue.dll'),'extra');
    const {damaged}=await verifyInstalledPackage(f.manager,f.receipt,[],f.publicKey);
    assert.ok(damaged.includes('resources/app.asar'));assert.ok(damaged.includes('NeonCard.exe'));assert.ok(damaged.includes('rogue.dll'));
});
test('a forged manifest, altered launch entry and changed catalog payload fail verification',async t=>{
    const f=await fixture(t);const forged={...f.receipt.signedManifest,payload:Buffer.from(f.receipt.signedManifest.payload,'base64').toString().replace('NeonCard.exe','OtherGame.exe')};
    forged.payload=Buffer.from(forged.payload).toString('base64');assert.throws(()=>readSignedManifest(forged,f.publicKey),/簽章/);
    await assert.rejects(verifyInstalledPackage(f.manager,{...f.receipt,entry:'Other.exe'},[],f.publicKey),/已變更/);
    assert.throws(()=>assertCatalogSignature({...f.receipt,files:[{...f.receipt.files[0],sha256:'b'.repeat(64)}]},f.publicKey),/簽章不符/);
    await assert.rejects(verifyInstalledPackage(f.manager,{...f.receipt,format:'web-v1'},[f.receipt],f.publicKey),/舊版/);
});
test('legacy receipts cannot supply their own trusted hashes',async t=>{
    const f=await fixture(t);const legacy={...f.receipt,format:'web-v1'};
    await assert.rejects(verifyInstalledPackage(f.manager,legacy,[],f.publicKey),/無法確認/);
    const catalog=[{...legacy,files:f.receipt.files.map(file=>({...file}))}];
    await fs.writeFile(path.join(f.versionRoot,'resources','app.asar'),'tampered');legacy.files[1]={path:'resources/app.asar',size:8,sha256:await hashFile(path.join(f.versionRoot,'resources','app.asar'))};
    assert.ok((await verifyInstalledPackage(f.manager,legacy,catalog,f.publicKey)).damaged.includes('resources/app.asar'));
});
test('junctions do not bypass package verification or include files outside the game root',async t=>{
    const f=await fixture(t);const outside=path.join(f.directory,'outside');await fs.mkdir(outside);await fs.writeFile(path.join(outside,'extra.txt'),'outside');
    await fs.symlink(outside,path.join(f.versionRoot,'injected'),'junction');
    assert.ok((await verifyInstalledPackage(f.manager,f.receipt,[],f.publicKey)).damaged.includes('injected'));
});
