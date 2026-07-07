// App State
let state = {
  files: [], // Array of file objects: { name, path, content, size, isSelected: true, isBinary: false }
  activeTemplate: 'standard',
  customInstruction: '',
  searchQuery: '',
  customIgnorePatterns: []
};

// Binary extensions to auto-exclude
const BINARY_EXTENSIONS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'pdf', 'zip', 'rar', 'tar', 'gz', '7z',
  'mp3', 'wav', 'mp4', 'mov', 'avi', 'flac', 'ogg', 'exe', 'dll', 'so', 'o', 'class',
  'pyc', 'woff', 'woff2', 'ttf', 'eot', 'db', 'sqlite', 'sqlite3', 'map'
]);

// Default system ignore directory names
const SYSTEM_IGNORE_DIRS = [
  'node_modules', '.git', '.github', '.next', 'dist', 'build', 'out', '.output',
  '.nuxt', '.venv', 'env', 'venv', 'target', '.idea', '.vscode'
];

// Default system ignore file names
const SYSTEM_IGNORE_FILES = [
  'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lockb', '.DS_Store',
  'Thumbs.db', 'prompt_bundle.txt', 'prompt_bundle.md'
];

// Templates definitions
const TEMPLATES = {
  standard: {
    instruction: ""
  },
  review: {
    instruction: "Please perform a thorough code review on the codebase provided below. Identify potential security issues, performance bottlenecks, and design pattern improvements. Suggest clear refactoring actions where appropriate."
  },
  explain: {
    instruction: "Explain the architecture, overall structure, and design choices of the codebase provided below. Provide a high-level breakdown of the components, their relationships, and the main entry points of the application."
  },
  custom: {
    instruction: "" // Dynamically read from the textarea
  }
};

// DOM Elements
const dropZone = document.getElementById('drop-zone');
const btnBrowseFolder = document.getElementById('btn-browse-folder');
const btnBrowseFiles = document.getElementById('btn-browse-files');
const inputFolder = document.getElementById('input-folder');
const inputFiles = document.getElementById('input-files');
const fileListContainer = document.getElementById('file-list-container');
const txtFileCount = document.getElementById('txt-file-count');
const fileSearch = document.getElementById('file-search');
const btnToggleAllFiles = document.getElementById('btn-toggle-all-files');
const ignorePatternsText = document.getElementById('ignore-patterns');
const chkIgnoreGit = document.getElementById('chk-ignore-git');
const chkIgnoreBinary = document.getElementById('chk-ignore-binary');

const templateCards = document.querySelectorAll('.template-card');
const customPromptContainer = document.getElementById('custom-prompt-container');
const customPromptText = document.getElementById('custom-prompt-text');

const metricFiles = document.getElementById('metric-files');
const metricSize = document.getElementById('metric-size');
const metricTokens = document.getElementById('metric-tokens');

const outputPreview = document.getElementById('output-preview');
const btnCopy = document.getElementById('btn-copy');
const btnDownload = document.getElementById('btn-download');
const copyToast = document.getElementById('copy-toast');
const githubLink = document.getElementById('github-link');

// Set GitHub Link dynamically to current repo URL (or default to github search)
if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
  // If hosted on GitHub pages, link back to the repo
  const parts = window.location.pathname.split('/');
  if (parts.length >= 2) {
    const repoName = parts[1];
    githubLink.href = `https://github.com/${window.location.hostname.split('.')[0]}/${repoName}`;
  }
}

// Initial Event Listeners
btnBrowseFolder.addEventListener('click', (e) => {
  e.stopPropagation();
  inputFolder.click();
});
btnBrowseFiles.addEventListener('click', (e) => {
  e.stopPropagation();
  inputFiles.click();
});

inputFolder.addEventListener('change', handleFileSelection);
inputFiles.addEventListener('change', handleFileSelection);

// Drag & Drop Handlers
dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('dragover');
});

dropZone.addEventListener('dragleave', () => {
  dropZone.classList.remove('dragover');
});

dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  
  const items = e.dataTransfer.items;
  if (items) {
    handleDroppedItems(items);
  } else {
    // Fallback
    const files = e.dataTransfer.files;
    processFileList(files);
  }
});

dropZone.addEventListener('click', () => {
  // If clicking on the dropzone but not the buttons, browse folder by default
  inputFolder.click();
});

