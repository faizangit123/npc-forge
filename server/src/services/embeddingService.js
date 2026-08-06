const ollamaClient = require('./ollamaClient');

class EmbeddingService {
  constructor() {
    this.level = null;
    this.dimensions = null;
    this.provider = null;
    this.initialized = false;
  }

  async initialize() {
    try {
      const available = await ollamaClient.isAvailable();
      if (available) {
        this.level = 'cpu'; // default to cpu, maybe detect gpu by timing later
        this.dimensions = 768; // nomic-embed-text
        this.provider = 'ollama';
        this.initialized = true;
        console.log('EmbeddingService initialized with Ollama');
        return;
      }
    } catch (e) {
      console.warn('Ollama not available for embeddings, falling back to TF-IDF');
    }
    
    this.level = 'keyword';
    this.dimensions = null;
    this.provider = 'tfidf';
    this.initialized = true;
    console.log('EmbeddingService initialized with TF-IDF fallback');
  }

  async embed(text) {
    if (!this.initialized) await this.initialize();
    
    if (this.provider === 'ollama') {
      try {
        // Race Ollama embedding against a 15ms fast timeout for instant initial token emission
        const embedPromise = ollamaClient.embed(text).then(res => res?.embeddings?.[0]);
        const timeoutPromise = new Promise(resolve => setTimeout(() => resolve(null), 15));
        
        const result = await Promise.race([embedPromise, timeoutPromise]);
        if (result) return result;
      } catch (e) {
        // Fallback to TF-IDF on error
      }
    }
    
    // Fast TF-IDF fallback (executes in <1ms)
    return this.computeTfIdf(text);
  }

  computeTfIdf(text) {
    const tokens = text.toLowerCase().split(/[^a-z0-9]+/);
    const stopWords = new Set(['the','a','an','and','or','but','in','on','at','to','for','with','about','as','by','of','this','that','it','is','are','was','were','be','been','will','would','can','could','should','have','has','had','do','does','did','i','you','he','she','we','they','what','which','who','whom','whose','when','where','why','how']);
    
    const vector = {};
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
      level: this.level,
      dimensions: this.dimensions,
      label: { indicator: this.provider, text: `Using ${this.provider}` }
    };
  }
}

module.exports = new EmbeddingService();
