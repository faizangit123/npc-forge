const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const ollamaClient = require('../services/ollamaClient');
const embeddingService = require('../services/embeddingService');
const vectorStore = require('../services/vectorStore');

router.get('/', async (req, res) => {
  let isOllamaAvailable = false;
  let ollamaModels = [];
  let embedStatus = { level: 'tfidf', dimensions: 0, label: { indicator: 'tfidf', text: 'TF-IDF' } };
  let vStats = { totalChunks: 0, totalDocuments: 0, loaded: false };

  try {
    isOllamaAvailable = await ollamaClient.isAvailable();
    ollamaModels = isOllamaAvailable ? await ollamaClient.listModels() : [];
  } catch (e) {
    console.warn('Health check Ollama warning:', e.message);
  }

  try {
    embedStatus = embeddingService.getStatus();
  } catch (e) {
    console.warn('Health check Embedding warning:', e.message);
  }

  try {
    vStats = vectorStore.getStats();
  } catch (e) {
    console.warn('Health check VectorStore warning:', e.message);
  }

  res.json({
    status: 'ok',
    mongodb: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    ollama: {
      available: isOllamaAvailable,
      models: ollamaModels
    },
    embeddingService: embedStatus,
    vectorStore: vStats
  });
});

module.exports = router;
