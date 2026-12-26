const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const ollamaClient = require('../services/ollamaClient');
const embeddingService = require('../services/embeddingService');
const vectorStore = require('../services/vectorStore');

router.get('/', async (req, res) => {
  const models = await ollamaClient.listModels();
  const available = ollamaClient.hasModel(models, ollamaClient.generationModel);

  res.json({
    status: 'ok',
    mongodb: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    ollama: {
      available,
      models,
      generationModel: ollamaClient.generationModel,
      embeddingAvailable: ollamaClient.hasModel(models, ollamaClient.embeddingModel)
    },
    embeddingService: embeddingService.getStatus(),
    vectorStore: vectorStore.getStats()
  });
});

module.exports = router;
