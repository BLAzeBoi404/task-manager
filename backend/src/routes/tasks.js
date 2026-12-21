const express = require('express');
const { pool } = require('../db');

const router = express.Router();

// Order of the four priority groups, used by the default sort.
const PRIORITIES = ['urgent', 'important', 'low', 'long_term'];
const PRIORITY_ORDER = `array_position(ARRAY['urgent','important','low','long_term']::text[], priority)`;

// Whitelisted ORDER BY clauses. The client picks a key, never raw SQL.
const SORTS = {
  // Priority group first, open tasks before done ones, nearest deadline first.
  priority: `${PRIORITY_ORDER}, done ASC, due_date ASC NULLS LAST, created_at DESC`,
  due: 'done ASC, due_date ASC NULLS LAST, created_at DESC',
  created: 'done ASC, created_at DESC',
};

const COLUMNS = 'id, title, priority, done, created_at, due_date, updated_at';

function badRequest(res, message) {
  return res.status(400).json({ error: message });
}

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function parseDate(value) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

// Checks a request body and returns only the fields we accept.
// partial = true for PATCH, where every field is optional.
function validateTask(body, partial) {
  const errors = [];
  const values = {};
  body = body || {};

  if (!partial || body.title !== undefined) {
    if (typeof body.title !== 'string' || body.title.trim() === '') {
      errors.push('title is required');
    } else if (body.title.trim().length > 200) {
      errors.push('title must be 200 characters or fewer');
    } else {
      values.title = body.title.trim();
    }
  }

  if (!partial || body.priority !== undefined) {
    if (!PRIORITIES.includes(body.priority)) {
      errors.push(`priority must be one of: ${PRIORITIES.join(', ')}`);
    } else {
      values.priority = body.priority;
    }
  }

  if (body.due_date !== undefined) {
    if (body.due_date === null || body.due_date === '') {
      values.due_date = null;
    } else {
      const d = parseDate(body.due_date);
      if (!d) errors.push('due_date must be an ISO 8601 date-time or null');
      else values.due_date = d.toISOString(); // always stored in UTC
    }
  }

  if (body.done !== undefined) {
    if (typeof body.done !== 'boolean') errors.push('done must be true or false');
    else values.done = body.done;
  }

  return { errors, values };
}

// GET /api/tasks?priority=urgent&sort=priority|due|created&from=ISO&to=ISO
// from/to return tasks created OR due inside [from, to). The calendar uses this.
router.get('/', async (req, res) => {
  const { priority, from, to } = req.query;
  const sort = req.query.sort || 'priority';
  const where = [];
  const params = [];

  if (!SORTS[sort]) return badRequest(res, `sort must be one of: ${Object.keys(SORTS).join(', ')}`);

  if (priority) {
    if (!PRIORITIES.includes(priority)) {
      return badRequest(res, `priority must be one of: ${PRIORITIES.join(', ')}`);
    }
    params.push(priority);
    where.push(`priority = $${params.length}`);
  }

  if (from || to) {
    const fromDate = parseDate(from);
    const toDate = parseDate(to);
    if (!fromDate || !toDate) return badRequest(res, 'from and to must both be ISO 8601 date-times');
    params.push(fromDate.toISOString(), toDate.toISOString());
    const a = `$${params.length - 1}`;
    const b = `$${params.length}`;
    where.push(`((created_at >= ${a} AND created_at < ${b}) OR (due_date >= ${a} AND due_date < ${b}))`);
  }

  const sql = `SELECT ${COLUMNS} FROM tasks
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY ${SORTS[sort]}`;
  const { rows } = await pool.query(sql, params);
  res.json(rows);
});

// GET /api/tasks/:id
router.get('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return badRequest(res, 'id must be a positive integer');
  const { rows } = await pool.query(`SELECT ${COLUMNS} FROM tasks WHERE id = $1`, [id]);
  if (rows.length === 0) return res.status(404).json({ error: 'Task not found' });
  res.json(rows[0]);
});

// POST /api/tasks  { title, priority, due_date? }
// created_at is set by the database (DEFAULT now()), so the client cannot fake it.
router.post('/', async (req, res) => {
  const { errors, values } = validateTask(req.body, false);
  if (errors.length) return badRequest(res, errors.join('; '));
  const { rows } = await pool.query(
    `INSERT INTO tasks (title, priority, due_date) VALUES ($1, $2, $3) RETURNING ${COLUMNS}`,
    [values.title, values.priority, values.due_date ?? null],
  );
  res.status(201).json(rows[0]);
});

// PATCH /api/tasks/:id  { title?, priority?, due_date?, done? }
router.patch('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return badRequest(res, 'id must be a positive integer');
  const { errors, values } = validateTask(req.body, true);
  if (errors.length) return badRequest(res, errors.join('; '));

  const fields = Object.keys(values); // only names that validateTask produced
  if (fields.length === 0) return badRequest(res, 'Nothing to update');

  const sets = fields.map((f, i) => `${f} = $${i + 1}`);
  const params = fields.map((f) => values[f]);
  params.push(id);
  const { rows } = await pool.query(
    `UPDATE tasks SET ${sets.join(', ')}, updated_at = now()
     WHERE id = $${params.length} RETURNING ${COLUMNS}`,
    params,
  );
  if (rows.length === 0) return res.status(404).json({ error: 'Task not found' });
  res.json(rows[0]);
});

// DELETE /api/tasks/:id
router.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return badRequest(res, 'id must be a positive integer');
  const { rowCount } = await pool.query('DELETE FROM tasks WHERE id = $1', [id]);
  if (rowCount === 0) return res.status(404).json({ error: 'Task not found' });
  res.status(204).end();
});

module.exports = router;
