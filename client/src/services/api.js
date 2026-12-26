const getApiBase = () => {
  const envUrl = import.meta.env.VITE_API_URL;
  if (!envUrl) return '/api';
  let cleanUrl = envUrl.trim().replace(/\/+$/, '');
  if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://') && !cleanUrl.startsWith('/')) {
    cleanUrl = `/${cleanUrl}`;
  }
  return cleanUrl.endsWith('/api') ? cleanUrl : `${cleanUrl}/api`;
};

const API_BASE = getApiBase();

async function request(path, options) {
  const response = await fetch(API_BASE + path, options);
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) throw new Error(data?.error || 'Request failed (' + response.status + ')');
  return data;
}

export const api = {
  getHealth: () => request('/health', { signal: AbortSignal.timeout(8000) }).catch(() => ({ status: 'error' })),
  getConversations: () => request('/conversations'),
  getConversation: (id, signal) => request('/conversations/' + id, { signal }),
  createConversation: (title = 'New Conversation') => request('/conversations', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title })
  }),
  deleteConversation: id => request('/conversations/' + id, { method: 'DELETE' }),
  getLoreDocuments: () => request('/lore/documents?summary=1'),
  getLoreDocument: id => request('/lore/documents/' + id),
  deleteLoreDocument: id => request('/lore/documents/' + id, { method: 'DELETE' }),

  async sendChatMessage(conversationId, message, attachments = [], signal) {
    return fetch(`${API_BASE}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversationId, message, attachments }),
      signal
    });
  },

  async uploadLoreDocument(file) {
    const formData = new FormData();
    formData.append('file', file);
    return request('/lore/documents', {
      method: 'POST',
      body: formData
    });
  },

  async pasteLoreDocument(filename, content) {
    return request('/lore/documents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename, content })
    });
  }
};
