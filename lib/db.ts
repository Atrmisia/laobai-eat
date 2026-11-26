import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createClient, type Client } from '@libsql/client';

const DEFAULT_URL = 'file:./data/laobai.db';

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
     nick TEXT PRIMARY KEY,
     created_at INTEGER NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS pings (
     id TEXT PRIMARY KEY,
     title TEXT NOT NULL,
     note TEXT,
     creator_nick TEXT NOT NULL,
     status TEXT NOT NULL DEFAULT 'open',
     created_at INTEGER NOT NULL,
     closed_at INTEGER
   )`,
  `CREATE INDEX IF NOT EXISTS idx_pings_created ON pings(created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS votes (
     ping_id TEXT NOT NULL,
     question_key TEXT NOT NULL,
     option_key TEXT NOT NULL,
     user_nick TEXT NOT NULL,
     updated_at INTEGER NOT NULL,
     PRIMARY KEY (ping_id, question_key, user_nick)
   )`,
  `CREATE INDEX IF NOT EXISTS idx_votes_ping ON votes(ping_id)`,
];

type GlobalCache = {
  __lb_db?: Client;
  __lb_ready?: Promise<void>;
};

const cache = globalThis as unknown as GlobalCache;

function makeClient(): Client {
  const url = process.env.TURSO_DATABASE_URL?.trim() || DEFAULT_URL;

  if (url.startsWith('file:')) {
    const filePath = url.slice('file:'.length);
    mkdirSync(dirname(filePath), { recursive: true });
  }

  return createClient({
    url,
    authToken: process.env.TURSO_AUTH_TOKEN?.trim() || undefined,
  });
}

async function migrate(client: Client): Promise<void> {
  for (const sql of SCHEMA) {
    await client.execute(sql);
  }
}

/** 全局单例，开发时热更新也不会反复建连接 */
export async function db(): Promise<Client> {
  if (!cache.__lb_db) cache.__lb_db = makeClient();
  if (!cache.__lb_ready) {
    cache.__lb_ready = migrate(cache.__lb_db).catch((error) => {
      // 失败后允许下次请求重试，而不是一直卡在 rejected promise 上
      cache.__lb_ready = undefined;
      throw error;
    });
  }
  await cache.__lb_ready;
  return cache.__lb_db;
}
