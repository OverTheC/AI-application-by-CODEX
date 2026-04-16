// --- State ---
let documents = [];
let selectedDocId = null;
let selectedChatDocs = new Set();
let apiKey = '';

// --- DOM Elements ---
const docListEl = document.getElementById('doc-list');
const viewerPanel = document.getElementById('viewer-panel');
const chatMessages = document.getElementById('chat-messages');
const chatInput = document.getElementById('chat-input');
const chatDocSelector = document.getElementById('chat-doc-selector');
const searchInput = document.getElementById('search-input');
const searchResults = document.getElementById('search-results');
const dropZone = document.getElementById('drop-zone');
const settingsModal = document.getElementById('settings-modal');
const apiKeyInput = document.getElementById('api-key-input');

// --- Init ---
async function init() {
  apiKey = await window.electronAPI.loadApiKey();
  if (apiKey) apiKeyInput.value = apiKey;
  refreshDocList();
}

init();

// --- Tab Switching ---
document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach((c) => c.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(`tab-${tab.dataset.tab}`).classList.add('active');
  });
});

// --- Import Documents ---
document.getElementById('btn-import').addEventListener('click', async () => {
  const filePaths = await window.electronAPI.openFileDialog();
  if (filePaths && filePaths.length > 0) {
    await importFiles(filePaths);
  }
});

async function importFiles(filePaths) {
  for (const fp of filePaths) {
    const loading = addDocListLoading(fp.split(/[/\\]/).pop());
    const result = await window.electronAPI.importDocument(fp);
    loading.remove();
    if (result.error) {
      alert(`Failed to import: ${result.error}`);
    } else {
      documents.push(result);
      selectedChatDocs.add(result.id);
    }
  }
  refreshDocList();
  refreshChatDocSelector();
}

function addDocListLoading(name) {
  const el = document.createElement('div');
  el.className = 'doc-item';
  el.innerHTML = `
    <div class="doc-item-header">
      <span class="doc-item-name">${escapeHtml(name)}</span>
      <span class="doc-item-badge">loading</span>
    </div>
    <div class="loading-message"><span class="spinner"></span> Parsing document...</div>
  `;
  docListEl.appendChild(el);
  return el;
}

// --- Document List ---
function refreshDocList() {
  docListEl.innerHTML = '';
  if (documents.length === 0) {
    docListEl.innerHTML = '<div style="padding:20px; text-align:center; color:var(--text-secondary); font-size:13px;">No documents imported yet</div>';
    return;
  }
  for (const doc of documents) {
    const el = document.createElement('div');
    el.className = `doc-item${selectedDocId === doc.id ? ' active' : ''}`;
    el.innerHTML = `
      <div class="doc-item-header">
        <span class="doc-item-name">${escapeHtml(doc.name)}</span>
        <span class="doc-item-badge">${doc.type}</span>
      </div>
      <div class="doc-item-preview">${escapeHtml(doc.preview || '')}</div>
      <div class="doc-item-meta">${formatSize(doc.size)}</div>
    `;
    el.addEventListener('click', () => selectDocument(doc.id));
    docListEl.appendChild(el);
  }
}

