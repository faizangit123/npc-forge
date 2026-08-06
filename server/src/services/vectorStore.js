const LoreChunk = require('../models/LoreChunk');
const cosineSimilarity = require('../utils/cosine');
const embeddingService = require('./embeddingService');

class VectorStore {
  constructor() {
    this.chunks = new Map();
    this.loaded = false;
  }

  async loadAll() {
    try {
      const chunks = await LoreChunk.find({});
      this.chunks.clear();
      chunks.forEach(chunk => {
        this.chunks.set(chunk._id.toString(), {
          text: chunk.text,
          embedding: chunk.embedding,
          documentId: chunk.documentId,
          documentName: chunk.documentName,
          chunkIndex: chunk.chunkIndex,
          tfidfVector: embeddingService.computeTfIdf(chunk.text)
        });
      });
      this.loaded = true;
      console.log(`Loaded ${this.chunks.size} chunks into VectorStore`);
    } catch (e) {
      console.error('Failed to load chunks:', e);
    }
  }
  
  addChunks(chunks) {
    chunks.forEach(chunk => {
      this.chunks.set(chunk._id.toString(), {
        text: chunk.text,
        embedding: chunk.embedding,
        documentId: chunk.documentId,
        documentName: chunk.documentName,
        chunkIndex: chunk.chunkIndex,
        tfidfVector: embeddingService.computeTfIdf(chunk.text)
      });
    });
  }
  
  removeByDocumentId(docId) {
    const idStr = docId.toString();
    for (const [key, value] of this.chunks.entries()) {
      if (value.documentId.toString() === idStr) {
        this.chunks.delete(key);
      }
    }
  }

  async search(queryEmbedding, topK = 5) {
    if (!queryEmbedding) return [];

    const isDenseArray = Array.isArray(queryEmbedding);

    const results = [];
    for (const [id, chunk] of this.chunks.entries()) {
      if (isDenseArray && chunk.embedding && chunk.embedding.length > 0) {
        const similarity = cosineSimilarity(queryEmbedding, chunk.embedding);
        if (similarity > 0.05) {
          results.push({ chunkId: id, text: chunk.text, documentName: chunk.documentName, chunkIndex: chunk.chunkIndex, similarity });
        }
      } else {
        // TF-IDF keyword vector search
        const tfidfQuery = isDenseArray ? null : queryEmbedding;
        if (tfidfQuery && chunk.tfidfVector) {
          let score = 0;
          for (const [term, weight] of Object.entries(tfidfQuery)) {
            if (chunk.tfidfVector[term]) {
              score += weight * chunk.tfidfVector[term];
            }
          }
          if (score > 0) {
            results.push({ chunkId: id, text: chunk.text, documentName: chunk.documentName, chunkIndex: chunk.chunkIndex, similarity: score });
          }
        }
      }
    }

    if (!isDenseArray && results.length > 0) {
      const maxScore = Math.max(...results.map(r => r.similarity), 1);
      results.forEach(r => r.similarity = r.similarity / maxScore);
    }

    return results.sort((a, b) => b.similarity - a.similarity).slice(0, topK);
  }

  async searchKeyword(queryTokens, topK = 5) {
    const results = [];
    for (const [id, chunk] of this.chunks.entries()) {
      if (chunk.tfidfVector) {
        let score = 0;
        for (const [term, weight] of Object.entries(queryTokens)) {
          if (chunk.tfidfVector[term]) {
            score += weight * chunk.tfidfVector[term];
          }
        }
        results.push({ chunkId: id, text: chunk.text, documentName: chunk.documentName, chunkIndex: chunk.chunkIndex, similarity: score });
      }
    }
    
    // Normalize slightly for ranking
    const maxScore = Math.max(...results.map(r => r.similarity), 1);
    results.forEach(r => r.similarity = r.similarity / maxScore);

    return results.sort((a, b) => b.similarity - a.similarity).slice(0, topK);
  }

  getRetrievalConfidence(results) {
    if (results.length === 0) {
      return { avgSimilarity: 0, maxSimilarity: 0, chunksUsed: 0, uniqueDocuments: 0, confidenceLevel: 'none', suggestion: 'No lore documents retrieved.' };
    }
    
    const similarities = results.map(r => r.similarity);
    const avgSimilarity = similarities.reduce((a, b) => a + b, 0) / similarities.length;
    const maxSimilarity = Math.max(...similarities);
    const uniqueDocs = new Set(results.map(r => r.documentName)).size;
    
    // Use maxSimilarity for confidence — the best match matters most.
    // Thresholds calibrated for local Ollama embeddings and TF-IDF vectors.
    let confidenceLevel = 'low';
    if (maxSimilarity > 0.35) confidenceLevel = 'high';
    else if (maxSimilarity > 0.18) confidenceLevel = 'medium';
    
    const suggestion = confidenceLevel === 'low' ? 'Try importing more lore documents for better coverage' : null;

    return { avgSimilarity, maxSimilarity, chunksUsed: results.length, uniqueDocuments: uniqueDocs, confidenceLevel, suggestion };
  }

  getStats() {
    const docs = new Set();
    for (const chunk of this.chunks.values()) {
      docs.add(chunk.documentId.toString());
    }
    return { totalChunks: this.chunks.size, totalDocuments: docs.size, loaded: this.loaded };
  }
}

module.exports = new VectorStore();
