/**
 * Splits text into overlapping chunks
 * @param {string} text - Raw text to chunk
 * @param {object} options - { chunkSize, chunkOverlap }
 * @returns {Array<{text: string, startIndex: number}>}
 */
function chunkText(text, { chunkSize = 500, chunkOverlap = 50 } = {}) {
  if (!text || typeof text !== 'string') return [];

  const words = text.split(/(\s+)/); // Keep whitespace delimiters for accurate character indexing
  const tokens = [];
  let charPos = 0;

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    if (word.trim().length > 0) {
      tokens.push({ word, charPos });
    }
    charPos += word.length;
  }

  if (tokens.length === 0) return [];

  const chunks = [];
  let startTokenIndex = 0;

  while (startTokenIndex < tokens.length) {
    const endTokenIndex = Math.min(startTokenIndex + chunkSize, tokens.length);
    const chunkTokens = tokens.slice(startTokenIndex, endTokenIndex);

    const chunkTextStr = chunkTokens.map(t => t.word).join(' ');
    const startIndex = chunkTokens[0].charPos;

    chunks.push({
      text: chunkTextStr,
      startIndex
    });

    if (endTokenIndex >= tokens.length) break;

    startTokenIndex += (chunkSize - chunkOverlap);
  }

  return chunks;
}

module.exports = chunkText;
