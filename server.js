// server.js
// RBAS Tick Time Converter Server
// Supports: API endpoint + Static file serving (HTML, JS, CSS)

const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const JSON_FILE = 'tick_time.json';

const BASE_TICK = 1000000000;
const TICK_STEP = 10000;
const MIN_TICK = 1000000000;
const MAX_TICK = 1379600000;

let timeTable = [];

// MIME types for static files
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf'
};

// Security: Prevent path traversal attacks
function sanitizePath(inputPath) {
  // Remove null bytes
  const cleaned = inputPath.replace(/\0/g, '');
  // Normalize path
  const normalized = path.normalize(cleaned);
  // Prevent path traversal: ensure path doesn't go above root
  if (normalized.startsWith('..') || normalized.includes('../')) {
    return null;
  }
  return normalized;
}

// Load tick time data
function loadTimeTable() {
  console.log(`[SERVER] Loading ${JSON_FILE}...`);
  if (fs.existsSync(JSON_FILE)) {
    try {
      const data = fs.readFileSync(JSON_FILE, 'utf8');
      timeTable = JSON.parse(data);
      console.log(`✓ Loaded ${timeTable.length.toLocaleString()} entries`);
      return true;
    } catch (err) {
      console.error(`✗ Error loading ${JSON_FILE}:`, err.message);
    }
  } else {
    console.error(`✗ ${JSON_FILE} not found!`);
  }
  return false;
}

// Convert tick to time
function tickToTime(tick) {
  const index = Math.floor((tick - BASE_TICK) / TICK_STEP);
  if (index < 0 || index >= timeTable.length) return null;

  const entry = timeTable[index];
  const year = entry.yy;
  const dd = entry.dd;
  const month = Math.floor(dd / 30) + 1;
  const day = dd - (month - 1) * 30;

  const tick_dif = tick - BASE_TICK;
  const day_dif = Math.floor(tick_dif / (24 * 60 * 6));
  const remaining = tick_dif - day_dif * (24 * 60 * 6);
  const hour = Math.floor(remaining / (60 * 6));
  const hour_remaining = remaining - hour * (60 * 6);
  const minute = Math.floor(hour_remaining / 6);
  const second = (hour_remaining - minute * 6) * 10;

  return {
    tick, year, month: Math.min(month, 12), day: Math.max(1, day),
    hour, minute, second, index, dd
  };
}

// Serve static file with streaming
function serveStaticFile(filePath, res) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  // Check if file exists and is readable
  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=3600' // 1 hour cache for static files
    });

    // Stream file instead of loading into memory
    const stream = fs.createReadStream(filePath);
    stream.pipe(res);

    stream.on('error', () => {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Server error');
    });
  });
}

// Main request handler
const requestListener = (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;

  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  // API endpoint: /api/tick
  if (pathname === '/api/tick') {
    const tick = parseInt(parsedUrl.query.tick);

    if (isNaN(tick)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'invalid_tick' }));
      return;
    }

    const result = tickToTime(tick);
    if (!result) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'out_of_range' }));
      return;
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result));
    return;
  }

  // Static file serving
  let filePath;
  if (pathname === '/' || pathname === '/index.html') {
    filePath = path.join(__dirname, 'index.html');
  } else {
    // Sanitize path to prevent directory traversal
    const sanitized = sanitizePath(pathname);
    if (!sanitized) {
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      res.end('Forbidden');
      return;
    }
    filePath = path.join(__dirname, sanitized);
  }

  serveStaticFile(filePath, res);
};

// Create and start server
const server = http.createServer(requestListener);

console.clear();
console.log("╔════════════════════════════════════════════════════════════╗");
console.log("║     RBAS TICK TIME CONVERTER SERVER                        ║");
console.log("║     API: /api/tick?tick=1000000000                         ║");
console.log("║     Static: index.html, app.js                             ║");
console.log("╚════════════════════════════════════════════════════════════╝\n");

if (!loadTimeTable()) {
  console.error("\n✗ Failed to load tick_time.json");
  process.exit(1);
}

server.listen(PORT, HOST, () => {
  console.log(`\n✓ Server running at: http://${HOST}:${PORT}`);
  console.log(`\nEndpoints:`);
  console.log(`  GET /           → index.html`);
  console.log(`  GET /app.js     → JavaScript file`);
  console.log(`  GET /api/tick   → API endpoint`);
  console.log(`\nPress Ctrl+C to stop`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('\n[SIGTERM] Shutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('\n[SIGINT] Shutting down...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});