// Configure Inputs Listeners
ignorePatternsText.addEventListener('input', () => {
  parseCustomIgnorePatterns();
  renderFileList();
  updateOutput();
});

chkIgnoreGit.addEventListener('change', () => {
  renderFileList();
  updateOutput();
});

chkIgnoreBinary.addEventListener('change', () => {
  renderFileList();
  updateOutput();
});

fileSearch.addEventListener('input', (e) => {
  state.searchQuery = e.target.value.toLowerCase();
  renderFileList();
});

btnToggleAllFiles.addEventListener('click', toggleAllFiles);

// Template selection handler
templateCards.forEach(card => {
  card.addEventListener('click', () => {
    templateCards.forEach(c => c.classList.remove('active'));
    card.classList.add('active');
    
    state.activeTemplate = card.dataset.template;
    
    if (state.activeTemplate === 'custom') {
      customPromptContainer.classList.remove('hidden');
    } else {
      customPromptContainer.classList.add('hidden');
    }
    
    updateOutput();
  });
});

customPromptText.addEventListener('input', () => {
  state.customInstruction = customPromptText.value;
  updateOutput();
});

// Copy & Download
btnCopy.addEventListener('click', copyPromptToClipboard);
btnDownload.addEventListener('click', downloadPromptFile);

// Parsing custom ignores
function parseCustomIgnorePatterns() {
  const rawText = ignorePatternsText.value;
  state.customIgnorePatterns = rawText
    .split(/[\n,]+/)
    .map(p => p.trim())
    .filter(p => p.length > 0)
    .map(p => {
      // Escape regex special chars except * and ?
      let regexStr = p
        .replace(/[-\/\\^$+?.()|[\]{}]/g, '\\$&') // escape special characters
        .replace(/\*/g, '.*')                    // turn * into .*
        .replace(/\?/g, '.');                    // turn ? into .
      
      // If ignore represents a folder ending, match it inside directories
      if (p.endsWith('/')) {
        regexStr = regexStr + '.*';
      }
      return new RegExp(regexStr, 'i');
    });
}

// Traverse drag & drop items (files and directories)
async function handleDroppedItems(items) {
  outputPreview.textContent = "Scanning directory structure...";
  const filesToProcess = [];
  
  const entries = [];
  for (let i = 0; i < items.length; i++) {
    const entry = items[i].webkitGetAsEntry();
    if (entry) {
      entries.push(entry);
    }
  }
  
  const promises = entries.map(entry => traverseEntry(entry, '', filesToProcess));
  await Promise.all(promises);
  
  processFileList(filesToProcess);
}

async function traverseEntry(entry, path, filesList) {
  if (entry.isFile) {
    const file = await getFileFromEntry(entry);
    file.relativePath = path + file.name;
    filesList.push(file);
  } else if (entry.isDirectory) {
    const dirReader = entry.createReader();
    const entries = await readAllDirectoryEntries(dirReader);
    const promises = entries.map(childEntry => 
      traverseEntry(childEntry, path + entry.name + '/', filesList)
    );
    await Promise.all(promises);
  }
}

function getFileFromEntry(fileEntry) {
  return new Promise((resolve, reject) => {
    fileEntry.file(resolve, reject);
  });
}

function readAllDirectoryEntries(dirReader) {
  return new Promise((resolve, reject) => {
    const allEntries = [];
    
    // readEntries returns chunks, so we must call recursively until empty
    function readEntriesChunk() {
      dirReader.readEntries(
        (entries) => {
          if (entries.length === 0) {
            resolve(allEntries);
          } else {
            allEntries.push(...entries);
            readEntriesChunk();
          }
        },
        (error) => reject(error)
      );
    }
    
    readEntriesChunk();
  });
}

// Handle standard browse selection
function handleFileSelection(e) {
  const files = e.target.files;
  if (files.length > 0) {
    processFileList(files);
  }
}

// Process selected HTML5 Files list
async function processFileList(filesList) {
  outputPreview.textContent = "Reading project files...";
  state.files = [];
  
  const filePromises = [];
  
  for (let i = 0; i < filesList.length; i++) {
    const file = filesList[i];
    // Find path: standard input relativePath is file.webkitRelativePath or file.relativePath
    let path = file.webkitRelativePath || file.relativePath || file.name;
    
    // Strip leading slash if any
    if (path.startsWith('/')) {
      path = path.substring(1);
    }
    
    const extension = getFileExtension(file.name);
    const isBinary = BINARY_EXTENSIONS.has(extension);
    
    filePromises.push(readFileContent(file, path, isBinary));
  }
  
  try {
    state.files = await Promise.all(filePromises);
    renderFileList();
    updateOutput();
  } catch (err) {
    console.error(err);
    outputPreview.textContent = "Error loading files: " + err.message;
  }
}

