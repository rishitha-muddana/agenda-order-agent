import { readFile } from 'node:fs/promises'
import { connect } from '../lib/server/store'
const url = process.env.DATABASE_URL
if (!url) throw new Error('Set DATABASE_URL first.')
const sql = connect(url)
await sql.unsafe(await readFile(new URL('../db/migrations/001.sql', import.meta.url), 'utf8'))
await sql.end()
console.log('Database is ready.')
