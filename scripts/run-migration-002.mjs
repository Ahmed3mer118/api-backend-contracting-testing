import fs from 'fs';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const sql = fs.readFileSync('src/database/migrations/002_users_categories_bank_rate.sql', 'utf8');
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });

try {
  await client.connect();
  await client.query(sql);
  console.log('Migration 002 applied successfully');
} catch (err) {
  console.error('Migration failed:', err.message);
  process.exit(1);
} finally {
  await client.end();
}
