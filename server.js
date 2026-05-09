const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const SAVE_FILE = path.join(__dirname, 'komuta-veri.json');
const BACKUP_FILE = path.join(__dirname, 'komuta-veri-yedek.json');

function ensureSaveFile() {
  if (!fs.existsSync(SAVE_FILE)) {
    fs.writeFileSync(
      SAVE_FILE,
      JSON.stringify(
        { _version: 'KomutaMerkezi_v9', _created: new Date().toISOString() },
        null,
        2
      ),
      'utf8'
    );
  }
}
ensureSaveFile();

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => (body += chunk));
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

const mimeTypes = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const server = http.createServer(async (req, res) => {
  // CORS (kolaylık)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  // LOAD
  if (req.method === 'GET' && req.url === '/load') {
    try {
      ensureSaveFile();
      const data = fs.readFileSync(SAVE_FILE, 'utf8');
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(data);
    } catch (e) {
      sendJson(res, 200, {});
    }
    return;
  }

  // SAVE
  if (req.method === 'POST' && req.url === '/save') {
    try {
      ensureSaveFile();
      const body = await readBody(req);
      const data = JSON.parse(body || '{}');

      // backup
      try {
        fs.copyFileSync(SAVE_FILE, BACKUP_FILE);
      } catch {}

      data._version = 'KomutaMerkezi_v9';
      data._lastSaved = new Date().toISOString();

      fs.writeFileSync(SAVE_FILE, JSON.stringify(data, null, 2), 'utf8');

      const time = new Date().toLocaleTimeString('tr-TR');
      const sizeKb = (Buffer.byteLength(JSON.stringify(data)) / 1024).toFixed(1);
      console.log(`💾 Kaydedildi [${time}] - ${sizeKb} KB`);

      sendJson(res, 200, { ok: true, time, size: sizeKb });
    } catch (e) {
      sendJson(res, 400, { ok: false, error: e.message });
    }
    return;
  }

  // static
  let filePath = req.url === '/' ? '/index.html' : req.url;
  filePath = path.join(__dirname, filePath);

  const ext = path.extname(filePath).toLowerCase();
  const contentType = (mimeTypes[ext] || 'text/plain') + '; charset=utf-8';

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404);
      res.end('404 - Dosya bulunamadı');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  });
});

server.listen(PORT, () => {
  console.log('');
  console.log('╔══════════════════════════════════════╗');
  console.log('║     🏠 KOMUTA MERKEZİ SUNUCU        ║');
  console.log('╠══════════════════════════════════════╣');
  console.log(`║  🌐 http://localhost:${PORT}             ║`);
  console.log('║  💾 Veri: komuta-veri.json           ║');
  console.log('║  📋 Yedek: komuta-veri-yedek.json    ║');
  console.log('║  ⏹️  Durdurmak için: CTRL+C           ║');
  console.log('╚══════════════════════════════════════╝');
  console.log('');
});