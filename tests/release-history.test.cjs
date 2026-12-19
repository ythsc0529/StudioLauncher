'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const history=require('../ui/release-history.js');
const {validateCatalog}=require('../lib/catalog.cjs');
test('Windows history keeps all 18 confirmed releases and excludes the unpublished 2.8.24',()=>{
    const records=history.normalize(history.releases);
    assert.equal(records.length,18);
    assert.equal(records[0].version,'2.10.0');
    assert.equal(records[0].date,'2026-12-20');
    assert.equal(records.at(-1).version,'2.8.13');
    assert.ok(!records.some(item=>item.version==='2.8.24'));
    assert.equal(new Set(records.map(item=>item.version)).size,records.length);
});
test('remote history rejects impossible dates and deduplicates without losing published fallback records',()=>{
    const record={version:'2.11.0',date:'2026-12-21',title:'新版',notes:['新功能'],art:'invalid'};
    const result=history.forGame({version:'2.11.0',notes:['新功能'],history:[{...record,date:'2026-02-30'},record,{...record,title:'duplicate'}]});
    assert.equal(result.length,19);
    assert.equal(result[0].title,'新版');
    assert.equal(result[0].kind,'patch');
    assert.equal(result[0].image,null);
    assert.equal(result.at(-1).version,'2.8.13');
    assert.deepEqual(history.normalize([{...record,date:'2026-13-01'},{...record,notes:[]}]),[]);
});
test('a future catalog with no publication date gets an undated entry rather than an invented date',()=>{
    const result=history.forGame({version:'2.8.31',notes:['新增功能']});
    assert.equal(result[0].version,'2.8.31');
    assert.equal(result[0].date,null);
});
test('catalog carries bounded publication history and remains compatible with older feeds',()=>{
    const game={id:'neoncard',version:'2.8.29',notes:[],files:[{path:'index.html',url:'neoncard/2.8.29/index.html',size:1,sha256:'a'.repeat(64)}]};
    const source='https://example.test/feed/catalog.json';
    assert.deepEqual(validateCatalog({schema:1,games:[game]},source)[0].history,[]);
    const result=validateCatalog({schema:1,games:[{...game,history:[{version:'2.8.29',date:'2026-12-17',title:'a'.repeat(200),notes:['b'.repeat(700),5]}]}]},source)[0];
    assert.equal(result.history[0].title.length,100);
    assert.equal(result.history[0].notes[0].length,500);
    assert.equal(result.history[0].notes.length,1);
});

test('only major releases carry validated artwork; patches stay text-only',()=>{
    const records=history.normalize(history.releases);
    assert.equal(records.filter(item=>item.image).length,6);
    assert.equal(records.find(item=>item.version==='2.8.28').image,null);
    assert.equal(records.find(item=>item.version==='2.8.27').kind,'major');
    const base={version:'2.9.0',date:'2026-12-20',title:'重大更新',notes:['新模式'],kind:'major'};
    assert.equal(history.normalize([{...base,image:'https://example.test/x.png'}])[0].image,null);
    assert.equal(history.normalize([{...base,image:'https://uptocard.netlify.app/pic/updates/2.9.0.webp'}])[0].image,'https://uptocard.netlify.app/pic/updates/2.9.0.webp');
});

test('full update articles retain bounded sections and remain optional for older releases',()=>{
    const result=history.normalize([{version:'2.9.0',date:'2026-12-20',title:'新玩法',notes:['摘要'],kind:'major',body:[
        {heading:'h'.repeat(150),paragraphs:['完整文章',7,'x'.repeat(1500)]},
        {heading:'空段落',paragraphs:[]},null
    ]}])[0];
    assert.equal(result.body.length,1);
    assert.equal(result.body[0].heading.length,100);
    assert.equal(result.body[0].paragraphs[0],'完整文章');
    assert.equal(result.body[0].paragraphs[1].length,1000);
    assert.deepEqual(history.normalize([{version:'2.8.29',date:'2026-12-17',notes:['舊版摘要']}])[0].body,[]);
});

test('an older feed without article bodies keeps the bundled full article; a new remote article can replace it',()=>{
    const entry={version:'2.8.29',date:'2026-12-17',title:'更新',notes:['摘要'],body:[]};
    const restored=history.forGame({version:'2.8.29',history:[entry],notes:['摘要']}).find(item=>item.version==='2.8.29');
    assert.ok(restored.body.length>1);
    const fresh=history.forGame({version:'2.8.29',history:[{...entry,body:[{heading:'補充說明',paragraphs:['正式補充文章']}]}],notes:['摘要']}).find(item=>item.version==='2.8.29');
    assert.equal(fresh.body[0].paragraphs[0],'正式補充文章');
});
