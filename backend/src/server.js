const os = require('os');
const express = require('express');
const { pool } = require('./db');
const tasksRouter = require('./routes/tasks');

const app = express();
app.disable('x-powered-by');

// One log line per request, so `docker compose logs backend` shows the traffic
// that Nginx forwards. Health checks are skipped to keep the log readable.
app.use((req, res, next) => {
  if (req.path === '/api/health') return next();
  const started = Date.now();
  res.on('finish', () => {
    console.log(`${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - started} ms)`);
  });
  next();
});

app.use(express.json({ limit: '100kb' }));

// Health endpoint: used by the Docker healthcheck and in the demo.
// "container" is the container's hostname, so you can see which container answered.
app.get('/api/health', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT now() AS db_time');
    res.json({
      status: 'ok',
      service: 'backend',
      container: os.hostname(),
      database: 'reachable',
      db_time: rows[0].db_time,
    });
  } catch (err) {
    res.status(503).json({
      status: 'error',
      service: 'backend',
      container: os.hostname(),
      database: 'unreachable',
      error: err.message,
    });
  }
});

app.use('/api/tasks', tasksRouter);

app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Express 5 forwards errors from async handlers here.
const DB_DOWN_CODES = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'ETIMEDOUT', '57P01', '57P03']);
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body must be valid JSON' });
  }
  if (DB_DOWN_CODES.has(err.code) || /timeout/i.test(err.message)) {
    console.error('[api] database unavailable:', err.message);
    return res.status(503).json({ error: 'Database unavailable, try again in a few seconds' });
  }
  console.error('[api] unexpected error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

const port = Number(process.env.PORT) || 3000;
const server = app.listen(port, '0.0.0.0', () => {
  console.log(`[api] listening on port ${port}, database host: ${process.env.PGHOST || 'localhost'}`);
});

// Node runs as PID 1 in the container, so it must handle SIGTERM itself.
// Without this, `docker compose down` waits 10 seconds and then kills the process.
function shutdown(signal) {
  console.log(`[api] ${signal} received, closing`);
  server.close(() => {
    pool.end().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
