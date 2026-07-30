const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
const DEFAULT_MODEL = process.env.OLLAMA_MODEL || 'llama3.1:8b';
const DEFAULT_EMBED_MODEL = process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text';

class OllamaClient {
  async generate({ prompt, system, model = DEFAULT_MODEL, stream = false }) {
    try {
      const response = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, prompt, system, stream })
      });
      if (!response.ok) throw new Error(`Ollama API error: ${response.statusText}`);
      if (stream) return response.body;
      const data = await response.json();
      return data.response;
    } catch (err) {
      console.warn(`Ollama generate warning (${err.message}). Local Ollama service is not running at ${OLLAMA_BASE_URL}.`);
      
      const offlineMsg = `ℹ️ **Ollama Service Offline**\n\nTo enable full local LLM generation, start Ollama on your machine:\n\`\`\`bash\nollama run ${model}\n\`\`\`\n*Deterministic tool routing, RAG context retrieval, stack trace parsing, and z-score outlier analysis continue to function offline.*`;
      
      if (stream) {
        // Return a readable stream emitting the offline fallback message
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
      const response = await fetch(`${OLLAMA_BASE_URL}/api/embed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, input: text })
      });
      if (!response.ok) throw new Error(`Ollama embed error: ${response.statusText}`);
      const data = await response.json();
      return { embeddings: data.embeddings };
    } catch (err) {
      console.warn(`Ollama embed warning (${err.message}). Falling back to TF-IDF.`);
      return { embeddings: [] };
    }
  }

  async listModels() {
    try {
      const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`);
      if (!response.ok) throw new Error(`Ollama list error: ${response.statusText}`);
      const data = await response.json();
      return data.models ? data.models.map(m => m.name) : [];
    } catch (err) {
      return [];
    }
  }

  async isAvailable() {
    try {
      const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`);
      return response.ok;
    } catch {
      return false;
    }
  }
}

module.exports = new OllamaClient();
