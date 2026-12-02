'use strict';
const fs = require('node:fs');
const path = require('node:path');
const ui = path.resolve(__dirname, '../ui');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp' };
const fixture = `<script>
window.STUDIO_PREVIEW=true;
(()=>{
 const state={launcherVersion:'0.1.4',library:'本機預覽 / 隔離遊戲資料',development:true,catalogError:'',checking:false,games:[{id:'neoncard',title:'霓虹牌',version:'2.8.13',size:126000000,notes:['漫畫書式選章：雙頁翻閱、書櫃換書與閱讀轉場。','七章原創漫畫，讓每場對決都有故事。','Windows 啟動器：下載、更新與漫畫開場。']}],installed:null,progress:null,running:false,launcherUpdate:{phase:'current',blocking:false}};
 const updateMode=new URLSearchParams(location.search).get('launcherUpdate');
 if(['checking','downloading','downloaded','error','installing'].includes(updateMode))state.launcherUpdate={phase:updateMode,blocking:true,required:updateMode!=='checking',version:updateMode==='checking'?undefined:'0.1.5',percent:updateMode==='downloading'?42:100,message:'本機預覽：更新連線中斷，請重試。'};
 const mode=new URLSearchParams(location.search).get('state');
 if(['installed','update','running','error'].includes(mode))state.installed={id:'neoncard',version:mode==='update'?'2.8.12':'2.8.13'};
 if(['downloading','paused','verifying','pending','ready','download-error'].includes(mode)){state.progress={id:'neoncard',version:'2.8.13',phase:mode==='download-error'?'error':mode,completed:['verifying','pending','ready'].includes(mode)?126000000:52920000,total:126000000,speed:8500000,error:mode==='download-error'?'本機預覽：下載連線中斷，請繼續下載。':undefined};if(mode==='ready')state.installed={id:'neoncard',version:'2.8.13'};}
 if(mode==='running')state.running=true;
 if(mode==='error')state.catalogError='本機離線情境：更新站暫時無法連接';
 let listener=()=>{},timer,authListener=()=>{},currentUser=null; const authMode=new URLSearchParams(location.search).get('auth')||'first'; if(authMode==='restored')currentUser={uid:'preview-only',displayName:'預覽玩家'};
 const emit=()=>listener(structuredClone(state));
 window.DesktopBridge={isDesktop:true,getState:async()=>structuredClone(state),onState(fn){listener=fn;return()=>{}},checkUpdates:async()=>structuredClone(state),
 chooseLibrary:async()=>structuredClone(state),
 install:async()=>{clearInterval(timer);state.progress={id:'neoncard',version:'2.8.13',phase:'downloading',completed:state.progress?.completed||0,total:126000000,speed:8500000};timer=setInterval(()=>{state.progress.completed=Math.min(state.progress.total,state.progress.completed+8500000);if(state.progress.completed===state.progress.total){clearInterval(timer);state.progress.phase='ready';state.installed={id:'neoncard',version:'2.8.13'}}emit()},400);emit();return structuredClone(state)},
 pause:async()=>{clearInterval(timer);if(state.progress)state.progress.phase='paused';emit()},
 launch:async()=>{location.href='/preview/launcher-intro.html'+(innerWidth<600?'?mobile':'')},verify:async()=>({damaged:0}),openFolder:async()=>{},uninstall:async()=>{state.installed=null;state.progress=null;emit()},
 signInWithGoogle:async()=>{throw new Error('此頁為隔離預覽，正式 Google 登入請使用 Windows 啟動器。')},cancelLogin:async()=>{},updateLauncher:async()=>{state.launcherUpdate={phase:'checking',blocking:true};emit();setTimeout(()=>{state.launcherUpdate={phase:'downloading',blocking:true,required:true,version:'0.1.5',percent:0};emit();setTimeout(()=>{state.launcherUpdate={phase:'downloaded',blocking:true,required:true,version:'0.1.5',percent:100};emit()},1400)},500);return structuredClone(state.launcherUpdate)},installLauncherUpdate:async()=>{state.launcherUpdate={phase:'installing',blocking:true,required:true,version:'0.1.5',percent:100};emit();return structuredClone(state.launcherUpdate)}};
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
    if (!url.pathname.startsWith('/desktop-ui/')) return false;
    const file = url.pathname.slice('/desktop-ui/'.length);
    if (!/^(?:index\.html|intro\.html|launcher\.css|intro\.css|art\.js|launcher\.js|update-gate\.js|intro\.js|studio\.png|fps-key-art\.webp)$/.test(file)) { res.writeHead(404);res.end();return true; }
    res.setHeader('Content-Type',types[path.extname(file)]);res.setHeader('Cache-Control','no-store');
    res.end(file.endsWith('.html')?render(file):fs.readFileSync(path.join(ui,file)));return true;
}
function render(file) {
    let html=fs.readFileSync(path.join(ui,file),'utf8');
    html=html.replace(/<script src="(?:https:[^"]+|shared\/[^"]+)"[^>]*><\/script>/g,'');
    return html.replace('<head>','<head><base href="/desktop-ui/">'+fixture);
}
module.exports={desktopPreview};
