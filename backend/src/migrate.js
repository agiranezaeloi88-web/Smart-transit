import 'dotenv/config';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is required. Add it to backend/.env first.');
  process.exit(1);
}

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : undefined
});

try {
  const directory = fileURLToPath(new URL('../../database/', import.meta.url));
  const files = (await readdir(directory))
    .filter((file) => /^\d+_.*\.sql$/.test(file))
    .sort();

  for (const file of files) {
    const sql = await readFile(new URL(file, new URL('../../database/', import.meta.url)), 'utf8');
    console.log(`Applying ${file}...`);
    await pool.query(sql);
  }

  console.log('Database migrations completed successfully.');
} catch (error) {
  console.error('Database migration failed:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
