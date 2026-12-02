'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('DesktopBridge', {
    isDesktop: true,
    getState: () => ipcRenderer.invoke('studio:state'),
    checkUpdates: () => ipcRenderer.invoke('studio:check'),
    chooseLibrary: () => ipcRenderer.invoke('studio:library'),
    install: id => ipcRenderer.invoke('studio:install', id),
    pause: () => ipcRenderer.invoke('studio:pause'),
    launch: id => ipcRenderer.invoke('studio:launch', id),
    verify: id => ipcRenderer.invoke('studio:verify', id),
    uninstall: id => ipcRenderer.invoke('studio:uninstall', id),
    openFolder: id => ipcRenderer.invoke('studio:folder', id),
    signInWithGoogle: () => ipcRenderer.invoke('studio:login'),
    cancelLogin: () => ipcRenderer.invoke('studio:cancel-login'),
    showLauncher: () => ipcRenderer.invoke('studio:show'),
    quitGame: () => ipcRenderer.invoke('studio:quit-game'),
    getLaunchContext: () => ipcRenderer.invoke('studio:launch-context'),
    updateLauncher: () => ipcRenderer.invoke('studio:update-launcher'),
    installLauncherUpdate: () => ipcRenderer.invoke('studio:restart-launcher'),
    onState(callback) {
        const listener = (_event, state) => callback(state);
        ipcRenderer.on('studio:state-changed', listener);
        return () => ipcRenderer.removeListener('studio:state-changed', listener);
    }
});
