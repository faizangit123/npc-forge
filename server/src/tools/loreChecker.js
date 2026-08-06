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

  const system = `You are a lore consistency checker. Be concise — keep your entire response under 120 words.

Canon Lore:
${loreContext}---

Claim to Check:
"${draftText}"

Respond in EXACTLY this format:

If contradiction found:
**VERDICT: ❌ CONTRADICTION**
**Claim:** [what was claimed]
**Actual Lore:** [exact quote from the source]
**Source:** [document name, passage number]
**Why:** One sentence explaining the conflict.

If consistent:
**VERDICT: ✅ CONSISTENT**
The claim matches [source document, passage X]. No contradictions found.

Only flag ACTUAL contradictions with provided lore. Be direct, no filler.`;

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
