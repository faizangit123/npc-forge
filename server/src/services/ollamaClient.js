const baseUrl = (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/+$/, '');
const generationModel = process.env.OLLAMA_MODEL || 'llama3.1:8b';
const embeddingModel = process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text:latest';

// The timeout covers the response body too, including cold loads and streaming.
async function post(endpoint, body, timeout) {
  let response;
  try {
    response = await fetch(baseUrl + endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, keep_alive: '10m' }),
      signal: AbortSignal.timeout(timeout)
    });
  } catch (err) {
    if (err.name === 'TimeoutError') throw new Error('Ollama timed out loading ' + body.model);
    throw new Error('Cannot reach Ollama. Check that the local server is running.', { cause: err });
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || 'Ollama returned HTTP ' + response.status);
  }
  return response;
}

async function generate({ prompt, system, model = generationModel, stream = false, format }) {
  const response = await post('/api/generate', {
    model, prompt, system, stream, format,
    options: { num_predict: 512, num_ctx: 4096, temperature: format ? 0 : 0.5 }
  }, 180000);
  if (stream) return response.body;
  const data = await response.json();
  if (data.error || !data.response?.trim() || !data.done || data.done_reason === 'length') {
    throw new Error(data.error || 'Ollama returned an incomplete answer.');
  }
  return data.response;
}

async function embed(text, model = embeddingModel) {
  const response = await post('/api/embed', { model, input: text }, 90000);
  return response.json();
}

async function listModels() {
  try {
    const response = await fetch(baseUrl + '/api/tags', { signal: AbortSignal.timeout(3000) });
    if (!response.ok) return [];
    const { models } = await response.json();
    return models.map(m => m.name).filter(name => typeof name === 'string');
  } catch {
    return [];
  }
}

function hasModel(models, name) {
  const normalized = model => model.replace(/:latest$/, '');
  return models.some(model => normalized(model) === normalized(name));
}

module.exports = { generationModel, embeddingModel, generate, embed, listModels, hasModel };
