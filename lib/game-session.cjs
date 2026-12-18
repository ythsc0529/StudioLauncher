'use strict';
const http=require('node:http');
const crypto=require('node:crypto');
const {spawn}=require('node:child_process');
const {EventEmitter}=require('node:events');
class GameSession extends EventEmitter {
    constructor(){super();this.child=null;this.server=null;this.timer=null;this.ready=false;}
    async start(executable,bootstrap,{cwd,userData,spawnProcess=spawn,timeout=30000}={}){
        if(this.child)throw Error('遊戲正在啟動');
        const token=crypto.randomBytes(32).toString('base64url');
        let consumed=false,resolveReady,rejectReady;
        const ready=new Promise((resolve,reject)=>{resolveReady=resolve;rejectReady=reject;});
        this.server=http.createServer(async(req,res)=>{
            res.setHeader('Cache-Control','no-store');
            const auth=Buffer.from(req.headers.authorization||''),expected=Buffer.from('Bearer '+token);
            if(req.headers.origin||req.headers.host!=='127.0.0.1:'+this.server?.address()?.port||auth.length!==expected.length||!crypto.timingSafeEqual(auth,expected)){res.writeHead(403);return res.end();}
            if(req.method!=='POST'){res.writeHead(405);return res.end();}
            try {
                req.setEncoding('utf8');let input='';for await(const chunk of req){input+=chunk;if(input.length>70000){res.writeHead(413);res.end();req.destroy();return;}}
                const data=JSON.parse(input||'{}');
                if(data.pid!==this.child?.pid){res.writeHead(403);return res.end();}
                if(req.url==='/bootstrap'&&!consumed){consumed=true;res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(bootstrap));bootstrap=null;return;}
                if(req.url==='/ready'&&consumed&&!this.ready){this.ready=true;clearTimeout(this.timer);res.writeHead(200);res.end('{}');resolveReady();return;}
                if(req.url==='/command'&&this.ready){const command=this.command||null;this.command=null;res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({command}));return;}
                if(req.url==='/settings'&&this.ready&&typeof data.settings==='string'&&data.settings.length<65536){this.emit('settings',data.settings);res.writeHead(200);res.end('{}');return;}
                if(req.url==='/show-launcher'&&this.ready){this.emit('show-launcher');res.writeHead(200);res.end('{}');return;}
                res.writeHead(404);res.end();
            }catch{res.writeHead(400);res.end();}
        });
        this.server.requestTimeout=5000;
        await new Promise((resolve,reject)=>{this.server.once('error',reject);this.server.listen(0,'127.0.0.1',resolve);});
        const port=this.server.address().port;
        const env={...process.env,NEONCARD_LAUNCH_PORT:String(port),NEONCARD_LAUNCH_TOKEN:token,NEONCARD_GAME_DATA:userData||''};
        // Do not allow parent debug/runtime switches to alter a verified game process.
        for(const name of ['NODE_OPTIONS','ELECTRON_RUN_AS_NODE','ELECTRON_ENABLE_LOGGING','ELECTRON_ENABLE_STACK_DUMPING'])delete env[name];
        this.child=spawnProcess(executable,[],{cwd,env,windowsHide:true,stdio:['ignore','ignore','ignore']});
        this.child.once('error',()=>{rejectReady(Error('無法啟動霓虹牌EXE，請修復後重試'));this.dispose();});
        this.child.once('exit',()=>{const wasReady=this.ready;this.child=null;this.dispose();if(!wasReady)rejectReady(Error('遊戲啟動未完成，請修復後重試'));this.emit('closed');});
        this.timer=setTimeout(()=>{rejectReady(Error('遊戲啟動逾時，請重試'));this.stop();},timeout);
        await ready;
        return this;
    }
    focus(){this.command='focus';}
    dispose(){clearTimeout(this.timer);this.timer=null;this.server?.close();this.server=null;}
    stop(){this.child?.kill();this.dispose();}
    get running(){return !!this.child;}
}
module.exports={GameSession};
