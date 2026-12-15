// Runs the bundled Worker-compatible fetch handler in process. No system Node/npm required.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { pathToFileURL } = require('node:url');
const { Readable, pipeline } = require('node:stream');
const TYPES = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png', '.ico':'image/x-icon', '.svg':'image/svg+xml', '.woff2':'font/woff2' };
async function startLocalServer(root, log) {
  const layouts = [path.join(root, 'dist'), path.join(root, '.output')];
  const dist = layouts.find(d => fs.existsSync(path.join(d, 'server', 'index.mjs')) || fs.existsSync(path.join(d, 'server', 'index.js')));
  if (!dist) throw new Error('Brak plików programu. Zainstaluj ponownie pełną wersję SoftBit Optimizer.');
  const entry = ['index.mjs', 'index.js'].map(f => path.join(dist, 'server', f)).find(f => fs.existsSync(f));
  const client = fs.existsSync(path.join(dist, 'client')) ? path.join(dist, 'client') : path.join(dist, 'public');
  let handler;
  const server = http.createServer(async (req, res) => {
    try {
      const host = `127.0.0.1:${server.address().port}`;
      const site = req.headers['sec-fetch-site'];
      if (req.headers.host !== host || (site && !['same-origin','none'].includes(site))) { res.writeHead(403).end(); return; }
      const url = new URL(req.url, `http://${host}`);
      const file = path.resolve(client, '.' + decodeURIComponent(url.pathname));
      // The logo's CDN pointer has an offline counterpart bundled with Electron.
      const logo = url.pathname.endsWith('/softbit-logo.png') && url.pathname.startsWith('/__l5e/assets-v1/') ? path.join(root, 'electron', 'assets', 'softbit-logo.png') : null;
      const asset = logo || (file.startsWith(client + path.sep) ? file : null);
      if (asset && fs.existsSync(asset) && fs.statSync(asset).isFile()) {
        res.writeHead(200, { 'content-type': TYPES[path.extname(asset)] || 'application/octet-stream' });
        fs.createReadStream(asset).pipe(res); return;
      }
      handler ??= (await import(pathToFileURL(entry).href)).default;
      if (!handler?.fetch) throw new Error('Nieobsługiwany format wydania. Użyj pakietu z dist/server.');
      const chunks = []; for await (const chunk of req) chunks.push(chunk);
      const body = chunks.length ? Buffer.concat(chunks) : undefined;
      const response = await handler.fetch(new Request(url, { method: req.method, headers: req.headers, ...(body ? { body, duplex: 'half' } : {}) }), {}, { waitUntil(p) { Promise.resolve(p).catch(log); }, passThroughOnException() {} });
      const headers = Object.fromEntries(response.headers);
      for (const name of ['content-encoding','content-length','transfer-encoding']) delete headers[name];
      const cookies = response.headers.getSetCookie(); if (cookies.length) headers['set-cookie'] = cookies;
      res.writeHead(response.status, headers);
      if (response.body) pipeline(Readable.fromWeb(response.body), res, error => { if (error) log(error); }); else res.end();
    } catch (error) { log(error); if (!res.headersSent) res.writeHead(500, {'content-type':'text/plain; charset=utf-8'}); res.end('Nie udało się załadować SoftBit Optimizer. Szczegóły zapisano w dzienniku aplikacji.'); }
  });
  // Retain the old data origin. A conflict is reported instead of loading another app on this port.
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(47631, '127.0.0.1', resolve); });
  return { server, url: 'http://127.0.0.1:47631' };
}
module.exports = { startLocalServer };
