'use strict';
const {app,BrowserWindow,protocol,session,ipcMain,shell,net,dialog}=require('electron');
const fs=require('node:fs/promises');
const path=require('node:path');
const http=require('node:http');
const {fileResponse}=require('./lib/protocol-response.cjs');
const {inside,writeJSON}=require('./lib/paths.cjs');
const {gameStorage}=require('./lib/game-storage.cjs');
const origin='neoncard://studio';
const port=Number(process.env.NEONCARD_LAUNCH_PORT),token=process.env.NEONCARD_LAUNCH_TOKEN;
delete process.env.NEONCARD_LAUNCH_PORT;delete process.env.NEONCARD_LAUNCH_TOKEN;
const dataRoot=process.env.NEONCARD_GAME_DATA||path.join(app.getPath('appData'),'UptoyouStudio','NeonCardGame');
delete process.env.NEONCARD_GAME_DATA;
require('node:fs').mkdirSync(dataRoot,{recursive:true});
app.setPath('userData',dataRoot);
protocol.registerSchemesAsPrivileged([{scheme:'neoncard',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true}}]);
let game,bootstrap,accountSeed,storageFile,readySent=false;
function request(endpoint,extra={}){return new Promise((resolve,reject)=>{
    const body=JSON.stringify({pid:process.pid,...extra});
    const req=http.request({host:'127.0.0.1',port,path:endpoint,method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)}},res=>{
        if(res.statusCode!==200){res.resume();return reject(Error('啟動交接失敗'));}
        res.setEncoding('utf8');let data='';res.on('data',chunk=>{data+=chunk;if(data.length>100000){req.destroy();reject(Error('啟動交接資料過大'));}});res.on('end',()=>{try{resolve(JSON.parse(data||'{}'));}catch{reject(Error('啟動交接失敗'));}});
    });req.setTimeout(10000,()=>req.destroy());req.on('error',()=>reject(Error('無法連接啟動器')));req.end(body);
});}
app.whenReady().then(async()=>{
    if(!Number.isInteger(port)||port<1||port>65535||typeof token!=='string'||token.length!==43){dialog.showErrorBox('請從啟動器開啟','請在隨便你工作室啟動器中按「開始遊戲」。');return app.quit();}
    bootstrap=await request('/bootstrap');
    if(!bootstrap.user?.uid||!bootstrap.user?.apiKey||!bootstrap.user?.stsTokenManager?.refreshToken)throw Error('啟動器登入尚未完成，請重新登入');
    storageFile=path.join(dataRoot,'storage-'+require('node:crypto').createHash('sha256').update(bootstrap.user.uid).digest('hex')+'.json');
    let saved;
    try{saved=gameStorage(JSON.parse(await fs.readFile(storageFile,'utf8')));}catch{saved=gameStorage(bootstrap.storage);}
    accountSeed={user:bootstrap.user,settings:saved.neonCardSettings||bootstrap.settings,storage:saved};bootstrap.user=null;bootstrap.storage=null;
    const browserSession=session.fromPartition('game-'+require('node:crypto').randomBytes(12).toString('hex'));
    browserSession.setPermissionRequestHandler((_c,_p,callback)=>callback(false));browserSession.setPermissionCheckHandler(()=>false);
    browserSession.protocol.handle('neoncard',async request=>{
        try{
            const url=new URL(request.url);if(url.hostname!=='studio'||request.method!=='GET')return new Response('',{status:403});
            let file;
            if(url.pathname.startsWith('/games/neoncard/')){
                const relative=decodeURIComponent(url.pathname.slice('/games/neoncard/'.length));
                if(relative==='capacitor.js')return new Response('',{headers:{'Content-Type':'application/javascript'}});
                file=inside(path.join(__dirname,'game'),relative);
            }else file=inside(path.join(__dirname,'ui'),decodeURIComponent(url.pathname.slice(1))||'intro.html');
            const response=await fileResponse(file,request,(url,options)=>net.fetch(url,options));
            const headers=new Headers(response.headers);headers.set('Cache-Control','no-store');headers.set('X-Content-Type-Options','nosniff');
            headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline' https://www.gstatic.com https://apis.google.com https://unpkg.com/peerjs@1.5.2/dist/peerjs.min.js; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; media-src 'self' blob:; connect-src 'self' https: wss:; frame-src 'self' https://*.firebaseapp.com https://accounts.google.com; object-src 'none'; base-uri 'self'");
            return new Response(response.body,{status:response.status,headers});
        }catch{return new Response('',{status:404});}
    });
    game=new BrowserWindow({title:'霓虹牌',width:1280,height:820,fullscreen:true,show:false,autoHideMenuBar:true,backgroundColor:'#fffdf7',icon:path.join(__dirname,'ui/studio.png'),webPreferences:{preload:path.join(__dirname,'game-preload.cjs'),session:browserSession,contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,autoplayPolicy:'no-user-gesture-required'}});
    game.webContents.setWindowOpenHandler(({url})=>{if(/^https:\/\/(?:uptocard\.netlify\.app|play\.google\.com)(?:\/|$)/.test(url))void shell.openExternal(url);return {action:'deny'};});
    game.webContents.on('will-navigate',(event,url)=>{if(!url.startsWith(origin+'/'))event.preventDefault();});game.webContents.on('will-attach-webview',event=>event.preventDefault());
    function handle(name,callback){ipcMain.handle('game:'+name,event=>{if(event.sender!==game.webContents||event.senderFrame!==game.webContents.mainFrame||!event.senderFrame.url.startsWith(origin+'/'))throw Error('無效的視窗來源');return callback();});}
    handle('context',()=>({entry:origin+'/games/neoncard/index.html',version:bootstrap.version}));
    handle('seed',()=>{if(!accountSeed)return null;const result=accountSeed;accountSeed=null;return result;});
    handle('quit',()=>{game.close();});handle('show-launcher',async()=>{await request('/show-launcher');game.minimize();});
    let closing=false,saving=false;
    game.on('close',event=>{
        if(closing)return;
        event.preventDefault();if(saving)return;saving=true;
        Promise.race([game.webContents.executeJavaScript("Object.fromEntries(Object.entries(localStorage).filter(([key])=>!(/firebase|token|password|credential|^auth/i.test(key))))"),new Promise(resolve=>setTimeout(()=>resolve(null),1500))])
            .then(async storage=>{if(!storage)return;const saved=gameStorage(storage);await writeJSON(storageFile,saved);if(typeof saved.neonCardSettings==='string')await request('/settings',{settings:saved.neonCardSettings});}).catch(()=>{}).finally(()=>{closing=true;game.close();});
    });
    game.once('ready-to-show',()=>{if(bootstrap.background!==true)game.show();});game.once('closed',()=>app.quit());
    await game.loadURL(origin+'/intro.html');
    if(!readySent){readySent=true;await request('/ready');}
    let missed=0,polling=false;
    const poll=setInterval(async()=>{
        if(polling)return;polling=true;
        try{const {command}=await request('/command');missed=0;if(command==='focus'&&!game.isDestroyed()){game.show();game.focus();}}
        catch{if(++missed>=3)app.quit();}finally{polling=false;}
    },750);
    app.once('before-quit',()=>clearInterval(poll));
}).catch(()=>{dialog.showErrorBox('霓虹牌無法啟動','啟動交接未完成，請回到啟動器重新登入或修復遊戲後再試。');app.quit();});
app.on('window-all-closed',()=>app.quit());
