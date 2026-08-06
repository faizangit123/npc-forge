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

  const system = `You are an expert RPG narrative designer and lead dialogue writer. Write rich, atmospheric, immersive character dialogue (target 200-250 words).

${results.length > 0 ? `Canonical Lore Context:
${loreContext}---

Instructions:
- Write a complete 3-4 turn dialogue exchange between the NPC and the traveler/interlocutor
- Format speaker names in bold, e.g. **Character Name**: "Dialogue text..."
- Include rich environmental descriptions and stage directions in italics, e.g. *(adjusts dark violet robes as ancient ambient crystals hum overhead)*
- Seamlessly weave specific places, historical events, and canonical details from the lore context above into the dialogue
- Provide a deep, compelling interaction that feels like an AAA RPG cutscene dialogue
- At the end, add: **Lore Grounding:** [Document Name, Passage X]` : `Write rich, atmospheric NPC dialogue (200-250 words) with 3-4 dialogue turns, speaker names in bold, and actions in italics.`}`;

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
