const mongoose = require('mongoose');

const loreDocumentSchema = new mongoose.Schema({
  filename: { type: String, required: true },
  originalText: { type: String, required: true },
  mimeType: { type: String, default: 'text/plain' },
  chunkCount: { type: Number, default: 0 },
  uploadedAt: { type: Date, default: Date.now },
  sizeBytes: Number
});

module.exports = mongoose.model('LoreDocument', loreDocumentSchema);
