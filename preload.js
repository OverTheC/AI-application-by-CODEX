const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  openFileDialog: () => ipcRenderer.invoke('open-file-dialog'),
  importDocument: (filePath) => ipcRenderer.invoke('import-document', filePath),
  getDocument: (id) => ipcRenderer.invoke('get-document', id),
  removeDocument: (id) => ipcRenderer.invoke('remove-document', id),
  listDocuments: () => ipcRenderer.invoke('list-documents'),
  askAI: (params) => ipcRenderer.invoke('ask-ai', params),
  summarize: (params) => ipcRenderer.invoke('summarize', params),
  analyze: (params) => ipcRenderer.invoke('analyze', params),
  searchDocuments: (params) => ipcRenderer.invoke('search-documents', params),
  saveApiKey: (key) => ipcRenderer.invoke('save-api-key', key),
  loadApiKey: () => ipcRenderer.invoke('load-api-key'),
});
