const mongoose = require('mongoose');

const loreChunkSchema = new mongoose.Schema({
  documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'LoreDocument', required: true, index: true },
  documentName: { type: String, required: true },
  chunkIndex: { type: Number, required: true },
  text: { type: String, required: true },
  embedding: { type: [Number], default: [] },
  embeddingDimension: Number,
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('LoreChunk', loreChunkSchema);
