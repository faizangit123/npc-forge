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

  const system = `You are an NPC dialogue writer for a fantasy game. You must write dialogue that is consistent with the established lore.

${results.length > 0 ? `Here are relevant lore passages from the game's canon:\n${loreContext}---\n\nRules:
- All dialogue MUST be consistent with the lore passages above
- Reference specific details from the lore to ground the dialogue
- Match the requested tone and character personality
- If the lore doesn't cover something, you may improvise but NEVER contradict established facts
- After the dialogue, list which lore passages you referenced` : `No lore documents are currently loaded. Write creative dialogue but note that there is no canonical lore to reference. Consider uploading lore documents for grounded generation.`}`;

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
