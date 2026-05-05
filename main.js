const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { parseDocument } = require('./src/lib/document-parser');
const { askAI, summarizeDocument, analyzeDocument } = require('./src/lib/ai-service');
const { searchDocuments } = require('./src/lib/search-engine');

let mainWindow;
const documents = new Map();

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    titleBarStyle: 'hiddenInset',
    title: 'AI Document App',
  });

  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

// --- IPC Handlers ---

ipcMain.handle('open-file-dialog', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'All Supported', extensions: ['txt', 'md', 'csv', 'pdf', 'docx', 'xlsx', 'pptx', 'png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'] },
      { name: 'Text', extensions: ['txt', 'md', 'csv'] },
      { name: 'PDF', extensions: ['pdf'] },
      { name: 'Office', extensions: ['docx', 'xlsx', 'pptx'] },
      { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'] },
    ],
  });
  return result.filePaths;
});

ipcMain.handle('import-document', async (_event, filePath) => {
  try {
    const parsed = await parseDocument(filePath);
    const id = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    documents.set(id, parsed);
    return { id, name: parsed.name, type: parsed.type, size: parsed.size, preview: parsed.text.slice(0, 300) };
  } catch (err) {
    return { error: err.message };
  }
});

ipcMain.handle('get-document', async (_event, id) => {
  const doc = documents.get(id);
  if (!doc) return { error: 'Document not found' };
  return { id, name: doc.name, type: doc.type, text: doc.text, size: doc.size };
});

ipcMain.handle('remove-document', async (_event, id) => {
  return documents.delete(id);
});

ipcMain.handle('list-documents', async () => {
  const list = [];
  for (const [id, doc] of documents) {
    list.push({ id, name: doc.name, type: doc.type, size: doc.size, preview: doc.text.slice(0, 200) });
  }
  return list;
});

ipcMain.handle('ask-ai', async (_event, { question, documentIds, apiKey }) => {
  const contexts = documentIds
    .map((id) => documents.get(id))
    .filter(Boolean)
    .map((doc) => ({ name: doc.name, text: doc.text }));
  return askAI(question, contexts, apiKey);
});

ipcMain.handle('summarize', async (_event, { documentId, apiKey }) => {
  const doc = documents.get(documentId);
  if (!doc) return { error: 'Document not found' };
  return summarizeDocument(doc, apiKey);
});

ipcMain.handle('analyze', async (_event, { documentId, apiKey }) => {
  const doc = documents.get(documentId);
  if (!doc) return { error: 'Document not found' };
  return analyzeDocument(doc, apiKey);
});

ipcMain.handle('search-documents', async (_event, { query }) => {
  const allDocs = [];
  for (const [id, doc] of documents) {
    allDocs.push({ id, ...doc });
  }
  return searchDocuments(query, allDocs);
});

ipcMain.handle('save-api-key', async (_event, apiKey) => {
  try {
    const Store = require('electron-store');
    const store = new Store();
    store.set('anthropic-api-key', apiKey);
    return { success: true };
  } catch {
    return { error: 'Failed to save API key' };
  }
});

ipcMain.handle('load-api-key', async () => {
  try {
    const Store = require('electron-store');
    const store = new Store();
    return store.get('anthropic-api-key', '');
  } catch {
    return '';
  }
});
