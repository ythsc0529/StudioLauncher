/* Imported only by the packaged desktop game's entry HTML, before Firebase loads. */
window.NeonCardDesktopSession=(async()=>{
    const seed=await window.DesktopBridge.consumeAuthSeed();
    if(!seed && Object.keys(sessionStorage).some(key=>key.startsWith('firebase:authUser:')))return;
    if(!seed?.user?.uid||!seed.user.apiKey)throw Error('遊戲登入交接未完成');
    // SDK 9.23 persistence format is pinned and covered by the real-SDK restoration test.
    sessionStorage.setItem('firebase:authUser:'+seed.user.apiKey+':'+(seed.user.appName||'[DEFAULT]'),JSON.stringify(seed.user));
    if(seed.storage&&typeof seed.storage==='object')for(const [key,value] of Object.entries(seed.storage)){if(typeof value==='string'&&!/firebase|token|password|credential|^auth/i.test(key))localStorage.setItem(key,value);}
    if(typeof seed.settings==='string')localStorage.setItem('neonCardSettings',seed.settings);
})();
