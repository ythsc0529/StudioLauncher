'use strict';
const {app}=require('electron');
const raw=require('original-fs'),fs=raw.promises,path=require('node:path'),http=require('node:http'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const directory=process.argv[2];app.setPath('userData',path.join(directory,'profile'));
app.whenReady().then(async()=>{
 const {InstallManager,hashFile}=require(path.join(directory,'launcher.asar/lib/install-manager.cjs'));
 const {verifyInstalledPackage,loadPublicKey}=require(path.join(directory,'launcher.asar/lib/package-security.cjs'));
 // Bundled configuration must still be readable inside the launcher's own ASAR.
 assert.match(await loadPublicKey(),/BEGIN PUBLIC KEY/);
 const archive=await fs.readFile(path.join(directory,'game.asar'));
 const exe=Buffer.from('MZ isolated executable fixture');
 const {publicKey,privateKey}=crypto.generateKeyPairSync('ed25519');
 let requests=0,rangeRequests=0;
 const server=http.createServer((req,res)=>{
  requests++;const bytes=req.url.endsWith('.asar')?archive:exe;
  const match=/^bytes=(\d+)-$/.exec(req.headers.range||'');const offset=match?Number(match[1]):0;
  if(match){rangeRequests++;res.writeHead(206,{'Content-Range':'bytes '+offset+'-'+(bytes.length-1)+'/'+bytes.length});}
  else res.writeHead(200);
  res.end(bytes.subarray(offset));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try {
  const files=[['NeonCard.exe',exe],['resources/app.asar',archive]].map(([name,bytes])=>({path:name,size:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),url:'http://127.0.0.1:'+server.address().port+'/'+name}));
  const manifest={schema:1,id:'neoncard',version:'2.9.0',format:'win-exe-v1',entry:'NeonCard.exe',files:files.map(({path,size,sha256})=>({path,size,sha256}))};
  const payload=Buffer.from(JSON.stringify(manifest));const signedManifest={payload:payload.toString('base64'),signature:crypto.sign(null,payload,privateKey).toString('base64')};
  const game={...manifest,files,signedManifest,size:archive.length+exe.length};
  const manager=new InstallManager(path.join(directory,'fresh-library'));
  await manager.install(game);const receipt=await manager.installed(game.id),installed=manager.versionRoot(receipt);
  assert.equal(manager.progress.phase,'ready');
  assert.deepEqual(await fs.readFile(path.join(installed,'resources/app.asar')),archive);
  assert.equal(await hashFile(path.join(installed,'resources/app.asar')),files[1].sha256);
  assert.deepEqual((await verifyInstalledPackage(manager,receipt,[game],publicKey)).damaged,[]);
  // A real ASAR remains a single signed file: tampering and injected files are detected.
  await fs.appendFile(path.join(installed,'resources/app.asar'),'tampered');
  await fs.writeFile(path.join(installed,'injected.dll'),'injected');
  const damaged=(await verifyInstalledPackage(manager,receipt,[game],publicKey)).damaged;
  assert.ok(damaged.includes('resources/app.asar'));assert.ok(damaged.includes('injected.dll'));
  const before=requests;await manager.install(game);
  const repaired=await manager.installed(game.id);assert.notEqual(manager.versionRoot(repaired),installed);
  assert.deepEqual((await verifyInstalledPackage(manager,repaired,[game],publicKey)).damaged,[]);
  assert.equal(requests,before,'valid staged archive and EXE are reused during repair');
  // Reproduce a user whose download stopped midway through the archive.
  const resumed=new InstallManager(path.join(directory,'resumed-library'));
  const stage=path.join(resumed.root,'neoncard/staging/2.9.0/resources');await fs.mkdir(stage,{recursive:true});
  await fs.writeFile(path.join(stage,'app.asar.part'),archive.subarray(0,17));
  await resumed.install(game);assert.equal(rangeRequests,1);
  assert.deepEqual((await verifyInstalledPackage(resumed,await resumed.installed(game.id),[game],publicKey)).damaged,[]);
  assert.equal(process.noAsar,undefined,'ASAR support must stay enabled for the launcher');
  console.log('ASAR install, resume, repair and signed verification passed');
 }finally{await new Promise(resolve=>server.close(resolve));}
 app.quit();
}).catch(error=>{console.error(error.stack);app.exit(1);});
