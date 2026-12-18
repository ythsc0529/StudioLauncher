'use strict';
const fs=require('node:fs'),fsp=fs.promises,path=require('node:path'),os=require('node:os');
const root=path.resolve(__dirname,'..');
const {GameSession}=require('../lib/game-session.cjs');
const {buildGameExe}=require('./build-game-exe.cjs');
function prepareFixture(){
const source=path.join(root,'artifacts/native-exe-fixture');
fs.mkdirSync(source,{recursive:true});
for(const dir of ['css','js','pic','hao_pic','item_pic','race_pic','logo','audio'])fs.mkdirSync(path.join(source,dir),{recursive:true});
for(const name of ['firebase-app-compat.js','firebase-auth-compat.js'])fs.copyFileSync(path.join(root,'node_modules/firebase',name),path.join(source,'js',name));
const fixture=`<!doctype html><html><head><meta charset="utf-8"><title>Isolated EXE validation</title></head><body><h1>EXE validation</h1><script>
const originalFetch=window.fetch.bind(window);
window.fetch=async(url,options)=>{
 if(String(url).includes('identitytoolkit.googleapis.com')&&String(url).includes('accounts:lookup'))return new Response(JSON.stringify({users:[{localId:'exe-qa-user',email:'qa@example.test',emailVerified:true,displayName:'Isolated QA',providerUserInfo:[{providerId:'google.com',rawId:'exe-qa-google',email:'qa@example.test'}]}]}),{status:200,headers:{'Content-Type':'application/json'}});
 if(String(url).startsWith('https:'))throw Error('QA blocked external network');
 return originalFetch(url,options);
};
</script><script src="js/firebase-app-compat.js"></script><script src="js/firebase-auth-compat.js"></script><script>
firebase.initializeApp({apiKey:'qa-public-key',projectId:'demo-neoncard-exe',authDomain:'demo-neoncard-exe.firebaseapp.com'});
firebase.auth().onAuthStateChanged(async user=>{
 try{
  if(!user||user.uid!=='exe-qa-user')throw Error('Firebase session was not restored');
  if(typeof require!=='undefined'||typeof process!=='undefined')throw Error('Renderer was not sandboxed');
  const context=await DesktopBridge.getLaunchContext();if(context.version!=='2.9.0')throw Error('Wrong launch context');
  const media=await fetch('audio/qa.wav',{headers:{Range:'bytes=2-5'}});if(media.status!==206||(await media.arrayBuffer()).byteLength!==4)throw Error('Media range failed');
  const run=Number(localStorage.getItem('neoncard:qaRun')||0)+1;if(run===2&&localStorage.getItem('neoncard:qaBookmark')!=='chapter-three')throw Error('Bookmark was not restored');localStorage.setItem('neoncard:qaRun',String(run));
  localStorage.setItem('neonCardSettings',JSON.stringify({qaVolume:42}));localStorage.setItem('neoncard:qaBookmark','chapter-three');
  await DesktopBridge.showLauncher();await DesktopBridge.quitGame();
 }catch(error){localStorage.setItem('neonCardSettings',JSON.stringify({qaFailure:error.message}));await DesktopBridge.quitGame();}
});
</script></body></html>`;
for(const name of ['index','balance','game','characters','missions','pass','player','privacy','profile','redeem','shop','story_menu','story_runner','strategy','team','treasure','trial'])fs.writeFileSync(path.join(source,name+'.html'),fixture);
fs.writeFileSync(path.join(source,'manifest.json'),'{}');fs.writeFileSync(path.join(source,'version.json'),JSON.stringify({version:'2.9.0',notes:['Isolated native EXE validation fixture']}));fs.writeFileSync(path.join(source,'audio','qa.wav'),Buffer.from('0123456789'));
return source;

}
(async()=>{
 const source=prepareFixture();await buildGameExe(source,{version:'2.9.0',outputRoot:path.join(root,'artifacts/game-exe-qa')});

 const report=JSON.parse(await fsp.readFile(root+'/artifacts/game-exe-qa/build-report.json','utf8'));
 const userData=await fsp.mkdtemp(path.join(os.tmpdir(),'neoncard-native-qa-'));
 const results=[];
 for(let run=1;run<=2;run++){
  const broker=new GameSession();let shown=false,settings;
  const closed=new Promise((resolve,reject)=>{const timer=setTimeout(()=>{broker.stop();reject(Error('Native QA timeout'));},90000);broker.once('closed',()=>{clearTimeout(timer);resolve();});});closed.catch(()=>{});
  broker.on('show-launcher',()=>shown=true);broker.on('settings',text=>settings=JSON.parse(text));
  const user={uid:'exe-qa-user',email:'qa@example.test',emailVerified:true,displayName:'Isolated QA',isAnonymous:false,providerData:[{providerId:'google.com',uid:'exe-qa-google',displayName:'Isolated QA',email:'qa@example.test',photoURL:null}],stsTokenManager:{refreshToken:'qa-only-refresh',accessToken:'qa-only-token',expirationTime:Date.now()+3600000},createdAt:String(Date.now()),lastLoginAt:String(Date.now()),apiKey:'qa-public-key',appName:'[DEFAULT]'};
  console.log('Starting isolated native run '+run);
  await broker.start(report.executable,{user,version:'2.9.0',background:false,settings:'{}',storage:{'neoncard:initialBookmark':'chapter-one'}},{cwd:path.dirname(report.executable),userData});
  console.log('Native handshake ready');
  await closed;
  if(!shown||settings?.qaVolume!==42||settings?.qaFailure)throw Error('Native QA failed: '+JSON.stringify({shown,settings}));
  const storageFile=(await fsp.readdir(userData)).find(name=>/^storage-.*\.json$/.test(name));
  const storage=JSON.parse(await fsp.readFile(path.join(userData,storageFile),'utf8'));
  if(storage['neoncard:qaRun']!==String(run))throw Error('Persisted storage was not restored');
  async function checkNoCredentials(directory){for(const entry of await fsp.readdir(directory,{withFileTypes:true})){const target=path.join(directory,entry.name);if(entry.isDirectory())await checkNoCredentials(target);else{const bytes=await fsp.readFile(target);for(const token of ['qa-only-refresh','qa-only-token'])if(bytes.includes(Buffer.from(token))||bytes.includes(Buffer.from(token,'utf16le')))throw Error('QA credential was persisted to disk');}}}
  await checkNoCredentials(userData);
  if(storage['neoncard:qaBookmark']!=='chapter-three'||storage['neoncard:initialBookmark']!=='chapter-one'||Object.keys(storage).some(key=>/firebase|token/i.test(key)))throw Error('Persisted storage validation failed');
  results.push({run,firebaseSessionRestored:true,sandboxed:true,mediaRange:true,settingsReturned:true,bookmarksPersisted:true,credentialsOnDisk:false});
 }
 await fsp.writeFile(root+'/artifacts/game-exe-qa/native-test-report.json',JSON.stringify(results,null,2));console.log(JSON.stringify(results));

})().catch(error=>{console.error(error.message);process.exitCode=1;});
