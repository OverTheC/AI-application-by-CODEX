# AI Document App

AI-powered desktop application for importing, analyzing, and querying local documents.

## Features

- **Document Import**: Import files from your local hard drive via file picker or drag & drop
- **Supported Formats**: TXT, MD, CSV, PDF, DOCX, XLSX, PPTX, Images (PNG, JPG, etc. with OCR)
- **AI Chat**: Ask questions about your documents using Claude AI
- **Summarization**: Generate AI-powered summaries of any document
- **Analysis**: Get detailed AI analysis of document content
- **Full-text Search**: Search across all imported documents with highlighted results

## Getting Started

### Prerequisites

- Node.js 18+
- Anthropic API key ([get one here](https://console.anthropic.com/))

### Installation

```bash
npm install
```

### Run

```bash
npm start
```

### Setup

1. Launch the app
2. Click **Settings** and enter your Anthropic API key
3. Click **Import Documents** or drag & drop files into the app
4. Use the **Document Viewer**, **AI Chat**, or **Search** tabs

## Tech Stack

- **Electron** - Desktop application framework
- **Claude API** (Anthropic) - AI-powered Q&A, summarization, and analysis
- **pdf-parse** - PDF text extraction
- **mammoth** - DOCX text extraction
- **xlsx** - Excel spreadsheet parsing
- **adm-zip** - PPTX slide text extraction
- **tesseract.js** - OCR for images (English + Korean)