// Read single file contents
function readFileContent(file, path, isBinary) {
  return new Promise((resolve) => {
    const fileObj = {
      name: file.name,
      path: path,
      size: file.size,
      isSelected: true,
      isBinary: isBinary,
      content: ''
    };
    
    if (isBinary) {
      resolve(fileObj);
      return;
    }
    
    const reader = new FileReader();
    
    reader.onload = function(e) {
      const result = e.target.result;
      
      // Simple binary check in case extension missed it (null character scanning in first chunk)
      const isNullBytePresent = result.substring(0, 8000).includes('\u0000');
      if (isNullBytePresent) {
        fileObj.isBinary = true;
      } else {
        fileObj.content = result;
      }
      resolve(fileObj);
    };
    
    reader.onerror = function() {
      fileObj.content = `[ERROR READING FILE: ${fileObj.path}]`;
      resolve(fileObj);
    };
    
    // Read as text
    reader.readAsText(file);
  });
}

// Helper: Get file extension
function getFileExtension(filename) {
  return filename.split('.').pop().toLowerCase();
}

// Check if a path should be ignored based on global checkboxes & custom user input
function isPathIgnored(path, filename, isBinary) {
  // 1. Binary check
  if (chkIgnoreBinary.checked && isBinary) {
    return true;
  }
  
  // 2. Git & Standard dependencies check
  if (chkIgnoreGit.checked) {
    // Check if filename is blocked
    if (SYSTEM_IGNORE_FILES.includes(filename)) {
      return true;
    }
    
    // Check if path contains ignore directories
    const pathParts = path.split('/');
    const containsIgnoreDir = pathParts.some(part => SYSTEM_IGNORE_DIRS.includes(part));
    if (containsIgnoreDir) {
      return true;
    }
  }
  
  // 3. Custom user patterns
  if (state.customIgnorePatterns.length > 0) {
    const isCustomIgnored = state.customIgnorePatterns.some(regex => regex.test(path));
    if (isCustomIgnored) {
      return true;
    }
  }
  
  return false;
}

// Render dynamic file list explorer UI
function renderFileList() {
  fileListContainer.innerHTML = '';
  
  // Apply ignore checks to toggle state visibility
  const visibleFiles = state.files.filter(file => {
    const ignored = isPathIgnored(file.path, file.name, file.isBinary);
    
    // Search query filter
    if (state.searchQuery) {
      const matchesSearch = file.path.toLowerCase().includes(state.searchQuery);
      return !ignored && matchesSearch;
    }
    return !ignored;
  });
  
  txtFileCount.textContent = visibleFiles.length;
  
  if (state.files.length === 0) {
    fileListContainer.innerHTML = `
      <div class="empty-state">
        <p>No files loaded yet. Select a folder to begin.</p>
      </div>`;
    return;
  }
  
  if (visibleFiles.length === 0) {
    fileListContainer.innerHTML = `
      <div class="empty-state">
        <p>All files filtered out by ignore patterns or search query.</p>
      </div>`;
    return;
  }
  
  // Sort files alphabetically by path
  visibleFiles.sort((a, b) => a.path.localeCompare(b.path));
  
  visibleFiles.forEach((file, index) => {
    const row = document.createElement('div');
    row.className = `file-row ${!file.isSelected ? 'ignored' : ''}`;
    
    const sizeStr = formatBytes(file.size);
    
    row.innerHTML = `
      <div class="file-row-left">
        <label class="checkbox-container">
          <input type="checkbox" ${file.isSelected ? 'checked' : ''} data-index="${file.path}">
          <span class="checkmark"></span>
        </label>
        <span class="file-path" title="${file.path}">${file.path}</span>
      </div>
      <span class="file-size">${sizeStr}</span>
    `;
    
    // Attach listener directly
    const chk = row.querySelector('input[type="checkbox"]');
    chk.addEventListener('change', (e) => {
      const targetPath = e.target.dataset.index;
      const targetFile = state.files.find(f => f.path === targetPath);
      if (targetFile) {
        targetFile.isSelected = e.target.checked;
        row.classList.toggle('ignored', !e.target.checked);
        updateOutput();
      }
    });
    
    fileListContainer.appendChild(row);
  });
  
  // Toggle all files text update
  const allSelected = visibleFiles.every(f => f.isSelected);
  btnToggleAllFiles.textContent = allSelected ? "Deselect All" : "Select All";
}

