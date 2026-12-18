'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http');
const {downloadResponse}=require('../lib/download-http.cjs');
async function serverFor(t,handler){const server=http.createServer(handler);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>{server.closeAllConnections();return new Promise(resolve=>server.close(resolve));});return 'http://127.0.0.1:'+server.address().port;}
test('healthy slow transfers may exceed the inactivity timeout while preserving Range metadata',async t=>{
 const url=await serverFor(t,(_req,res)=>{res.writeHead(206,{'Content-Range':'bytes 2-7/10','Content-Length':'6'});res.flushHeaders();let count=0;const timer=setInterval(()=>{res.write(String(count++));if(count===6){clearInterval(timer);res.end();}},80);res.on('close',()=>clearInterval(timer));});
 const started=Date.now(),response=await downloadResponse(url,{inactivityTimeout:300,headers:{Range:'bytes=2-7'}});assert.equal(response.status,206);assert.equal(response.headers.get('content-range'),'bytes 2-7/10');assert.equal(await response.text(),'012345');assert.ok(Date.now()-started>300);
});
test('a connected transfer that stops delivering bytes times out',async t=>{
 const url=await serverFor(t,(_req,res)=>{res.writeHead(200);res.flushHeaders();});
 const response=await downloadResponse(url,{inactivityTimeout:100});await assert.rejects(response.text(),/逾時|abort/i);
});
test('manual pause aborts a slow stream immediately without waiting for inactivity',async t=>{
 const url=await serverFor(t,(_req,res)=>{res.writeHead(200);res.write('first');});
 const controller=new AbortController(),response=await downloadResponse(url,{signal:controller.signal,inactivityTimeout:30000});controller.abort(Error('paused'));await assert.rejects(response.text(),/paused|abort/i);
});
