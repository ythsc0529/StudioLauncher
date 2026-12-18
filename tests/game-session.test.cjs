'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),{EventEmitter}=require('node:events');
const {GameSession}=require('../lib/game-session.cjs');
function post(port,token,endpoint,data,headers={}){return new Promise((resolve,reject)=>{
    const body=JSON.stringify(data);const req=http.request({host:'127.0.0.1',port,path:endpoint,method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','Content-Length':Buffer.byteLength(body),...headers}},res=>{let text='';res.on('data',chunk=>text+=chunk);res.on('end',()=>resolve({status:res.statusCode,body:text?JSON.parse(text):null}));});req.on('error',reject);req.end(body);
});}
test('game bootstrap is process-bound, one-use and does not put user credentials in process arguments',async t=>{
    const game=new GameSession();t.after(()=>game.stop());let options,child,requests;
    const work=game.start('Game.exe',{user:{uid:'qa-only',stsTokenManager:{refreshToken:'test-only'}}},{spawnProcess:(_exe,args,settings)=>{
        assert.deepEqual(args,[]);options=settings;child=new EventEmitter();child.pid=9123;child.kill=()=>{child.emit('exit',0);};
        requests=(async()=>{await new Promise(setImmediate);const port=Number(options.env.NEONCARD_LAUNCH_PORT),token=options.env.NEONCARD_LAUNCH_TOKEN;
            assert.equal((await post(port,'wrong','/bootstrap',{pid:9123})).status,403);
            assert.equal((await post(port,token,'/bootstrap',{pid:1})).status,403);
            assert.equal((await post(port,token,'/bootstrap',{pid:9123},{Origin:'https://other.test'})).status,403);
            const boot=await post(port,token,'/bootstrap',{pid:9123});assert.equal(boot.body.user.uid,'qa-only');
            assert.equal((await post(port,token,'/bootstrap',{pid:9123})).status,404);
            assert.equal((await post(port,token,'/ready',{pid:9123})).status,200);
            game.focus();assert.equal((await post(port,token,'/command',{pid:9123})).body.command,'focus');
        })();return child;
    }});
    await work;await requests;assert.equal(game.running,true);assert.equal(options.windowsHide,true);assert.equal(options.env.ELECTRON_RUN_AS_NODE,undefined);
});
test('exit before the ready handshake rejects launch and closes its loopback channel',async()=>{
    const game=new GameSession();
    await assert.rejects(game.start('Game.exe',{}, {spawnProcess:()=>{const child=new EventEmitter();child.pid=8912;child.kill=()=>{};setImmediate(()=>child.emit('exit',1));return child;}}),/啟動未完成/);
    assert.equal(game.server,null);assert.equal(game.running,false);
});
