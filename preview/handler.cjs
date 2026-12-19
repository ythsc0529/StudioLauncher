'use strict';
const fs = require('node:fs');
const path = require('node:path');
const releaseHistory = require('../ui/release-history.js');
const ui = path.resolve(__dirname, '../ui');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp' };
const fixture = `<script>
window.STUDIO_PREVIEW=true;
(()=>{
 const latest=new URLSearchParams(location.search).get('edition')==='exe'?${JSON.stringify(require('../config/windows-game-release.json'))}:${JSON.stringify(releaseHistory.releases[0])};
 const packageSize=latest.version==='2.9.0'?480092474:126000000;
 const state={launcherVersion:${JSON.stringify(require('../package.json').version)},library:'本機預覽 / 隔離遊戲資料',development:true,catalogError:'',checking:false,launching:false,integrity:{phase:'unchecked',damaged:0},games:[{id:'neoncard',title:'霓虹牌',version:latest.version,size:packageSize,notes:latest.notes,announcement:latest}],installed:null,progress:null,running:false,launcherUpdate:{phase:'current',blocking:false}};
 const updateMode=new URLSearchParams(location.search).get('launcherUpdate');
 if(['checking','downloading','downloaded','error','installing'].includes(updateMode))state.launcherUpdate={phase:updateMode,blocking:true,required:updateMode!=='checking',version:updateMode==='checking'?undefined:'0.1.6',percent:updateMode==='downloading'?42:100,message:'本機預覽：更新連線中斷，請重試。'};
 const mode=new URLSearchParams(location.search).get('state');
 if(['installed','update','running','error','tampered','checking-files'].includes(mode))state.installed={id:'neoncard',version:mode==='update'?'2.8.28':latest.version};
 if(['downloading','paused','verifying','pending','ready','download-error'].includes(mode)){state.progress={id:'neoncard',version:latest.version,phase:mode==='download-error'?'error':mode,completed:['verifying','pending','ready'].includes(mode)?packageSize:Math.floor(packageSize*.42),total:packageSize,speed:8500000,error:mode==='download-error'?'本機預覽：下載連線中斷，請繼續下載。':undefined};if(mode==='ready')state.installed={id:'neoncard',version:latest.version};}
 if(mode==='tampered')state.integrity={phase:'repair-required',damaged:2};
 if(mode==='checking-files'){state.integrity={phase:'checking',damaged:0};state.launching=true;}
 if(mode==='running')state.running=true;
 if(mode==='error')state.catalogError='本機離線情境：更新站暫時無法連接';
 let listener=()=>{},timer,authListener=()=>{},currentUser=null; const authMode=new URLSearchParams(location.search).get('auth')||'first'; if(authMode==='restored')currentUser={uid:'preview-only',displayName:'預覽玩家'};
 const emit=()=>listener(structuredClone(state));
 if(mode==='downloading'&&new URLSearchParams(location.search).get('chart')==='live'){
  state.progress.total=8*1024**3;state.progress.completed=state.progress.total*.42;
  let sample=0;timer=setInterval(()=>{sample++;state.progress.speed=Math.max(0,Math.round((46+25*Math.sin(sample/8)+12*Math.sin(sample/3))*1024**2));state.progress.completed+=state.progress.speed*.3;if(state.progress.completed>=state.progress.total){clearInterval(timer);state.progress.completed=state.progress.total;state.progress.phase='ready';state.installed={id:'neoncard',version:latest.version};}emit()},300);
 }
 window.DesktopBridge={isDesktop:true,getState:async()=>structuredClone(state),onState(fn){listener=fn;return()=>{}},checkUpdates:async()=>structuredClone(state),
 chooseLibrary:async()=>structuredClone(state),
 install:async()=>{clearInterval(timer);state.progress={id:'neoncard',version:latest.version,phase:'downloading',completed:state.progress?.completed||0,total:state.progress?.total||packageSize,speed:8500000};timer=setInterval(()=>{state.progress.completed=Math.min(state.progress.total,state.progress.completed+8500000);if(state.progress.completed===state.progress.total){clearInterval(timer);state.progress.phase='ready';state.integrity={phase:'unchecked',damaged:0};state.installed={id:'neoncard',version:latest.version}}emit()},400);emit();return structuredClone(state)},
 pause:async()=>{clearInterval(timer);if(state.progress)state.progress.phase='paused';emit()},
 launch:async()=>{location.href='/preview/launcher-intro.html'+(innerWidth<600?'?mobile':'')},verify:async()=>{if(state.integrity.phase==='repair-required'){state.integrity={phase:'repairing',damaged:2};await window.DesktopBridge.install();return {damaged:2}}return {damaged:0}},openFolder:async()=>{},uninstall:async()=>{state.installed=null;state.progress=null;emit()},
 signInWithGoogle:async()=>{throw new Error('此頁為隔離預覽，正式 Google 登入請使用 Windows 啟動器。')},cancelLogin:async()=>{},updateLauncher:async()=>{state.launcherUpdate={phase:'checking',blocking:true};emit();setTimeout(()=>{state.launcherUpdate={phase:'downloading',blocking:true,required:true,version:'0.1.6',percent:0};emit();setTimeout(()=>{state.launcherUpdate={phase:'downloaded',blocking:true,required:true,version:'0.1.6',percent:100};emit()},1400)},500);return structuredClone(state.launcherUpdate)},installLauncherUpdate:async()=>{state.launcherUpdate={phase:'installing',blocking:true,required:true,version:'0.1.6',percent:100};emit();return structuredClone(state.launcherUpdate)}};
 window.AuthManager={onAuthChanged(fn,onError){authListener=fn;if(authMode==='loading')return()=>{};if(authMode==='error'){onError();return()=>{}}fn(currentUser);return()=>{authListener=()=>{}}},signOut:async()=>{currentUser=null;authListener(null)},signInWithGoogle:async()=>{if(authMode==='failure')throw new Error('預覽情境：Google 登入未完成，請重試。');if(authMode==='cancelled')throw new Error('已取消 Google 登入');currentUser={uid:'preview-only',displayName:'預覽玩家'};authListener(currentUser)}};
})();
</script>`;
function desktopPreview(req, res, url) {
    if (url.pathname === '/preview/download.html') {
        const version = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../package.json'), 'utf8')).version;
        const html = fs.readFileSync(path.resolve(__dirname, '../web/index.html'), 'utf8').replaceAll('{{VERSION}}', version).replace('<head>', '<head><base href="/desktop-ui/">');
        res.setHeader('Content-Type', types['.html']); res.setHeader('Cache-Control', 'no-store'); res.end(html); return true;
    }
    if (url.pathname === '/preview/launcher.html' || url.pathname === '/preview/launcher-intro.html') {
        const intro = url.pathname.includes('intro');
        const query = new URLSearchParams(url.searchParams); query.delete('mobile');
        const source = `/desktop-ui/${intro ? 'intro' : 'index'}.html?${query}`;
        res.setHeader('Content-Type', types['.html']);res.setHeader('Cache-Control','no-store');
        if (!intro && !url.searchParams.has('mobile')) { res.end(render('index.html')); return true; }
        const width = url.searchParams.has('mobile') ? 'min(390px,100vw)' : '100%';
        const controls = intro ? '<button onclick="frame.contentWindow.IntroPreview.play()">重播完整片頭</button><button onclick="frame.contentWindow.IntroPreview.seek(2200)">對峙與特寫</button><button onclick="frame.contentWindow.IntroPreview.seek(3300)">抽牌斜格</button><button onclick="frame.contentWindow.IntroPreview.seek(4500)">落牌跨頁</button><button onclick="frame.contentWindow.IntroPreview.seek(6000)">遊戲標題</button>' : '<span>隔離介面預覽 · 下載為測試資料</span>';
        res.end(`<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>本機試映 / ${intro?'漫畫啟動片頭':'工作室啟動器'}</title><style>body{margin:0;background:#d2d3cb;font:12px system-ui}header{padding:8px;display:flex;flex-wrap:wrap;gap:6px;min-height:44px;box-sizing:border-box;background:#fffdf7;border-bottom:2px solid}button{font:inherit;padding:5px 8px;border:2px solid;background:#f3c644;cursor:pointer}iframe{display:block;margin:auto;width:${width};height:calc(100vh - 70px);border:0;background:#fffdf7}</style></head><body><header>${controls}</header><iframe id="frame" src="${source.replaceAll('&','&amp;')}" title="本機隔離試映"></iframe></body></html>`);return true;
    }
    if (url.pathname==='/preview/game-update.html') {
        const fixture=path.resolve(__dirname,'../artifacts/game-update-preview.html');
        if(!fs.existsSync(fixture)){res.writeHead(404);res.end();return true;}
        res.setHeader('Content-Type',types['.html']);res.setHeader('Cache-Control','no-store');res.end(fs.readFileSync(fixture));return true;
    }
    if (/^\/pic\/updates\/\d+\.\d+\.\d+\.svg$/.test(url.pathname)) {
        res.setHeader('Content-Type','image/svg+xml');res.end(fs.readFileSync(path.join(ui,'update-art',path.basename(url.pathname))));return true;
    }
    if (!url.pathname.startsWith('/desktop-ui/')) return false;
    const file = url.pathname.slice('/desktop-ui/'.length);
    if (/^update-art\/\d+\.\d+\.\d+\.svg$/.test(file)) {res.setHeader('Content-Type','image/svg+xml');res.end(fs.readFileSync(path.join(ui,file)));return true;}
    if (!/^(?:index\.html|intro\.html|launcher\.css|intro\.css|art\.js|release-history\.js|download-history\.js|launcher\.js|update-gate\.js|intro\.js|studio\.png|fps-key-art\.webp)$/.test(file)) { res.writeHead(404);res.end();return true; }
    res.setHeader('Content-Type',types[path.extname(file)]);res.setHeader('Cache-Control','no-store');
    res.end(file.endsWith('.html')?render(file):fs.readFileSync(path.join(ui,file)));return true;
}
function render(file) {
    let html=fs.readFileSync(path.join(ui,file),'utf8');
    html=html.replace(/<script src="(?:https:[^"]+|shared\/[^"]+)"[^>]*><\/script>/g,'');
    return html.replace('<head>','<head><base href="/desktop-ui/">'+fixture);
}
module.exports={desktopPreview};
