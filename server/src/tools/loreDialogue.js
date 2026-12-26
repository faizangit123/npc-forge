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
    results = await vectorStore.search(queryEmbedding, 3, message);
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

  const system = `You are a concise RPG dialogue writer. Write a short, punchy 2-turn dialogue exchange (100-120 words max). Do NOT write long monologues or long multi-page chats.

${results.length > 0 ? `Canonical Lore Context:
${loreContext}---

Formatting Rules:
1. Write 2 short dialogue turns maximum: NPC speaker, then Traveler response.
2. Format speaker names in bold, e.g. **Character Name**: "Dialogue text..."
3. Include subtle stage directions in italics, e.g. *(adjusts dark violet robes)*
4. Ground the dialogue in specific lore details from above.
5. Keep it short, crisp, and vivid (under 120 words max).
6. End with: **Lore Grounding:** [Document Name, Passage X]` : `Write short, crisp 2-turn RPG dialogue (under 120 words max). Format names in bold, actions in italics.`}`;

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
