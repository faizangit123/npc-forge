const LoreChunk = require('../models/LoreChunk');
const cosineSimilarity = require('../utils/cosine');
const embeddingService = require('./embeddingService');

class VectorStore {
  constructor() {
    this.chunks = new Map();
    this.loaded = false;
  }

  async loadAll() {
    const chunks = await LoreChunk.find({}).lean();
    this.chunks.clear();
    this.addChunks(chunks);
    this.loaded = true;
    console.log('Loaded', this.chunks.size, 'chunks into VectorStore');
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

  async search(queryEmbedding, topK = 5, queryText = '') {
    if (!queryEmbedding) return [];
    const dense = Array.isArray(queryEmbedding);
    // Older imports may have no embedding, or use a different dimension.
    const terms = dense ? embeddingService.computeTfIdf(queryText) : queryEmbedding;
    const queryNorm = Math.sqrt(Object.values(terms).reduce((sum, weight) => sum + weight * weight, 0));
    const results = [];
    for (const [id, chunk] of this.chunks) {
      let similarity;
      if (dense && chunk.embedding?.length === queryEmbedding.length) {
        similarity = cosineSimilarity(queryEmbedding, chunk.embedding);
      } else {
        if (!queryNorm) continue;
        const weights = chunk.tfidfVector;
        const dot = Object.keys(terms).reduce((s, key) => s + terms[key] * (weights[key] || 0), 0);
        if (!dot) continue;
        similarity = dot / (queryNorm * Math.hypot(...Object.values(weights)));
      }
      if (similarity > 0.05) {
        results.push({
          chunkId: id, documentId: chunk.documentId?.toString(), text: chunk.text, documentName: chunk.documentName,
          chunkIndex: chunk.chunkIndex, similarity
        });
      }
    }
    return results.sort((a, b) => b.similarity - a.similarity).slice(0, topK);
  }

  getRetrievalConfidence(results) {
    if (results.length === 0) {
      return { avgSimilarity: 0, maxSimilarity: 0, chunksUsed: 0, uniqueDocuments: 0, confidenceLevel: 'none', suggestion: 'No lore documents retrieved.' };
    }
    
    const similarities = results.map(r => r.similarity);
    const avgSimilarity = similarities.reduce((a, b) => a + b, 0) / similarities.length;
    const maxSimilarity = Math.max(...similarities);
    const uniqueDocs = new Set(results.map(r => r.documentId || r.documentName)).size;
    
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
