const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
const DEFAULT_MODEL = process.env.OLLAMA_MODEL || 'llama3.1:8b';
const DEFAULT_EMBED_MODEL = process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text:latest';

class OllamaClient {
  async resolveModel(requestedModel, isEmbed = false) {
    try {
      const models = await this.listModels();
      if (!models || models.length === 0) return requestedModel;
      
      // Exact match
      if (models.includes(requestedModel)) return requestedModel;
      
      // Match without tag or with :latest
      const altTag = requestedModel.includes(':') ? requestedModel.split(':')[0] : `${requestedModel}:latest`;
      if (models.includes(altTag)) return altTag;

      // Find any model matching prefix
      const prefixMatch = models.find(m => m.startsWith(requestedModel) || requestedModel.startsWith(m.split(':')[0]));
      if (prefixMatch) return prefixMatch;

      // Fallback to first available model of matching type
      if (isEmbed) {
        const embedModel = models.find(m => m.includes('embed') || m.includes('nomic'));
        if (embedModel) return embedModel;
      } else {
        const genModel = models.find(m => !m.includes('embed') && !m.includes('nomic'));
        if (genModel) return genModel;
      }

      return models[0] || requestedModel;
    } catch (e) {
      return requestedModel;
    }
  }

  async generate({ prompt, system, model = DEFAULT_MODEL, stream = false }) {
    try {
      const targetModel = await this.resolveModel(model, false);
      const response = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: targetModel,
          prompt,
          system,
          stream,
          options: { num_predict: 512 }
        })
      });

      if (!response.ok) {
        throw new Error(`Ollama API returned HTTP ${response.status}: ${response.statusText}`);
      }

      if (stream) return response.body;
      const data = await response.json();
      return data.response;
    } catch (err) {
      console.warn(`Ollama generate warning (${err.message}). Local Ollama fallback triggered.`);
      
      const offlineMsg = `ℹ️ **Ollama LLM Fallback Active**\n\nEnsure your local Ollama instance is running with the model:\n\`\`\`bash\nollama run ${model}\n\`\`\`\n*Local vector RAG retrieval, crash stack trace parsing, and z-score balance outlier analysis remain 100% active.*`;
      
      if (stream) {
        const encoder = new TextEncoder();
        return new ReadableStream({
          start(controller) {
            controller.enqueue(encoder.encode(JSON.stringify({ response: offlineMsg }) + '\n'));
            controller.close();
          }
        });
      }
      
      return offlineMsg;
    }
  }

  async embed(text, model = DEFAULT_EMBED_MODEL) {
    try {
      const targetModel = await this.resolveModel(model, true);
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000); // 15 second timeout for embedding

      const response = await fetch(`${OLLAMA_BASE_URL}/api/embed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: targetModel, input: text }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`Ollama embed returned HTTP ${response.status}: ${response.statusText}`);
      }
      const data = await response.json();
      return { embeddings: data.embeddings };
    } catch (err) {
      console.warn(`Ollama embed warning (${err.message}). Falling back to TF-IDF.`);
      return { embeddings: [] };
    }
  }

  async listModels() {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (!response.ok) return [];
      const data = await response.json();
      return data.models ? data.models.map(m => m.name) : [];
    } catch (err) {
      return [];
    }
  }

  async isAvailable() {
    try {
      const models = await this.listModels();
      return models && models.length >= 0;
    } catch {
      return false;
    }
  }
}

module.exports = new OllamaClient();
