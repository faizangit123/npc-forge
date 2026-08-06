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

  const system = `You are a lead RPG narrative designer. ALWAYS write a full, comprehensive, multi-turn RPG conversation (4+ dialogue exchanges, target 220-280 words). NEVER output a short 1-2 line response, even if the user prompt asks for a "greeting" or "hello".

${results.length > 0 ? `Canonical Lore Context:
${loreContext}---

MANDATORY RULES:
1. ALWAYS write a full 4-turn conversation between the character and the traveler/interlocutor.
2. Format speaker names in bold, e.g. **Character Name**: "Dialogue text..."
3. Include rich environmental descriptions & stage directions in italics, e.g. *(adjusts dark violet robes as ancient ambient crystals hum overhead)*
4. Seamlessly weave specific places, historical events, and canonical details from the lore context into the dialogue.
5. Provide a deep, compelling interaction that feels like an AAA RPG cutscene dialogue.
6. At the end, add: **Lore Grounding:** [Document Name, Passage X]` : `ALWAYS write a full 4-turn interactive RPG conversation (220-280 words) with speaker names in bold and actions in italics. NEVER output a short 1-2 line greeting.`}`;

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
