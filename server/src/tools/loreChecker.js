const embeddingService = require('../services/embeddingService');
const vectorStore = require('../services/vectorStore');

/**
 * Consistency checker — THE HERO FEATURE.
 * Compares dialogue drafts against canonical lore and flags contradictions.
 */
async function execute(message, { ollamaClient }) {
  // 1. Extract dialogue draft from the message
  const draftMatch = message.match(/(?:check|verify|validate|review|audit|consistent)[^:]*:(.*)/is);
  const draftText = draftMatch ? draftMatch[1].trim() : message;

  // 2. Embed the draft
  const queryEmbedding = await embeddingService.embed(draftText);

  // 3. Search for relevant lore
  let results = [];
  if (queryEmbedding !== null && queryEmbedding !== undefined) {
    results = await vectorStore.search(queryEmbedding, 5);
  } else {
    console.warn('loreChecker: Embedding returned null, skipping RAG retrieval');
  }

  // 4. Compute retrieval confidence
  const retrievalConfidence = vectorStore.getRetrievalConfidence(results);

  // 5. Build lore context
  let loreContext = '';
  results.forEach(r => {
    loreContext += `---\n[Source: ${r.documentName}, Passage ${r.chunkIndex}]\n${r.text}\n`;
  });

  const system = `You are a lore consistency checker for a game development team. Your job is to identify contradictions between a dialogue draft and the established canonical lore.

Canonical Lore Passages:
${loreContext}---

Dialogue Draft to Check:
"""
${draftText}
"""

Instructions:
1. Carefully compare every claim, fact, name, date, and detail in the dialogue against the lore passages.
2. For each contradiction found, respond in this EXACT format:

CONTRADICTION:
Claim: [what the dialogue says]
Source: [document name]
Actual Lore: [quote the EXACT text from the lore passage that conflicts]
Explanation: [why this is a contradiction]

3. If no contradictions are found, respond with: "NO CONTRADICTIONS FOUND. The dialogue is consistent with the provided lore."
4. Be thorough — check names, dates, relationships, locations, events, character traits.
5. Only flag ACTUAL contradictions with the provided lore. Do not flag things that are simply not mentioned in the lore.`;

  // 6. Generate (NOT streaming — we need to parse the full response)
  const responseText = await ollamaClient.generate({ prompt: draftText, system, stream: false });

  // 7. Parse contradictions from the response
  const contradictions = [];
  const contradictionRegex = /CONTRADICTION:\s*Claim:\s*(.*?)\s*Source:\s*(.*?)\s*Actual Lore:\s*(.*?)\s*Explanation:\s*(.*?)(?=CONTRADICTION:|$)/gs;
  let match;
  while ((match = contradictionRegex.exec(responseText)) !== null) {
    contradictions.push({
      claim: match[1].trim(),
      sourceDocument: match[2].trim(),
      actualLore: match[3].trim(),
      explanation: match[4].trim()
    });
  }

  // 8. Build citations
  const citations = results.map(r => ({
    documentName: r.documentName,
    chunkIndex: r.chunkIndex,
    text: r.text,
    similarity: Math.round(r.similarity * 100) / 100
  }));

  return { content: responseText, contradictions, citations, retrievalConfidence };
}

module.exports = { execute };
