const embeddingService = require('../services/embeddingService');
const vectorStore = require('../services/vectorStore');

/**
 * Generates NPC dialogue grounded in retrieved lore passages.
 * @param {string} message - User's dialogue request
 * @param {object} context - { vectorStore, embeddingService, ollamaClient }
 */
async function execute(message, { ollamaClient }) {
  // 1. Embed the user's message
  const queryEmbedding = await embeddingService.embed(message);

  // 2. Search for relevant lore chunks
  let results = [];
  if (queryEmbedding !== null && queryEmbedding !== undefined) {
    results = await vectorStore.search(queryEmbedding, 5);
  } else {
    console.warn('loreDialogue: Embedding returned null, skipping RAG retrieval');
  }

  // 3. Compute retrieval confidence
  const retrievalConfidence = vectorStore.getRetrievalConfidence(results);

  // 4. Build system prompt with lore context
  let loreContext = '';
  if (results.length > 0) {
    results.forEach(r => {
      loreContext += `---\n[Source: ${r.documentName}, Passage ${r.chunkIndex}]\n${r.text}\n`;
    });
  }

  const system = `You are an NPC dialogue writer for a fantasy game. Keep responses concise — 100 words max.

${results.length > 0 ? `Relevant lore from the game's canon:\n${loreContext}---\n\nRules:
- Write 2-3 dialogue exchanges maximum, not more
- Ground dialogue in specific details from the lore passages above
- After the dialogue, add a brief "Sources:" line listing which passages you used (e.g., "Sources: Aetherium_Chronicles Passage 2, factions Passage 1")
- NEVER contradict established facts
- Keep it vivid but short` : `No lore documents loaded. Write creative dialogue but keep it brief (2-3 exchanges). Note: upload lore documents for grounded generation.`}`;

  // 5. Generate with streaming
  const stream = await ollamaClient.generate({ prompt: message, system, stream: true });

  // 6. Build citations
  const citations = results.map(r => ({
    documentName: r.documentName,
    chunkIndex: r.chunkIndex,
    text: r.text,
    similarity: Math.round(r.similarity * 100) / 100
  }));

  return { content: null, citations, retrievalConfidence, stream };
}

module.exports = { execute };
