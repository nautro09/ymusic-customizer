'use strict';

const { contextBridge, ipcRenderer } = require('electron');

if (window === window.top && location.protocol === 'music-application:' && location.host === 'desktop' &&
    !location.username && !location.password) {
  contextBridge.exposeInMainWorld('ymcMac', {
    getState: () => ipcRenderer.invoke('ymc:discord:state'),
    setConfig: settings => ipcRenderer.invoke('ymc:discord:config', settings),
    reportTrack: track => ipcRenderer.send('ymc:discord:track', track),
    recap: (action, data) => ipcRenderer.invoke('ymc:recap', action, data),
    localTools: action => ipcRenderer.invoke('ymc:local-tools', action),
    adminNotice: () => ipcRenderer.invoke('ymc:admin-notice'),
    checkUpdate: () => ipcRenderer.invoke('ymc:update:check'),
    installUpdate: () => ipcRenderer.invoke('ymc:update:install'),
    plugin: (action, id) => ipcRenderer.invoke('ymc:plugin', action, id),
    mornyeStatus: () => ipcRenderer.invoke('ymc:mornye:status'),
    installMornye: () => ipcRenderer.invoke('ymc:mornye:install'),
    lookupMornye: track => ipcRenderer.invoke('ymc:mornye:lookup', track)
  });
  contextBridge.executeInMainWorld({
    func: () => {
      /* YMC_RENDERER */
    }
  });
}
