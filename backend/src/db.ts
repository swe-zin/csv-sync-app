import mysql from 'mysql2/promise';

let pool: mysql.Pool | null = null;

export function getPool(): mysql.Pool {
  if (pool) return pool;
  pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'csvapp',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    multipleStatements: false,
  });
  return pool;
}

/** Wait for the database to accept connections (handles container start-up). */
export async function waitForDatabase(retries = 30, delayMs = 2000): Promise<void> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const conn = await getPool().getConnection();
      await conn.ping();
      conn.release();
      return;
    } catch (err) {
      console.log(`[db] Waiting for MySQL (attempt ${attempt}/${retries})...`);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw new Error('MySQL did not become ready in time.');
}

export async function initSchema(): Promise<void> {
  const p = getPool();
  await p.query(`
    CREATE TABLE IF NOT EXISTS records (
      id INT PRIMARY KEY,
      postId INT NOT NULL,
      name VARCHAR(500) NOT NULL,
      email VARCHAR(255) NOT NULL,
      body TEXT NOT NULL,
      updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_email (email),
      FULLTEXT INDEX idx_search (name, email, body)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS conflicts (
      id CHAR(36) PRIMARY KEY,
      recordId INT NOT NULL,
      oldData JSON NOT NULL,
      newData JSON NOT NULL,
      ownerName VARCHAR(120) DEFAULT NULL,
      resolved TINYINT(1) NOT NULL DEFAULT 0,
      resolvedBy VARCHAR(120) DEFAULT NULL,
      resolvedAs VARCHAR(10) DEFAULT NULL,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_record (recordId),
      INDEX idx_resolved (resolved),
      INDEX idx_owner (ownerName)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // Safe migration: add ownerName + index to pre-existing tables.
  // information_schema check works on every supported MySQL 8 version.
  const [colRows] = await p.query<any[]>(
    `SELECT COUNT(*) AS c FROM information_schema.columns
       WHERE table_schema = DATABASE()
         AND table_name = 'conflicts'
         AND column_name = 'ownerName'`
  );
  if (Number(colRows[0]?.c || 0) === 0) {
    await p.query(`ALTER TABLE conflicts ADD COLUMN ownerName VARCHAR(120) DEFAULT NULL`);
    await p.query(`ALTER TABLE conflicts ADD INDEX idx_owner (ownerName)`);
    console.log('[db] Migrated conflicts table: added ownerName column.');
  }
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
