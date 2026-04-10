import 'dotenv/config';
import cors from 'cors';
import express, { type Request, type Response } from 'express';
import mysql, { type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';

const PORT = Number(process.env.PORT) || 3000;

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST ?? '127.0.0.1',
  port: Number(process.env.MYSQL_PORT) || 3306,
  user: process.env.MYSQL_USER ?? 'root',
  password: process.env.MYSQL_PASSWORD ?? '',
  database: process.env.MYSQL_DATABASE ?? 'colors_app',
  waitForConnections: true,
  connectionLimit: 10,
});

const HEX_RE = /^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/;

function normalizeHex(input: string): string | null {
  const raw = input.trim();
  if (!HEX_RE.test(raw)) return null;
  const s = raw.slice(1);
  if (s.length === 3) {
    const r = s[0] + s[0];
    const g = s[1] + s[1];
    const b = s[2] + s[2];
    return `#${r}${g}${b}`.toUpperCase();
  }
  return `#${s}`.toUpperCase();
}

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/colors', async (_req: Request, res: Response) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT id, name, hex FROM colors ORDER BY id ASC',
    );
    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to load colors' });
  }
});

app.post('/colors', async (req: Request, res: Response) => {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const hexNorm = typeof req.body?.hex === 'string' ? normalizeHex(req.body.hex) : null;
    if (!name) {
      res.status(400).json({ error: 'name is required' });
      return;
    }
    if (!hexNorm) {
      res.status(400).json({ error: 'hex must be #RGB or #RRGGBB' });
      return;
    }
    const [result] = await pool.query<ResultSetHeader>(
      'INSERT INTO colors (name, hex) VALUES (?, ?)',
      [name, hexNorm],
    );
    res.status(201).json({ id: result.insertId, name, hex: hexNorm });
  } catch (e: unknown) {
    const err = e as { errno?: number; code?: string };
    if (err.errno === 1062 || err.code === 'ER_DUP_ENTRY') {
      res.status(409).json({ error: 'A color with this hex already exists' });
      return;
    }
    console.error(e);
    res.status(500).json({ error: 'Failed to save color' });
  }
});

app.delete('/colors/:id', async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id) || id < 1) {
    res.status(400).json({ error: 'Invalid id' });
    return;
  }
  try {
    const [result] = await pool.query<ResultSetHeader>('DELETE FROM colors WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    res.status(204).send();
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to delete color' });
  }
});

app.listen(PORT, () => {
  console.log(`Colors API listening on http://localhost:${PORT}`);
});
