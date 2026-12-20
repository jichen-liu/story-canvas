const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('api', {
  open: () => ipcRenderer.invoke('project:open'),
  save: (payload) => ipcRenderer.invoke('project:save', payload),
  saveText: (payload) => ipcRenderer.invoke('file:saveText', payload),
  saveBuffer: (payload) => ipcRenderer.invoke('file:saveBuffer', payload),
  aiGenerate: (payload) => ipcRenderer.invoke('ai:generate', payload),
  aiStream: (payload) => ipcRenderer.invoke('ai:stream', payload),
  aiAbort: (payload) => ipcRenderer.invoke('ai:abort', payload),
  onAiChunk: (handler) => {
    const listener = (_event, data) => handler(data)
    ipcRenderer.on('ai:chunk', listener)
    return () => ipcRenderer.removeListener('ai:chunk', listener)
  }
})
