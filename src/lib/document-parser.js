const fs = require('fs');
const path = require('path');

async function parseDocument(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const name = path.basename(filePath);
  const stats = fs.statSync(filePath);
  const size = stats.size;

  let text = '';
  let type = '';

  switch (ext) {
    case '.txt':
      type = 'text';
      text = fs.readFileSync(filePath, 'utf-8');
      break;

    case '.md':
      type = 'markdown';
      text = fs.readFileSync(filePath, 'utf-8');
      break;

    case '.csv':
      type = 'csv';
      text = fs.readFileSync(filePath, 'utf-8');
      break;

    case '.pdf':
      type = 'pdf';
      text = await parsePDF(filePath);
      break;

    case '.docx':
      type = 'docx';
      text = await parseDOCX(filePath);
      break;

    case '.xlsx':
      type = 'xlsx';
      text = await parseXLSX(filePath);
      break;

    case '.pptx':
      type = 'pptx';
      text = await parsePPTX(filePath);
      break;

    case '.png':
    case '.jpg':
    case '.jpeg':
    case '.gif':
    case '.bmp':
    case '.webp':
      type = 'image';
      text = await parseImage(filePath);
      break;

    default:
      throw new Error(`Unsupported file format: ${ext}`);
  }

  return { name, type, text, size, path: filePath };
}

async function parsePDF(filePath) {
  const pdfParse = require('pdf-parse');
  const buffer = fs.readFileSync(filePath);
  const data = await pdfParse(buffer);
  return data.text;
}

async function parseDOCX(filePath) {
  const mammoth = require('mammoth');
  const result = await mammoth.extractRawText({ path: filePath });
  return result.value;
}

async function parseXLSX(filePath) {
  const XLSX = require('xlsx');
  const workbook = XLSX.readFile(filePath);
  const lines = [];
  for (const sheetName of workbook.SheetNames) {
    lines.push(`--- Sheet: ${sheetName} ---`);
    const sheet = workbook.Sheets[sheetName];
    const csv = XLSX.utils.sheet_to_csv(sheet);
    lines.push(csv);
  }
  return lines.join('\n');
}

async function parsePPTX(filePath) {
  // PPTX files are ZIP archives containing XML files.
  // We extract text from slide XML nodes.
  const AdmZip = require('adm-zip');
  const zip = new AdmZip(filePath);
  const entries = zip.getEntries();
  const slideTexts = [];

  const slideEntries = entries
    .filter((e) => /^ppt\/slides\/slide\d+\.xml$/i.test(e.entryName))
    .sort((a, b) => {
      const numA = parseInt(a.entryName.match(/slide(\d+)/)[1], 10);
      const numB = parseInt(b.entryName.match(/slide(\d+)/)[1], 10);
      return numA - numB;
    });

  for (const entry of slideEntries) {
    const xml = entry.getData().toString('utf-8');
    // Extract text between <a:t> tags
    const texts = [];
    const regex = /<a:t>([\s\S]*?)<\/a:t>/g;
    let match;
    while ((match = regex.exec(xml)) !== null) {
      texts.push(match[1]);
    }
    const slideNum = entry.entryName.match(/slide(\d+)/)[1];
    slideTexts.push(`--- Slide ${slideNum} ---\n${texts.join(' ')}`);
  }

  return slideTexts.join('\n\n');
}

async function parseImage(filePath) {
  const Tesseract = require('tesseract.js');
  const { data: { text } } = await Tesseract.recognize(filePath, 'eng+kor', {
    logger: () => {},
  });
  return text || '(No text recognized from image)';
}

module.exports = { parseDocument };
