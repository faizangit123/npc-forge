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

export const api = {
  async getHealth() {
    try {
      const res = await fetch(`${API_BASE}/health`);
      if (!res.ok) throw new Error('Network error');
      return await res.json();
    } catch (e) {
      return { status: 'error' };
    }
  },

  async getConversations() {
    try {
      const res = await fetch(`${API_BASE}/conversations`);
      if (!res.ok) return [];
      return await res.json();
    } catch (e) {
      return [];
    }
  },

  async getConversation(id) {
    try {
      const res = await fetch(`${API_BASE}/conversations/${id}`);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  async createConversation(title = 'New Conversation') {
    try {
      const res = await fetch(`${API_BASE}/conversations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title })
      });
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  async deleteConversation(id) {
    try {
      await fetch(`${API_BASE}/conversations/${id}`, { method: 'DELETE' });
    } catch (e) {}
  },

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
    const res = await fetch(`${API_BASE}/lore/documents`, {
      method: 'POST',
      body: formData
    });
    return await res.json();
  },

  async pasteLoreDocument(filename, content) {
    const res = await fetch(`${API_BASE}/lore/documents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename, content })
    });
    return await res.json();
  },

  async getLoreDocuments() {
    try {
      const res = await fetch(`${API_BASE}/lore/documents`);
      if (!res.ok) return [];
      return await res.json();
    } catch (e) {
      return [];
    }
  },

  async deleteLoreDocument(id) {
    try {
      await fetch(`${API_BASE}/lore/documents/${id}`, { method: 'DELETE' });
    } catch (e) {}
  }
};
