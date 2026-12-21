const { Pool } = require('pg');

// Connection settings come from the standard PostgreSQL environment variables
// (PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE). docker-compose.yml sets them,
// so the code has no host names or passwords inside it.
const pool = new Pool({
  max: 10,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000,
});

// When the db container is removed or restarted, idle connections in the pool break.
// We log the error instead of crashing; the pool opens a fresh connection on the next query.
pool.on('error', (err) => {
  console.error('[db] idle client error:', err.message);
});

module.exports = { pool };