// Toggle select/deselect all active files
function toggleAllFiles() {
  const visibleFiles = state.files.filter(file => {
    return !isPathIgnored(file.path, file.name, file.isBinary);
  });
  
  if (visibleFiles.length === 0) return;
  
  const allSelected = visibleFiles.every(f => f.isSelected);
  
  visibleFiles.forEach(f => {
    f.isSelected = !allSelected;
  });
  
  renderFileList();
  updateOutput();
}

// Main logic to format codebase and instructions into a final string
function generatePrompt() {
  let promptText = '';
  
  // 1. Prepend instructions
  if (state.activeTemplate === 'custom') {
    if (state.customInstruction.trim()) {
      promptText += `${state.customInstruction.trim()}\n\n`;
    }
  } else if (TEMPLATES[state.activeTemplate].instruction) {
    promptText += `${TEMPLATES[state.activeTemplate].instruction}\n\n`;
  }
  
  // 2. Select files that are loaded, not ignored, and checked
  const activeFiles = state.files.filter(file => {
    const ignored = isPathIgnored(file.path, file.name, file.isBinary);
    return !ignored && file.isSelected;
  });
  
  if (activeFiles.length === 0) {
    return promptText + "[No files selected or included]";
  }
  
  promptText += "Here is the codebase files structured inside XML blocks:\n\n";
  promptText += "<source_files>\n";
  
  activeFiles.forEach(file => {
    promptText += `  <file path="${file.path}">\n`;
    promptText += file.content;
    
    // Ensure trailing newline for formatting inside XML
    if (file.content && !file.content.endsWith('\n')) {
      promptText += '\n';
    }
    
    promptText += `  </file>\n`;
  });
  
  promptText += "</source_files>";
  
  return promptText;
}

// Update metrics and visual code output area
function updateOutput() {
  const prompt = generatePrompt();
  
  // Estimate tokens (Approx: 4 characters per token)
  const charCount = prompt.length;
  const tokenEstimate = Math.ceil(charCount / 4);
  
  // Calculate total included files size
  const activeFiles = state.files.filter(file => {
    return !isPathIgnored(file.path, file.name, file.isBinary) && file.isSelected;
  });
  
  const totalSize = activeFiles.reduce((acc, file) => acc + file.size, 0);
  
  // Update metrics labels
  metricFiles.textContent = activeFiles.length;
  metricSize.textContent = formatBytes(totalSize);
  metricTokens.textContent = tokenEstimate.toLocaleString();
  
  // Update preview panel (truncate view if extremely large to prevent browser crash)
  if (charCount > 100000) {
    outputPreview.textContent = prompt.substring(0, 100000) + `\n\n... [Output truncated for preview. Total size: ${formatBytes(charCount)}. Copy or download to fetch full prompt]`;
  } else {
    outputPreview.textContent = prompt;
  }
  
  // Toggle button disables if empty
  const hasFiles = activeFiles.length > 0;
  btnCopy.disabled = !hasFiles && state.activeTemplate !== 'custom';
  btnDownload.disabled = !hasFiles && state.activeTemplate !== 'custom';
}

// Copy prompt clipboard logic
function copyPromptToClipboard() {
  const prompt = generatePrompt();
  navigator.clipboard.writeText(prompt).then(() => {
    // Show copy toast
    copyToast.classList.add('show');
    setTimeout(() => {
      copyToast.classList.remove('show');
    }, 2500);
  }).catch(err => {
    console.error('Failed to copy: ', err);
    alert('Failed to copy text automatically. Please select text in preview and copy manually.');
  });
}

// Download prompt blob logic
function downloadPromptFile() {
  const prompt = generatePrompt();
  const blob = new Blob([prompt], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  a.download = 'prompt_bundle.txt';
  document.body.appendChild(a);
  a.click();
  
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Helper: Bytes size formatting
function formatBytes(bytes, decimals = 2) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}
