import assert from 'node:assert/strict'
import { chmod, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import EmbeddedPostgres from 'embedded-postgres'
import { connect, PostgresStore } from '../../lib/server/store'
import { scenario } from '../scenario'

test('PostgreSQL keeps the same promises as memory', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'agenda-pg-'))
  await chmod(dir, 0o755) // as root, the server runs as its own user and must be able to enter
  const pg = new EmbeddedPostgres({ databaseDir: join(dir, 'data'), user: 'agenda', password: 'agenda', port: 54329, persistent: false, createPostgresUser: process.getuid?.() === 0, onLog: () => {} })
  await pg.initialise()
  await pg.start()
  const sql = connect('postgres://agenda:agenda@127.0.0.1:54329/postgres')
  try {
    await sql.unsafe(await readFile(new URL('../../db/migrations/001.sql', import.meta.url), 'utf8'))
    await scenario(new PostgresStore(sql))
  } finally {
    await sql.end()
    await pg.stop()
    await rm(dir, { recursive: true, force: true })
  }
})
