const ollamaClient = require('./ollamaClient');

class EmbeddingService {
  constructor() {
    this.provider = 'idle';
    this.dimensions = null;
  }

  async embed(text) {
    try {
      const { embeddings } = await ollamaClient.embed(text);
      const vector = embeddings?.[0];
      if (Array.isArray(vector) && vector.length && vector.every(Number.isFinite)) {
        this.provider = 'ollama';
        this.dimensions = vector.length;
        return vector;
      }
    } catch (err) {
      console.warn('Using keyword retrieval:', err.message);
    }
    this.provider = 'keyword';
    this.dimensions = null;
    return this.computeTfIdf(text);
  }

  computeTfIdf(text) {
    const tokens = text.normalize('NFC').toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u);
    const stopWords = new Set(['the','a','an','and','or','but','in','on','at','to','for','with','about','as','by','of','this','that','it','is','are','was','were','be','been','will','would','can','could','should','have','has','had','do','does','did','i','you','he','she','we','they','what','which','who','whom','whose','when','where','why','how']);
    
    const vector = Object.create(null);
    tokens.forEach(token => {
      if (!token || stopWords.has(token)) return;
      // Simple stem
      let stem = token.replace(/(ing|ed|ly|s)$/, '');
      if (stem.length < 2) stem = token;
      
      vector[stem] = (vector[stem] || 0) + 1;
    });
    
    return vector;
  }

  getStatus() {
    return {
      level: this.provider,
      dimensions: this.dimensions,
      label: { indicator: this.provider, text: this.provider === 'idle' ? 'Search idle' : 'Using ' + this.provider }
    };
  }
}

module.exports = new EmbeddingService();
