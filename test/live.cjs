// Opt-in integration test. Use a fresh local database, never the app database.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const { promisify } = require('node:util');
const { execFile } = require('node:child_process');
const mongoose = require('mongoose');
const fs = require('node:fs');
const port = Number(process.env.TEST_MONGO_PORT || 27017);
process.env.MONGODB_URI = 'mongodb://127.0.0.1:' + port + '/npc_forge_test_' + randomUUID();
process.env.PORT = '0';
process.env.HOST = '127.0.0.1';
const { start } = require('../server/src/index');
const store = require('../server/src/services/vectorStore');
const Chunk = require('../server/src/models/LoreChunk');

let server, base;
async function open() {
  server = await start();
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port + '/api';
  const health = await get('/health');
  assert.equal(health.mongodb, 'connected');
  assert(health.ollama.available && health.ollama.embeddingAvailable, JSON.stringify(health));
  console.log('Connected to MongoDB and Ollama', health.ollama);
}

async function close() {
  server?.close();
  server?.closeAllConnections();
  await mongoose.disconnect();
}

async function get(path) {
  const response = await fetch(base + path);
  assert.equal(response.status, 200);
  return response.json();
}

async function chat(message, attachments = [], conversationId) {
  const response = await fetch(base + '/chat', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, attachments, conversationId })
  });
  const body = await response.text();
  const events = [...body.matchAll(/event: (\w+)\ndata: (.*)\n/g)]
    .map(([, type, data]) => ({ type, ...JSON.parse(data) }));
  const error = events.find(e => e.type === 'error');
  assert(!error, error?.error);
  assert.equal(events.at(-1)?.type, 'done');
  const metadata = events.find(e => e.type === 'metadata');
  const reply = events.filter(e => e.type === 'token').map(e => e.token).join('');
  assert(reply.trim());
  console.log(events[0].tool, reply.slice(0, 350));
  return { id: events[0].conversationId, metadata, reply, tool: events[0].tool };
}

async function run() {
  await open();
  const { stdout } = await promisify(execFile)(process.execPath, ['scripts/seed-demo.js'], {
    env: { ...process.env, API_URL: base + '/lore/documents' }
  });
  console.log(stdout);
  const repeated = await promisify(execFile)(process.execPath, ['scripts/seed-demo.js'], {
    env: { ...process.env, API_URL: base + '/lore/documents' }
  });
  assert.equal(repeated.stdout.match(/already imported/g)?.length, 3);
  const docs = await get('/lore/documents');
  assert.equal(docs.length, 3);
  const chunks = await Chunk.find().lean();
  assert(chunks.length >= 3 && chunks.every(c => c.embedding.length === 768));
  console.log('Stored', chunks.length, 'real embeddings');
  await close();
  store.chunks.clear();
  await open();
  assert.equal(store.chunks.size, chunks.length);
  const check = await chat('Check this draft against the lore: Kael lost his right hand at Ashen Gate.');
  assert.equal(check.tool, 'lore-checker');
  assert.equal(check.metadata.verdict, 'contradiction');
  assert.match(check.metadata.contradictions[0].sourceDocument, /npc-profiles.md/);
  assert.match(check.metadata.contradictions[0].actualLore, /left/i);
  const file = { name: 'weapons.json', content: fs.readFileSync('sample-data/balance/sample-weapons.json', 'utf8') };
  const balance = await chat('Analyze balance', [file], check.id);
  assert.equal(balance.tool, 'balance-flagger');
  assert(balance.metadata.outliers.some(o => o.value === 9999));
  const crash = await chat(fs.readFileSync('sample-data/crash-logs/sample-unity-crash.txt', 'utf8'), [], check.id);
  assert(crash.metadata.stackFrames.some(f => f.lineNumber === 47));
  const dialogue = await chat('Write a greeting for Kael Ironfist about his hand.', [], check.id);
  assert.equal(dialogue.tool, 'lore-dialogue');
  assert(dialogue.metadata.citations.length);
  const path = '/conversations/' + check.id;
  const { messages } = await get(path);
  assert.equal(messages.length, 8);
  assert.equal(messages[1].content, check.reply);
  assert.equal(messages.at(-1).content, dialogue.reply);
  assert((await fetch(base + path, { method: 'DELETE' })).ok);
  assert.equal((await fetch(base + path)).status, 404);
  for (const doc of docs) {
    assert((await fetch(base + '/lore/documents/' + doc._id, { method: 'DELETE' })).ok);
  }
  assert.equal(await Chunk.countDocuments(), 0);
  assert.equal(store.chunks.size, 0);
  console.log('Live integration passed');
}

run().catch(err => { console.error(err); process.exitCode = 1; }).finally(async () => {
  try {
    if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  } finally {
    await close();
  }
});
