# 📦 Prompt Packer

> Bundle your local codebase into optimized LLM prompts instantly. 100% private, client-side execution in your browser.

**Prompt Packer** is an ultra-fast, zero-dependency client-side web application designed to help developers package local files and directories into structured XML prompts. It is highly optimized for LLMs with large context windows (like Claude 3.5, Gemini 1.5, and GPT-4o) and runs completely locally—no servers, no logs, and no API keys required.

---

## ⭐ Why Star This Project?
If you find this tool helpful for context-stuffing your LLMs, **please give it a star!** Your support helps maintain development, add new templates, and increase visibility.

---

## ✨ Features

- 📂 **Folder Drag-and-Drop**: Traverses your local folders instantly using the HTML5 File System Access API.
- 🔒 **100% Secure & Private**: All file parsing happens directly inside your browser. Your source code never leaves your computer.
- 🧠 **LLM-Ready Structure**: Packages all source code inside structured `<file path="...">` and `<source_files>` XML blocks for optimal model ingestion.
- 🧹 **Smart Filtering**:
  - Automatically ignores standard folders like `node_modules`, `.git`, `.next`, etc.
  - Automatically detects and filters out binary files (images, zip archives, PDFs, audio).
  - Supports custom exclude patterns (e.g. `*.log`, `temp/`).
  - Individually select or deselect specific files to include.
- 📊 **Real-time Metrics**: Live character count and estimated token metrics (~4 chars/token) keep you within context window limits.
- 🏷️ **Instruction Templates**: Prepend instructions like **Code Review**, **Architecture Breakdown**, or custom developer commands with one click.

---

## 🚀 Quick Start (Run Locally)

Since Prompt Packer is a pure static web app with **zero dependencies**, you can run it locally in seconds:

1. **Clone the repository**:
   ```bash
   git clone https://github.com/bruh74392-collab/prompt-packer.git
   cd prompt-packer
   ```

2. **Open in browser**:
   Simply open `index.html` directly in Chrome, Edge, or Safari:
   ```bash
   # On macOS
   open index.html
   
   # On Linux
   xdg-open index.html
   ```

3. **Or run with a local server (Optional)**:
   ```bash
   # Using Python
   python -m http.server 8000
   
   # Using Node.js
   npx serve
   ```
   Then open `http://localhost:8000` or `http://localhost:3000`.

---

## 🛠️ Built With

- **HTML5 & Vanilla JavaScript**: Clean, modern ES6+ scripts with async directory traversal.
- **Vanilla CSS**: Premium dark-mode glassmorphic theme with animated background mesh gradients.
- **Outfont & Plus Jakarta Sans Fonts**: Styled for high-readability and premium aesthetic.

---

## 📄 License

MIT License. Feel free to modify and share!