async function selectDocument(id) {
  selectedDocId = id;
  refreshDocList();

  const doc = await window.electronAPI.getDocument(id);
  if (doc.error) {
    viewerPanel.innerHTML = `<div class="viewer-empty"><p>Error: ${escapeHtml(doc.error)}</p></div>`;
    return;
  }

  viewerPanel.innerHTML = `
    <div class="doc-viewer-header">
      <h2>${escapeHtml(doc.name)}</h2>
      <div style="font-size:13px; color:var(--text-secondary);">Type: ${doc.type} | Size: ${formatSize(doc.size)}</div>
      <div class="doc-viewer-actions">
        <button class="btn btn-secondary btn-sm" id="btn-summarize">Summarize</button>
        <button class="btn btn-secondary btn-sm" id="btn-analyze">Analyze</button>
        <button class="btn btn-danger btn-sm" id="btn-remove">Remove</button>
      </div>
    </div>
    <div class="doc-text">${escapeHtml(doc.text)}</div>
    <div id="ai-result-area"></div>
  `;

  document.getElementById('btn-summarize').addEventListener('click', () => runAIAction('summarize', id));
  document.getElementById('btn-analyze').addEventListener('click', () => runAIAction('analyze', id));
  document.getElementById('btn-remove').addEventListener('click', () => removeDocument(id));

  // Switch to viewer tab
  document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach((c) => c.classList.remove('active'));
  document.querySelector('[data-tab="viewer"]').classList.add('active');
  document.getElementById('tab-viewer').classList.add('active');
}

async function removeDocument(id) {
  await window.electronAPI.removeDocument(id);
  documents = documents.filter((d) => d.id !== id);
  selectedChatDocs.delete(id);
  if (selectedDocId === id) {
    selectedDocId = null;
    viewerPanel.innerHTML = `
      <div class="viewer-empty">
        <div class="viewer-empty-icon">&#128196;</div>
        <p>Select a document to view</p>
      </div>
    `;
  }
  refreshDocList();
  refreshChatDocSelector();
}

// --- AI Actions (Summarize / Analyze) ---
async function runAIAction(action, docId) {
  if (!apiKey) {
    settingsModal.classList.remove('hidden');
    alert('Please set your Anthropic API key first.');
    return;
  }

  const resultArea = document.getElementById('ai-result-area');
  resultArea.innerHTML = `<div class="loading-message"><span class="spinner"></span> ${action === 'summarize' ? 'Summarizing' : 'Analyzing'} document...</div>`;

  const handler = action === 'summarize' ? window.electronAPI.summarize : window.electronAPI.analyze;
  const response = await handler({ documentId: docId, apiKey });

  if (response.error) {
    resultArea.innerHTML = `<div class="ai-result"><h3>Error</h3>${escapeHtml(response.error)}</div>`;
  } else {
    resultArea.innerHTML = `<div class="ai-result"><h3>${action === 'summarize' ? 'Summary' : 'Analysis'}</h3>${escapeHtml(response.result)}</div>`;
  }
}

// --- Chat ---
function refreshChatDocSelector() {
  const label = chatDocSelector.querySelector('label');
  chatDocSelector.innerHTML = '';
  chatDocSelector.appendChild(label);

  if (documents.length === 0) {
    const span = document.createElement('span');
    span.style.cssText = 'font-size:12px; color:var(--text-secondary)';
    span.textContent = 'No documents imported';
    chatDocSelector.appendChild(span);
    return;
  }

  for (const doc of documents) {
    const chip = document.createElement('span');
    chip.className = `chat-doc-chip${selectedChatDocs.has(doc.id) ? ' selected' : ''}`;
    chip.textContent = doc.name;
    chip.addEventListener('click', () => {
      if (selectedChatDocs.has(doc.id)) {
        selectedChatDocs.delete(doc.id);
      } else {
        selectedChatDocs.add(doc.id);
      }
      refreshChatDocSelector();
    });
    chatDocSelector.appendChild(chip);
  }
}

document.getElementById('btn-send').addEventListener('click', sendChatMessage);
chatInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendChatMessage();
  }
});

// Auto-resize textarea
chatInput.addEventListener('input', () => {
  chatInput.style.height = 'auto';
  chatInput.style.height = Math.min(chatInput.scrollHeight, 120) + 'px';
});

