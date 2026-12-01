import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Same-origin proxy for Google Maps Static API images so jsPDF can embed them without CORS canvas tainting.
  app.get('/api/static-map', async (req, res) => {
    try {
      const apiKey = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY;
      if (!apiKey) {
        res.status(503).json({ error: 'Maps API key not configured' });
        return;
      }

      const params = new URLSearchParams();
      const rawQuery = req.originalUrl.split('?')[1] || '';
      const incoming = new URLSearchParams(rawQuery);
      incoming.forEach((value, key) => {
        if (key !== 'key') {
          params.append(key, value);
        }
      });
      params.set('key', apiKey);
      if (!params.has('solution_id')) {
        params.set('solution_id', 'gmp_mcp_codeassist_v1_aistudio');
      }

      const targetUrl = `https://maps.googleapis.com/maps/api/staticmap?${params.toString()}`;
      const headers: Record<string, string> = {};
      const referer = req.get('referer') || req.get('origin');
      if (referer) {
        headers['Referer'] = referer;
      }

      const upstream = await fetch(targetUrl, { headers });
      if (!upstream.ok) {
        const text = await upstream.text().catch(() => '');
        res.status(upstream.status).json({
          error: 'Maps Static API request failed',
          status: upstream.status,
          detail: text.slice(0, 200),
        });
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'image/png';
      const arrayBuffer = await upstream.arrayBuffer();
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'no-store');
      res.send(Buffer.from(arrayBuffer));
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Static map proxy error',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
