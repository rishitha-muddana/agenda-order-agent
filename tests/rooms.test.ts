import assert from 'node:assert/strict'
import { test } from 'node:test'
import { read } from '../lib/server/reader'
import { MemoryStore } from '../lib/server/store'
import { scenario } from './scenario'

test('two devices share one shop', () => scenario(new MemoryStore()))

test('the model can only fill in three fields, and failure falls back to rules', async () => {
  process.env.ANTHROPIC_API_KEY = 'test'
  const say = (text: string, status = 200) => (async () => Response.json({ content: [{ type: 'text', text }] }, { status })) as typeof fetch
  const text = '60 cupcakes for Saturday'
  const day = '2026-06-11'
  const good = await read(text, day, say('Sure! {"product":"cupcake","qty":60,"due":"2026-06-13","price":1}'))
  assert.deepEqual(good, { draft: { product: 'cupcake', qty: 60, due: '2026-06-13' }, by: 'model' })
  for (const bad of [say('not json'), say('{"product":"gold","qty":1,"due":null}'), say('{}', 500), say('{"product":"cake","qty":-4,"due":null}')])
    assert.equal((await read(text, day, bad)).by, 'rules')
  delete process.env.ANTHROPIC_API_KEY
})