async function sendChatMessage() {
  const question = chatInput.value.trim();
  if (!question) return;

  if (!apiKey) {
    settingsModal.classList.remove('hidden');
    alert('Please set your Anthropic API key first.');
    return;
  }

  const docIds = Array.from(selectedChatDocs);
  if (docIds.length === 0) {
    alert('Please select at least one document for context.');
    return;
  }

  // Add user message
  addChatMessage('user', question);
  chatInput.value = '';
  chatInput.style.height = 'auto';

  // Show loading
  const loadingEl = document.createElement('div');
  loadingEl.className = 'loading-message';
  loadingEl.innerHTML = '<span class="spinner"></span> AI is thinking...';
  chatMessages.appendChild(loadingEl);
  chatMessages.scrollTop = chatMessages.scrollHeight;

  const response = await window.electronAPI.askAI({ question, documentIds: docIds, apiKey });
  loadingEl.remove();

  if (response.error) {
    addChatMessage('assistant', `Error: ${response.error}`);
  } else {
    addChatMessage('assistant', response.result);
  }
}

function addChatMessage(role, content) {
  const el = document.createElement('div');
  el.className = `chat-message ${role}`;
  el.textContent = content;
  chatMessages.appendChild(el);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// --- Search ---
let searchTimeout = null;
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(performSearch, 300);
});

async function performSearch() {
  const query = searchInput.value.trim();
  if (!query) {
    searchResults.innerHTML = '<div style="padding:40px; text-align:center; color:var(--text-secondary);">Type to search across all documents</div>';
    return;
  }

  const results = await window.electronAPI.searchDocuments({ query });

  if (results.length === 0) {
    searchResults.innerHTML = `<div style="padding:40px; text-align:center; color:var(--text-secondary);">No results found for "${escapeHtml(query)}"</div>`;
    return;
  }

  searchResults.innerHTML = '';
  for (const r of results) {
    const el = document.createElement('div');
    el.className = 'search-result-item';

    const snippetHtml = r.snippets
      .map((s) => highlightMatch(escapeHtml(s.snippet), query))
      .join('<br>');

    el.innerHTML = `
      <div class="search-result-header">
        <span class="search-result-name">${escapeHtml(r.name)}</span>
        <span class="search-result-score">${r.matchCount} matches</span>
      </div>
      <div class="search-result-snippet">${snippetHtml}</div>
    `;
    el.addEventListener('click', () => selectDocument(r.id));
    searchResults.appendChild(el);
  }
}

function highlightMatch(text, query) {
  const regex = new RegExp(`(${escapeRegExp(query)})`, 'gi');
  return text.replace(regex, '<mark>$1</mark>');
}

// --- Drag & Drop ---
let dragCounter = 0;

document.addEventListener('dragenter', (e) => {
  e.preventDefault();
  dragCounter++;
  dropZone.classList.remove('hidden');
});

document.addEventListener('dragleave', (e) => {
  e.preventDefault();
  dragCounter--;
  if (dragCounter <= 0) {
    dragCounter = 0;
    dropZone.classList.add('hidden');
  }
});

document.addEventListener('dragover', (e) => {
  e.preventDefault();
});

document.addEventListener('drop', async (e) => {
  e.preventDefault();
  dragCounter = 0;
  dropZone.classList.add('hidden');

  const files = Array.from(e.dataTransfer.files);
  if (files.length > 0) {
    const paths = files.map((f) => f.path).filter(Boolean);
    if (paths.length > 0) {
      await importFiles(paths);
    }
  }
});

// --- Settings ---
document.getElementById('btn-settings').addEventListener('click', () => {
  settingsModal.classList.remove('hidden');
});

document.getElementById('btn-cancel-settings').addEventListener('click', () => {
  settingsModal.classList.add('hidden');
});

document.getElementById('btn-save-settings').addEventListener('click', async () => {
  const key = apiKeyInput.value.trim();
  if (key) {
    apiKey = key;
    await window.electronAPI.saveApiKey(key);
  }
  settingsModal.classList.add('hidden');
});

settingsModal.addEventListener('click', (e) => {
  if (e.target === settingsModal) settingsModal.classList.add('hidden');
});

// --- Utilities ---
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}
