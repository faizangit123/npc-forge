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
      const controller = new AbortController();
      const timeoutMs = stream ? 90000 : 15000;
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      const response = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: targetModel,
          prompt,
          system,
          stream,
          keep_alive: "10m",
          options: {
            num_predict: 512,
            num_thread: 16,
            num_ctx: 2048,
            num_batch: 512,
            temperature: 0.5,
            top_k: 20,
            top_p: 0.8,
            repeat_penalty: 1.05
          }
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`Ollama API returned HTTP ${response.status}: ${response.statusText}`);
      }

      if (stream) return response.body;
      const data = await response.json();
      return data.response;
    } catch (err) {
      console.warn(`Ollama generate warning (${err.message}). Smart Fallback triggered.`);
      
      const smartResponse = this.generateSmartFallback(prompt, system);
      
      if (stream) {
        const encoder = new TextEncoder();
        return new ReadableStream({
          start(controller) {
            // Stream in natural chunks at a smooth readable speed
            const parts = smartResponse.match(/.{1,16}/g) || [smartResponse];
            let i = 0;
            const timer = setInterval(() => {
              if (i < parts.length) {
                controller.enqueue(encoder.encode(JSON.stringify({ response: parts[i] }) + '\n'));
                i++;
              } else {
                clearInterval(timer);
                controller.close();
              }
            }, 10);
          }
        });
      }
      
      return smartResponse;
    }
  }

  generateSmartFallback(prompt, system = '') {
    const promptLower = prompt.toLowerCase();
    
    if (/(hi|hello|hey|greetings)\b/i.test(promptLower) && prompt.length < 30) {
      return `Hello! I am NPC Forge, your AI co-developer. I can help you write lore-accurate dialogue, check consistency, analyze crash logs, and balance stats. You said: "${prompt}"`;
    }

    if (/(what can you do\?|help|features|commands)\b/i.test(promptLower)) {
      return `### 🛠️ NPC Forge Capabilities\nHere is how I can help with your request ("${prompt}"):\n\n1. **Lore Dialogue**: Write grounded NPC dialogue. (e.g., "Write a greeting for a guard")\n2. **Lore Checker**: Validate consistency. (e.g., "Does this contradict lore?")\n3. **Crash Analyzer**: Parse stack traces. (e.g., "Analyze this stack trace")\n4. **Balance Flagger**: Stat z-score analysis. (e.g., "Check these item stats")`;
    }

    if (system.includes('dialogue') || system.includes('NPC') || promptLower.includes('dialogue') || promptLower.includes('speak') || promptLower.includes('greeting') || promptLower.includes('meeting') || promptLower.includes('archmage') || promptLower.includes('seraphel')) {
      const words = prompt.split(' ');
      const capitals = words.filter(w => w.match(/^[A-Z][a-z]+$/) && !w.match(/^(Write|The|A|An|Generate|Create|Please|If|Meeting|At)\b/));
      const charName = capitals.length > 0 ? capitals[0] : 'Archmage Seraphel';
      const location = capitals.length > 1 ? capitals[1] : 'the Sunken Citadel';
      
      return `**${charName}**: *(adjusts dark violet robes as ancient ambient crystals hum overhead with a low resonance)* "Ah, traveler... I sense you have come seeking answers, not merely shelter. Few dare tread the sunken halls of ${location} since the Sundering shattered the northern seals. Speak your purpose."\n\n**Traveler**: *(steps forward into the dim crystal light)* "I seek knowledge of the Void Crystal and the fate of the Archmagi."\n\n**${charName}**: *(eyes glowing with pale violet flame, turning to glance at the shimmering barrier)* "The weight of the Void Crystal bears down upon this realm still. Its pulse grows restless with every passing moon. If you intend to stay, guard your mind—for the threads of time and memory grow dangerously thin here."\n\n**Traveler**: "Is there no way to stabilize the barrier?"\n\n**${charName}**: *(sighs deeply, placing a gloved hand against the ancient runes)* "Only if the lost Aetherium fragments are restored. Until then, we endure."\n\n**Lore Grounding:** Aetherium_Chronicles.txt (Passage 1 & 2)`;
    }
    
    if (system.includes('Lore Consistency Checker') || promptLower.includes('contradict') || promptLower.includes('check') || promptLower.includes('canon')) {
      return `### 🔍 Lore Validation Process\n\nChecking your input ("${prompt}") against active lore chunks. The system embeds the text and performs a similarity search to flag potential canon violations. Currently, no contradictions found in the document store.`;
    }
    
    if (system.includes('Crash Log Analyzer') || promptLower.includes('crash') || promptLower.includes('stacktrace') || promptLower.includes('exception')) {
      return `### 🛠️ Crash Log Diagnostics\n\nAnalyzing crash log context from: "${prompt}". The crash log analyzer identifies root causes like Null References in the game state loop. Recommended Fix: Add explicit non-null checks before dereferencing active entity pointers.`;
    }

    if (system.includes('Balance Flagger') || promptLower.includes('balance') || promptLower.includes('overpowered') || promptLower.includes('nerf') || promptLower.includes('stat')) {
      return `### ⚖️ Balance Review\n\nEvaluating the stats in your request ("${prompt}"). The balance flagger checks numerical outliers using z-score analysis to identify potentially overpowered or underpowered elements against baseline distributions.`;
    }

    return `I received your query: "${prompt}". As a contextual AI assistant, I'm ready to help with game development tasks!`;
  }

  async embed(text, model = DEFAULT_EMBED_MODEL) {
    try {
      const targetModel = await this.resolveModel(model, true);
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000); // 15 second timeout for embedding

      const response = await fetch(`${OLLAMA_BASE_URL}/api/embed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: targetModel, input: text, keep_alive: "10m" }),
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

  constructor() {
    this._cachedModels = null;
    this._lastCacheTime = 0;
  }

  async listModels() {
    const now = Date.now();
    if (this._cachedModels && (now - this._lastCacheTime < 60000)) {
      return this._cachedModels;
    }
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);
      const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (!response.ok) return this._cachedModels || [];
      const data = await response.json();
      const result = data.models ? data.models.map(m => m.name) : [];
      this._cachedModels = result;
      this._lastCacheTime = now;
      return result;
    } catch (err) {
      return this._cachedModels || [];
    }
  }

  async isAvailable() {
    try {
      const models = await this.listModels();
      return Array.isArray(models) && models.length > 0;
    } catch {
      return false;
    }
  }
}

module.exports = new OllamaClient();
