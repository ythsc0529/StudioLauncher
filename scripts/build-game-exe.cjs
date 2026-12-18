'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const crypto=require('node:crypto');
const {build,Platform,Arch}=require('electron-builder');
const {hashFile}=require('../lib/install-manager.cjs');
const {normalize,releases}=require('../ui/release-history.js');
const root=path.resolve(__dirname,'..');
const directories=['css','js','pic','hao_pic','item_pic','race_pic','logo','audio'];
const html=['index','balance','game','characters','missions','pass','player','privacy','profile','redeem','shop','story_menu','story_runner','strategy','team','treasure','trial'].map(name=>name+'.html');
async function walk(directory,prefix=''){
    const entries=[];
    for(const item of await fs.readdir(directory,{withFileTypes:true})){
        const relative=prefix?prefix+'/'+item.name:item.name;
        if(item.isSymbolicLink())throw Error('建置來源不可包含連結：'+relative);
        if(item.isDirectory())entries.push(...await walk(path.join(directory,item.name),relative));
        else if(item.isFile())entries.push(relative);
    }
    return entries.sort();
}
async function copy(source,target){await fs.mkdir(path.dirname(target),{recursive:true});await fs.copyFile(source,target);}
async function buildGameExe(sourceRoot,{version,outputRoot=path.join(root,'artifacts','game-exe'),keyFile=process.env.NEONCARD_PACKAGE_KEY||path.join(root,'artifacts','signing','game-private.pem')}={}){
    if(!sourceRoot)throw Error('請明確提供 --source 遊戲來源');
    const source=path.resolve(sourceRoot),metadata=JSON.parse(await fs.readFile(path.join(source,'version.json'),'utf8'));
    version=version||metadata.version;
    if(!/^\d+\.\d+\.\d+$/.test(version))throw Error('Windows遊戲版號錯誤');
    const privateKey=await fs.readFile(keyFile,'utf8');
    const expectedPublic=await fs.readFile(path.join(root,'config','game-package-public.pem'),'utf8');
    if(crypto.createPublicKey(privateKey).export({type:'spki',format:'pem'})!==expectedPublic)throw Error('遊戲簽章金鑰不符');
    const project=path.join(outputRoot,'source-'+version+'-'+crypto.randomBytes(4).toString('hex'));
    await fs.mkdir(project,{recursive:true});
    for(const file of [...html,'manifest.json'])await copy(path.join(source,file),path.join(project,'game',file));
    for(const directory of directories)for(const file of await walk(path.join(source,directory))){
        if(/\.(?:map|log|bak|tmp)$/i.test(file))continue;
        await copy(path.join(source,directory,file),path.join(project,'game',directory,file));
    }
    // Desktop-only snapshot: preserve Web/Android source and unrelated local drafts.
    const indexFile=path.join(project,'game','index.html');
    let index=await fs.readFile(indexFile,'utf8');index=index.replace(/window.APP_VERSION\s*=\s*"[^"]+"/,`window.APP_VERSION = "${version}"`);
    await fs.writeFile(indexFile,index);
    for(const file of ['main.cjs','preload.cjs'])await copy(path.join(root,'game-runtime',file),path.join(project,file==='main.cjs'?'main.cjs':'game-preload.cjs'));
    for(const file of ['protocol-response.cjs','paths.cjs','game-storage.cjs'])await copy(path.join(root,'lib',file),path.join(project,'lib',file));
    for(const file of ['intro.html','intro.js','intro.css','art.js','studio.png'])await copy(path.join(root,'ui',file),path.join(project,'ui',file));
    await copy(path.join(root,'game-runtime','bootstrap.js'),path.join(project,'ui','game-bootstrap.js'));
    const intro=path.join(project,'ui','intro.html');
    await fs.writeFile(intro,(await fs.readFile(intro,'utf8')).replace('<head>','<head><script src="game-bootstrap.js"></script>'));
    const introCode=path.join(project,'ui','intro.js');
    await fs.writeFile(introCode,(await fs.readFile(introCode,'utf8')).replace('window.DesktopBridge.getLaunchContext()', 'window.NeonCardDesktopSession.then(()=>window.DesktopBridge.getLaunchContext())'));
    await fs.writeFile(path.join(project,'package.json'),JSON.stringify({name:'neoncard-game',productName:'霓虹牌',version,main:'main.cjs',private:true,description:'霓虹牌 Windows 遊戲',author:'隨便你工作室'},null,2));
    const dist=path.join(outputRoot,'dist-'+version+'-'+crypto.randomBytes(4).toString('hex'));
    await build({targets:Platform.WINDOWS.createTarget(['dir'],Arch.x64),projectDir:project,config:{
        electronVersion:require('../package.json').devDependencies.electron,electronDist:path.join(root,'node_modules','electron','dist'),
        appId:'studio.uptoyou.neoncard',productName:'霓虹牌',executableName:'NeonCard',directories:{output:dist},files:['**/*'],asar:true,compression:'normal',npmRebuild:false,
        electronFuses:{runAsNode:false,enableNodeOptionsEnvironmentVariable:false,enableNodeCliInspectArguments:false,enableEmbeddedAsarIntegrityValidation:true,onlyLoadAppFromAsar:true},
        win:{target:'dir',icon:path.join(root,'ui','studio.png'),signAndEditExecutable:true},publish:null
    }});
    const unpacked=path.join(dist,'win-unpacked');
    const feedRoot=path.join(outputRoot,'feed');
    const packageRoot=path.join(feedRoot,'neoncard',version);
    const files=[];
    for(const file of await walk(unpacked)){
        const target=path.join(packageRoot,file);await copy(path.join(unpacked,file),target);
        files.push({path:file,size:(await fs.stat(target)).size,sha256:await hashFile(target),url:`neoncard/${version}/${file.split('/').map(encodeURIComponent).join('/')}`});
    }
    const manifest={schema:1,id:'neoncard',version,format:'win-exe-v1',entry:'NeonCard.exe',files:files.map(({path,size,sha256})=>({path,size,sha256}))};
    const bytes=Buffer.from(JSON.stringify(manifest));
    const signedManifest={payload:bytes.toString('base64'),signature:crypto.sign(null,bytes,privateKey).toString('base64')};
    const release=JSON.parse(await fs.readFile(path.join(root,'config/windows-game-release.json'),'utf8'));
    if(release.version!==version)throw Error('請先準備符合 Windows 遊戲版號的完整更新文章與宣傳圖');
    const catalog={schema:1,games:[{id:'neoncard',title:'霓虹牌',version,format:'win-exe-v1',entry:'NeonCard.exe',notes:release.notes,announcement:release,history:normalize(releases),signedManifest,files}]};
    await fs.writeFile(path.join(feedRoot,'catalog.json'),JSON.stringify(catalog));
    const report={version,source,project,unpacked,feedRoot,executable:path.join(packageRoot,'NeonCard.exe'),files:files.length,bytes:files.reduce((n,file)=>n+file.size,0)};
    await fs.writeFile(path.join(outputRoot,'build-report.json'),JSON.stringify(report,null,2));
    return report;
}
if(require.main===module){const option=name=>{const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:undefined;};buildGameExe(option('--source'),{version:option('--version'),outputRoot:option('--output')}).then(report=>console.log(JSON.stringify(report))).catch(error=>{console.error(error.message);process.exitCode=1;});}
module.exports={buildGameExe};
