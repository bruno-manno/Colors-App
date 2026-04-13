import mysql from 'mysql2/promise';

/** Fields derived from `MYSQL_URL` or from discrete `MYSQL_*` env vars. */
export type ResolvedMysqlConnection = {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  /** When set, pass this string to `mysql.createPool` (preserves URL options / SSL query params). */
  connectionUri: string | null;
};

function tryParseMysqlUrl(url: string): Omit<ResolvedMysqlConnection, 'connectionUri'> | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    const protocol = u.protocol.replace(':', '').toLowerCase();
    if (protocol !== 'mysql' && protocol !== 'mysqls' && protocol !== 'mariadb') {
      return null;
    }
    const pathDb = u.pathname.replace(/^\//, '').split('?')[0];
    const port = u.port ? Number(u.port) : 3306;
    const host = u.hostname;
    if (!host || !Number.isFinite(port)) return null;
    const user = decodeURIComponent(u.username || '');
    const password = decodeURIComponent(u.password || '');
    const database = pathDb || 'mysql';
    return { host, port, user, password, database };
  } catch {
    return null;
  }
}

/**
 * Single place for host / port / database / user / password:
 * - Prefer `MYSQL_URL` (parsed for validation; pool uses the URI string when valid).
 * - Otherwise use `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE`.
 */
export function resolveMysqlConnection(): ResolvedMysqlConnection {
  const fromUrl = process.env.MYSQL_URL?.trim() ?? '';
  if (fromUrl) {
    const parsed = tryParseMysqlUrl(fromUrl);
    if (!parsed) {
      console.error('FATAL: MYSQL_URL is set but is not a valid mysql:// connection URL');
      process.exit(1);
    }
    return { ...parsed, connectionUri: fromUrl };
  }

  const host = process.env.MYSQL_HOST?.trim();
  if (!host) {
    console.error(
      'FATAL: Set MYSQL_URL, or set MYSQL_HOST (and MYSQL_PORT, MYSQL_USER, MYSQL_PASSWORD, MYSQL_DATABASE)',
    );
    process.exit(1);
  }

  return {
    host,
    port: Number(process.env.MYSQL_PORT) || 3306,
    user: process.env.MYSQL_USER ?? 'root',
    password: process.env.MYSQL_PASSWORD ?? '',
    database: process.env.MYSQL_DATABASE ?? 'colors_app',
    connectionUri: null,
  };
}

export function createMysqlPool(cfg: ResolvedMysqlConnection) {
  if (cfg.connectionUri) {
    return mysql.createPool(cfg.connectionUri);
  }
  return mysql.createPool({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    database: cfg.database,
    waitForConnections: true,
    connectionLimit: 10,
  });
}

/** Connect without selecting `cfg.database` — used to run `CREATE DATABASE` when the schema does not exist yet. */
export function createMysqlBootstrapPool(cfg: ResolvedMysqlConnection) {
  if (cfg.connectionUri) {
    const u = new URL(cfg.connectionUri);
    u.pathname = '/';
    return mysql.createPool(u.toString());
  }
  return mysql.createPool({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    waitForConnections: true,
    connectionLimit: 10,
  });
}
