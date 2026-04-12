import 'dotenv/config';
import cors from 'cors';
import express, { type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { escapeId } from 'mysql2';
import { type Pool, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';
import { createMysqlBootstrapPool, createMysqlPool, resolveMysqlConnection } from './mysqlConnection.js';

const mysqlCfg = resolveMysqlConnection();

if (process.env.NODE_ENV === 'production') {
  const hasPassword = mysqlCfg.password.trim().length > 0;
  if (!mysqlCfg.connectionUri && !hasPassword) {
    console.error(
      'FATAL: set MYSQL_URL or MYSQL_PASSWORD (with MYSQL_HOST, etc.) when NODE_ENV=production',
    );
    process.exit(1);
  }
}

const PORT = Number(process.env.PORT) || 3000;
const API_KEY = process.env.API_KEY?.trim() ?? '';
const CORS_ORIGIN = process.env.CORS_ORIGIN?.trim() ?? '';

if (
  mysqlCfg.host.includes('railway.internal') &&
  (process.env.RENDER === 'true' || process.env.FLY_APP_NAME)
) {
  console.error(
    'FATAL: Database host is a Railway private hostname (.railway.internal). It only resolves inside Railway. ' +
      'Use a public MYSQL_URL from the database Connect tab, or discrete MYSQL_* pointed at the public proxy host.',
  );
  process.exit(1);
}

async function initDb(): Promise<Pool> {
  const bootstrapPool = createMysqlBootstrapPool(mysqlCfg);
  try {
    await bootstrapPool.query(
      `CREATE DATABASE IF NOT EXISTS ${escapeId(mysqlCfg.database)}
       CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
  } finally {
    await bootstrapPool.end();
  }

  const pool = createMysqlPool(mysqlCfg);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS colors (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      name VARCHAR(255) NOT NULL,
      hex VARCHAR(7) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_colors_hex (hex)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS photo_captures (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      username VARCHAR(128) NOT NULL,
      name VARCHAR(255) NOT NULL,
      description TEXT NULL,
      tags JSON NOT NULL,
      image_mime VARCHAR(64) NOT NULL DEFAULT 'image/jpeg',
      image_data LONGBLOB NOT NULL,
      sampled_hex VARCHAR(7) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_photo_captures_created (created_at),
      KEY idx_photo_captures_username_created (username, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  console.log(`DB initialized (${mysqlCfg.database}: schema ready)`);
  return pool;
}

const pool = await initDb();

const HEX_RE = /^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/;

const MAX_USERNAME_LEN = 128;
const MAX_COLOR_NAME_LEN = 255;
const MAX_PHOTO_NAME_LEN = 255;
const MAX_DESCRIPTION_LEN = 10_000;
const MAX_TAGS = 20;
const MAX_TAG_LEN = 64;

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

function detectImageMime(buf: Buffer): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

function parseTags(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  for (const item of input) {
    if (out.length >= MAX_TAGS) break;
    if (typeof item !== 'string') continue;
    const t = item.trim().slice(0, MAX_TAG_LEN);
    if (t) out.push(t);
  }
  return out;
}

const app = express();
// Behind Render/Fly/etc., clients hit a reverse proxy that sets X-Forwarded-For. express-rate-limit requires trust proxy.
const trustProxyExplicitOff =
  process.env.TRUST_PROXY === '0' || process.env.TRUST_PROXY === 'false';
const trustProxyExplicitOn =
  process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true';
const trustProxyPlatform =
  process.env.RENDER === 'true' || Boolean(process.env.FLY_APP_NAME);
if (!trustProxyExplicitOff && (trustProxyExplicitOn || trustProxyPlatform)) {
  app.set('trust proxy', 1);
}
app.use(CORS_ORIGIN ? cors({ origin: CORS_ORIGIN }) : cors());

/** ~20 MiB binary as base64 plus JSON wrapper */
app.use(express.json({ limit: '28mb' }));

app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  }),
);

const photoLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
});

function requireApiKeyUnlessHealth(req: Request, res: Response, next: () => void): void {
  if (!API_KEY) {
    next();
    return;
  }
  if (req.method === 'GET' && req.path === '/health') {
    next();
    return;
  }
  const auth = req.headers.authorization;
  const bearer = typeof auth === 'string' && auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const rawKey = req.headers['x-api-key'];
  const headerKey =
    typeof rawKey === 'string' ? rawKey.trim() : Array.isArray(rawKey) ? (rawKey[0]?.trim() ?? '') : '';
  const token = bearer || headerKey;
  if (token === API_KEY) {
    next();
    return;
  }
  res.status(401).json({ error: 'Unauthorized' });
}

app.use(requireApiKeyUnlessHealth);

const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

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
    const nameRaw = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const name = nameRaw.slice(0, MAX_COLOR_NAME_LEN);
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

app.post('/photo-captures', photoLimiter, async (req: Request, res: Response) => {
  try {
    const usernameRaw = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const username = (usernameRaw || 'anonymous').slice(0, MAX_USERNAME_LEN);
    const nameRaw = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const name = nameRaw.slice(0, MAX_PHOTO_NAME_LEN);
    const descriptionRaw =
      typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const description = descriptionRaw.slice(0, MAX_DESCRIPTION_LEN);
    const mimeRaw = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : '';
    const imageB64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
    const sampledHex =
      typeof req.body?.sampledHex === 'string' ? normalizeHex(req.body.sampledHex) : null;

    if (!name) {
      res.status(400).json({ error: 'name is required' });
      return;
    }
    if (!imageB64) {
      res.status(400).json({ error: 'imageBase64 is required' });
      return;
    }

    let buf: Buffer;
    try {
      buf = Buffer.from(imageB64, 'base64');
    } catch {
      res.status(400).json({ error: 'imageBase64 is not valid base64' });
      return;
    }
    if (buf.length < 16) {
      res.status(400).json({ error: 'image is too small or empty' });
      return;
    }
    if (buf.length > MAX_IMAGE_BYTES) {
      res.status(413).json({ error: `image must be at most ${MAX_IMAGE_BYTES} bytes` });
      return;
    }

    const detected = detectImageMime(buf);
    if (!detected) {
      res.status(400).json({ error: 'image must be JPEG, PNG, or WebP (by file content)' });
      return;
    }

    const allowedMime = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (mimeRaw) {
      const lower = mimeRaw.toLowerCase();
      if (!allowedMime.has(lower)) {
        res.status(400).json({ error: 'mimeType must be image/jpeg, image/png, or image/webp' });
        return;
      }
      if (lower !== detected) {
        res.status(400).json({
          error: `mimeType does not match image bytes (detected ${detected})`,
        });
        return;
      }
    }

    const mimeType = detected;

    const tags = parseTags(req.body?.tags);
    const tagsJson = JSON.stringify(tags);

    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO photo_captures
        (username, name, description, tags, image_mime, image_data, sampled_hex)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [username, name, description || null, tagsJson, mimeType, buf, sampledHex],
    );

    res.status(201).json({
      id: result.insertId,
      username,
      name,
      description: description || null,
      tags,
      mimeType,
      sampledHex,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to save photo capture' });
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
