const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { app } = require('../server/src/index');
const ollama = require('../server/src/services/ollamaClient');
const embeddings = require('../server/src/services/embeddingService');
const store = require('../server/src/services/vectorStore');
const checker = require('../server/src/tools/loreChecker');
const { classify } = require('../server/src/services/agentRouter');
const balance = require('../server/src/tools/balanceFlagger');
const { parseBalanceData } = require('../server/src/utils/parsers');

afterEach(() => store.chunks.clear());

function stream(text) {
  return new ReadableStream({
    start(controller) {
      const bytes = new TextEncoder().encode(text);
      controller.enqueue(bytes.slice(0, 12));
      controller.enqueue(bytes.slice(12));
      controller.close();
    }
  });
}

async function serve(t) {
  const listener = app.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  t.after(() => { listener.close(); listener.closeAllConnections(); });
  const base = 'http://127.0.0.1:' + listener.address().port + '/api';
  return (path, body, options) => fetch(base + path, options || body && {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
}

test('a slow embedding still produces a vector and recovers after a fallback', async t => {
  let calls = 0;
  t.mock.method(ollama, 'embed', async () => {
    if (!calls++) return { embeddings: [] };
    await new Promise(resolve => setTimeout(resolve, 35));
    return { embeddings: [[0.3, 0.4]] };
  });
  assert.equal((await embeddings.embed('Kael')).kael, 1);
  assert.deepEqual(await embeddings.embed('Kael'), [0.3, 0.4]);
});

test('dense searches can find documents imported without embeddings', async () => {
  store.addChunks([{ _id: 'legacy', text: 'Kael Ironfist', embedding: [] }]);
  const [result] = await store.search([1, 0], 3, 'Kael');
  assert.equal(result.chunkId, 'legacy');
  assert(result.similarity > 0 && result.similarity < 1);
});

test('lore checks require evidence and retain contradiction details', async t => {
  t.mock.method(embeddings, 'embed', async () => [1, 0]);
  const message = 'Check this draft: Kael lost his right hand.';
  const verdict = { quote: 'his left hand', verdict: 'contradiction', explanation: 'The wrong hand.' };
  const context = { ollamaClient: { generate: async () => JSON.stringify(verdict) } };
  assert.equal((await checker.execute(message, context)).verdict, 'unknown');
  store.addChunks([{ _id: '1', text: 'Kael lost his **left hand**.', documentName: 'npc.md', chunkIndex: 0, embedding: [1, 0] }]);
  const check = await checker.execute(message, context);
  assert.equal(check.contradictions[0].actualLore, 'his left hand');
  assert.equal(check.contradictions[0].sourceDocument, 'npc.md, Passage 0');
  verdict.verdict = 'consistent';
  assert.equal((await checker.execute('Kael lost his left hand.', context)).verdict, 'consistent');
  verdict.quote = 'A made-up source';
  assert.equal((await checker.execute(message, context)).verdict, 'unknown');
});

test('attachment analysis uses the file, including fields absent on the first row', async () => {
  const content = JSON.stringify([{ name: 'extra' }, ...[1,1,1,1,1,9999].map(damage => ({ damage }))]);
  const attachments = [{ name: 'weapons.json', content }];
  const message = 'Help me check this file\n\n--- Attached: weapons.json ---\n' + content;
  assert.equal(classify(message, attachments).tool, 'balance-flagger');
  const result = await balance.execute(message, { attachments, ollamaClient: { generate: async () => null } });
  assert.equal(result.stats.totalItems, 7);
  assert.equal(result.outliers[0].value, 9999);
  assert.equal(parseBalanceData('Review stats: ' + content).items.length, 7);
  assert.equal(parseBalanceData('name,damage\n10mm Rifle,99').items[0].name, '10mm Rifle');
  assert.equal(classify('Help me write dialogue for Kael').tool, 'lore-dialogue');
});

test('memory chat, conversation list and detail share the same messages', async t => {
  const api = await serve(t);
  t.mock.method(ollama, 'generate', async () => stream('{"response":"Hi"}\n{"done":true}'));
  const response = await api('/chat', { message: 'Hello' });
  assert.match(await response.text(), /event: done/);
  const [conversation] = await (await api('/conversations')).json();
  const path = '/conversations/' + conversation._id;
  const { messages } = await (await api(path)).json();
  assert.deepEqual(messages.map(m => m.content), ['Hello', 'Hi']);
  assert.equal((await api('/chat', { message: 'Hello', conversationId: 'deleted' })).status, 404);
  assert.equal((await api('/chat', { message: ' ' })).status, 400);
});

test('a failed generation is never presented as a successful reply', async t => {
  const api = await serve(t);
  t.mock.method(ollama, 'generate', async () => stream('{"response":"partial"}\n{"error":"model failed"}\n'));
  const body = await (await api('/chat', { message: 'Hello' })).text();
  assert.match(body, /event: error\ndata: .*model failed/);
  assert.doesNotMatch(body, /event: done/);
});

test('the browser handles split SSE messages, server errors and premature close', async () => {
  const { readChatStream } = await import('../client/src/services/chatStream.js');
  const tokens = [];
  const done = await readChatStream(stream('event: token\ndata: {"token":"⚒"}\n\nevent: done\ndata: {"messageId":"1"}\n\n'),
    (_, data) => tokens.push(data.token));
  assert.equal(done.messageId, '1');
  assert.deepEqual(tokens, ['⚒']);
  await assert.rejects(readChatStream(stream('event: error\ndata: {"error":"offline"}\n\n')), /offline/);
  await assert.rejects(readChatStream(stream(':ok\n\n')), /ended before/);
});

test('a quoted CSV value cannot shift a stat into another column', () => {
  const csv = 'name,damage,price\r\n"Blade, ""Mk II""",12,98';
  const result = parseBalanceData(csv);
  assert.equal(result.items[0].name, 'Blade, "Mk II"');
  assert.equal(result.items[0].damage, 12);
  assert.equal(result.items[0].price, 98);
  assert.equal(classify(csv).tool, 'balance-flagger');
  assert.equal(parseBalanceData('name,stat\nblade,1,2').isValid, false);
  assert.equal(classify('Write dialogue, please.\nKael is here.\nMake it short.').tool, 'lore-dialogue');
  assert.equal(classify('Review stats: [{"damage": 12}]').tool, 'balance-flagger');
});

test('Unity and Godot editor frames are recognized without an exception header', () => {
  const { parseCrashLog } = require('../server/src/utils/parsers');
  const frames = [
    ['at: _ready (res://scripts/player.gd:42)', '_ready', 'res://scripts/player.gd', 42],
    ['res://world.gd:91 @ start()', 'start', 'res://world.gd', 91],
    ['Player.Update () (at Assets/Scripts/Player.cs:21)', 'Player.Update ()', 'Assets/Scripts/Player.cs', 21]
  ];
  for (const [log, method, file, lineNumber] of frames) {
    assert.equal(classify(log).tool, 'crash-analyzer');
    assert.deepEqual(parseCrashLog(log).stackFrames, [{method, file, lineNumber}]);
  }
});

test('an unrelated quote or malformed output cannot certify a disputed detail', async t => {
  t.mock.method(embeddings, 'embed', async () => [1, 0]);
  store.addChunks([{ _id:'k', text:'Kael lost his left hand. He wears a prosthetic hand.', embedding:[1,0] }]);
  for (const reply of ['invalid', JSON.stringify({quote:'He wears a prosthetic hand.', verdict:'consistent', explanation:'OK'})]) {
    const result = await checker.execute('Check this draft: Kael lost his right hand.', {ollamaClient:{generate:async()=>reply}});
    assert.equal(result.verdict,'unknown');
  }
});

test('only complete imports appear in summaries and deletion clears retrieval', async t => {
  const api = await serve(t);
  let resume;
  const wait = new Promise(resolve => { resume = resolve; });
  let started;
  const indexing = new Promise(resolve => { started = resolve; });
  t.mock.method(embeddings, 'embed', async () => { started(); await wait; return [1,0]; });
  const path = '/lore/documents';
  const upload = api(path,{filename:'test.md',content:'Test lore.'});
  await indexing;
  const before = await (await api(path)).json();
  resume();
  const {document} = await (await upload).json();
  assert(!before.some(d=>d._id===document._id));
  const summary = (await (await api(path+'?summary=1')).json()).find(d=>d._id===document._id);
  assert.equal(summary.chunkCount,1);
  assert.equal(summary.originalText,undefined);
  const detail = path+'/'+document._id;
  assert.equal((await (await api(detail)).json()).originalText,'Test lore.');
  assert.equal((await api(detail,null,{method:'DELETE'})).status,200);
  assert.equal((await api(detail)).status,404);
  assert.equal(store.chunks.size,0);
});

test('invalid API input returns a client error and configured model tags are respected', async t => {
  const api = await serve(t);
  assert.equal((await api('/lore/documents',{filename:123,content:'ok'})).status,400);
  assert.equal((await api('/lore/documents/invalid')).status,404);
  assert.equal((await api('/chat',{message:'stats',attachments:[{name:'x.csv',content:{}}]})).status,400);
  assert.equal((await api('/chat',null,{method:'POST',headers:{'Content-Type':'application/json'},body:'{'})).status,400);
  assert(ollama.hasModel(['embed:latest'],'embed'));
  assert(!ollama.hasModel(['llama:3b'],'llama:8b'));
});

test('truncated generation is excluded from history', async t => {
  const api = await serve(t);
  t.mock.method(ollama, 'generate', async () => stream('{"response":"unfinished"}\n'));
  const body = await (await api('/chat',{message:'Hello'})).text();
  assert.match(body,/event: error/);
  assert.doesNotMatch(body,/event: done/);
  const id = JSON.parse(body.match(/event: tool\ndata: (.+)/)[1]).conversationId;
  const {messages} = await (await api('/conversations/'+id)).json();
  assert.deepEqual(messages.map(m=>m.role),['user']);
});

test('attached crash logs reach the analyzer without being duplicated in user history', async t => {
  const api = await serve(t);
  let prompt;
  t.mock.method(ollama, 'generate', async args => {
    prompt = args.prompt;
    return stream('{"response":"Inspect _ready","done":true}\n');
  });
  const message = 'Help\n\n--- Attached: crash.log ---';
  const content = 'at: _ready (res://demo.gd:73)';
  const response = await api('/chat',{message,attachments:[{name:'crash.log',content}]});
  const body = await response.text();
  assert.match(body, /"tool":"crash-analyzer"/);
  assert.match(body, /"lineNumber":73/);
  assert.equal(prompt.split(content).length,2);
  const id = JSON.parse(body.match(/event: tool\ndata: (.+)/)[1]).conversationId;
  const {messages} = await (await api('/conversations/'+id)).json();
  assert.equal(messages[0].content,message);
  assert.equal(messages[1].toolMetadata.stackFrames[0].lineNumber,73);
});

test('a generation stopped by the model token limit cannot be saved as complete', async t => {
  const api = await serve(t);
  t.mock.method(ollama, 'generate', async () => stream('{"response":"Half","done":true,"done_reason":"length"}'));
  const body = await (await api('/chat',{message:'Hello'})).text();
  assert.match(body,/event: error/);
  assert.doesNotMatch(body,/event: done/);
});

test('health reports missing models even when other models are installed', async t => {
  const api = await serve(t);
  t.mock.method(ollama, 'listModels', async () => ['other:8b', ollama.embeddingModel]);
  const {ollama:status,mongodb} = await (await api('/health')).json();
  assert.equal(status.available,false);
  assert.equal(status.embeddingAvailable,true);
  assert.equal(mongodb,'disconnected');
});

test('a deleted conversation cannot receive a late assistant message', async t => {
  const api = await serve(t);
  const {inMemoryMessages} = require('../server/src/services/memoryStore');
  const {_id} = await (await api('/conversations',{title:'Delete while streaming'})).json();
  t.mock.method(ollama, 'generate', async () => {
    assert.equal((await api('/conversations/'+_id,null,{method:'DELETE'})).status,200);
    return stream('{"response":"late","done":true}\n');
  });
  const body = await (await api('/chat',{conversationId:_id,message:'Hello'})).text();
  assert.doesNotMatch(body,/event: done/);
  assert.equal(inMemoryMessages.has(_id),false);
});

test('short verification commands check facts without overriding logs or item data', () => {
  for (const command of ['Check', 'Verify', 'Check this', 'Audit', 'Validate']) {
    assert.equal(classify(command + ': Kael lost his right hand.').tool, 'lore-checker');
  }
  assert.equal(classify('Check: NullReferenceException at NPC.Start').tool, 'crash-analyzer');
  assert.equal(classify('Check: [{"damage": 100}]').tool, 'balance-flagger');
  assert.equal(classify('user://scripts/player.gd:18 @ jump()').tool, 'crash-analyzer');
  assert.equal(classify('Write dialogue for the checkpoint guard.').tool, 'lore-dialogue');
});

test('a positive verdict cannot cite the opposite side of an injury', async t => {
  t.mock.method(embeddings, 'embed', async () => [1, 0]);
  store.addChunks([{ _id: 'k', text: 'Kael lost his left hand.', embedding: [1, 0] }]);
  const result = await checker.execute('Check: Kael lost his right hand.', {
    ollamaClient: { generate: async () => JSON.stringify({
      verdict: 'consistent', quote: 'his left hand', explanation: 'The account matches.'
    }) }
  });
  assert.equal(result.verdict, 'unknown');
});

test('keyword fallback preserves words outside the English alphabet', async () => {
  const text = 'Страж башни';
  store.addChunks([{ _id: 'guard', text, embedding: [] }]);
  const results = await store.search(embeddings.computeTfIdf('страж'));
  assert.equal(results[0]?.chunkId, 'guard');
});

test('multipart lore upload retains text and metadata', async t => {
  const api = await serve(t);
  t.mock.method(embeddings, 'embed', async () => [1, 0]);
  const form = new FormData();
  form.append('file', new Blob(['Kael is a blacksmith.'], { type: 'text/plain' }), 'kael.txt');
  const response = await api('/lore/documents', null, { method: 'POST', body: form });
  assert.equal(response.status, 200);
  const { document, chunkCount } = await response.json();
  assert.equal(chunkCount, 1);
  assert.equal(document.filename, 'kael.txt');
  assert.equal(document.originalText, 'Kael is a blacksmith.');
});
