import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { spawn, type ChildProcess } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PYTHON_HOST = '127.0.0.1';
const PYTHON_PORT = Number(process.env.PYTHON_PORT || process.env.BACKEND_PORT || 8000);
const PYTHON_BASE_URL = `http://${PYTHON_HOST}:${PYTHON_PORT}`;

let pythonProc: ChildProcess | null = null;
let isShuttingDown = false;

async function waitForPythonBackend(timeoutMs = 10000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${PYTHON_BASE_URL}/api/health`);
      if (res.ok) {
        return true;
      }
    } catch {
      // Backend still starting up
    }
    await new Promise((resolve) => setTimeout(resolve, 120));
  }
  return false;
}

function startPythonBackend(): void {
  const scriptPath = path.resolve(__dirname, 'backend', 'server.py');
  const pythonCmd = process.env.PYTHON_BIN || (process.platform === 'win32' ? 'python' : 'python3');

  pythonProc = spawn(pythonCmd, [scriptPath], {
    cwd: __dirname,
    env: {
      ...process.env,
      PYTHON_HOST,
      PYTHON_PORT: String(PYTHON_PORT),
      PYTHONUNBUFFERED: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  pythonProc.stdout?.on('data', (chunk) => {
    process.stdout.write(chunk);
  });
  pythonProc.stderr?.on('data', (chunk) => {
    process.stderr.write(chunk);
  });
  pythonProc.on('exit', (code, signal) => {
    if (!isShuttingDown) {
      console.error(`Python backend exited unexpectedly (code=${code}, signal=${signal})`);
    }
    pythonProc = null;
  });
}

function stopPythonBackend(): void {
  isShuttingDown = true;
  if (pythonProc && !pythonProc.killed) {
    try {
      pythonProc.kill('SIGTERM');
    } catch {
      // Ignore termination errors
    }
    pythonProc = null;
  }
}

process.on('exit', stopPythonBackend);
process.on('SIGINT', () => {
  stopPythonBackend();
  process.exit(0);
});
process.on('SIGTERM', () => {
  stopPythonBackend();
  process.exit(0);
});

async function startServer() {
  const alreadyHealthy = await waitForPythonBackend(300);
  if (!alreadyHealthy) {
    startPythonBackend();
    const ready = await waitForPythonBackend(10000);
    if (!ready) {
      console.warn(
        `Warning: Python backend did not respond on ${PYTHON_BASE_URL}/api/health within 10s.`
      );
    }
  } else {
    console.log(`Reusing running Python backend on ${PYTHON_BASE_URL}`);
  }

  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Reverse proxy all /api/* requests to the Python backend
  app.use('/api', async (req, res) => {
    const targetUrl = `${PYTHON_BASE_URL}${req.originalUrl}`;
    const hasBody = !['GET', 'HEAD', 'DELETE', 'OPTIONS'].includes(req.method.toUpperCase());

    try {
      const upstream = await fetch(targetUrl, {
        method: req.method,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: hasBody ? JSON.stringify(req.body ?? {}) : undefined,
      });

      const contentType = upstream.headers.get('content-type') || 'application/json; charset=utf-8';
      const payload = await upstream.text();
      res.status(upstream.status).setHeader('Content-Type', contentType).send(payload);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Python backend unavailable';
      res.status(502).json({
        error: `Unable to reach Python backend (${PYTHON_BASE_URL}): ${message}`,
        code: 'BACKEND_UNAVAILABLE',
      });
    }
  });

  // Vite middleware in development, static dist in production
  const distPath = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distPath);

  if (isProd) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(
      `Higher Studies Assistant gateway listening on http://localhost:${port} (proxying /api -> ${PYTHON_BASE_URL})`
    );
  });
}

startServer();
