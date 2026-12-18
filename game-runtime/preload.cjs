'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('DesktopBridge',{
    isDesktop:true,isGameExecutable:true,
    getLaunchContext:()=>ipcRenderer.invoke('game:context'),
    consumeAuthSeed:()=>ipcRenderer.invoke('game:seed'),
    quitGame:()=>ipcRenderer.invoke('game:quit'),
    showLauncher:()=>ipcRenderer.invoke('game:show-launcher'),
    signInWithGoogle:async()=>{throw Error('請回到工作室啟動器重新登入，再開始遊戲。');}
});
