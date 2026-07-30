const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const ollamaClient = require('../services/ollamaClient');
const embeddingService = require('../services/embeddingService');
const vectorStore = require('../services/vectorStore');

router.get('/', async (req, res) => {
  try {
    const isOllamaAvailable = await ollamaClient.isAvailable();
    const ollamaModels = isOllamaAvailable ? await ollamaClient.listModels() : [];
    
    res.json({
      status: 'ok',
      mongodb: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      ollama: {
        available: isOllamaAvailable,
        models: ollamaModels
      },
      embeddingService: embeddingService.getStatus(),
      vectorStore: vectorStore.getStats()
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
