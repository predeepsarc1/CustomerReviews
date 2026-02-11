const http = require('http');
const fs = require('fs').promises;
const path = require('path');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = __dirname;
const DATA_FILE = path.join(__dirname, 'data.json');

const mime = {
  '.html':'text/html', '.js':'application/javascript', '.css':'text/css', '.json':'application/json',
  '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.svg':'image/svg+xml', '.ico':'image/x-icon',
  '.txt':'text/plain'
};

async function loadData(){
  try{ const raw = await fs.readFile(DATA_FILE, 'utf8'); return JSON.parse(raw); }catch(e){ return []; }
}
async function saveData(arr){ try{ await fs.writeFile(DATA_FILE, JSON.stringify(arr, null, 2), 'utf8'); }catch(e){ console.error('save error', e); } }

function sendJSON(res, status, obj){ const body = JSON.stringify(obj); res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(body); }

const server = http.createServer(async (req, res) => {
  try{
    const u = new URL(req.url, `http://localhost:${PORT}`);
    const pathname = u.pathname;

    if(pathname === '/api/feedback'){
      if(req.method === 'GET'){
        const data = await loadData();
        return sendJSON(res, 200, data);
      }
      if(req.method === 'POST'){
        let body = '';
        for await (const chunk of req) body += chunk;
        let payload;
        try{ payload = JSON.parse(body || '{}'); }catch(e){ return sendJSON(res, 400, { message: 'Invalid JSON' }); }
        const name = (payload.name||'').toString().trim();
        const message = (payload.message||'').toString().trim();
        if(!name) return sendJSON(res, 400, { message: 'Name is required' });
        if(!message) return sendJSON(res, 400, { message: 'Message is required' });
        if(message.length > 500) return sendJSON(res, 400, { message: 'Message exceeds 500 characters' });
        const data = await loadData();
        const entry = { id: Date.now(), name, message, createdAt: new Date().toISOString() };
        data.push(entry); await saveData(data);
        return sendJSON(res, 201, entry);
      }
      return sendJSON(res, 405, { message: 'Method not allowed' });
    }

    // static
    let file = pathname === '/' ? '/index.html' : pathname;
    const full = path.join(PUBLIC_DIR, path.normalize('.' + file));
    try{ const stat = await fs.stat(full); if(!stat.isFile()) throw new Error('not file'); }
    catch(e){ res.writeHead(404, {'Content-Type':'text/plain'}); return res.end('Not found'); }
    const ext = path.extname(full).toLowerCase(); const type = mime[ext]||'application/octet-stream';
    const data = await fs.readFile(full);
    res.writeHead(200, { 'Content-Type': type }); res.end(data);

  }catch(err){ console.error(err); res.writeHead(500, {'Content-Type':'application/json'}); res.end(JSON.stringify({message:'Internal server error'})); }
});

server.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}/`));
