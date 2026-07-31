const express = require('express');
const router = express.Router();
const multer = require('multer');
const mongoose = require('mongoose');
const LoreDocument = require('../models/LoreDocument');
const LoreChunk = require('../models/LoreChunk');
const chunkText = require('../utils/chunker');
const embeddingService = require('../services/embeddingService');
const vectorStore = require('../services/vectorStore');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/plain' || file.mimetype === 'text/markdown' || file.originalname.endsWith('.md') || file.originalname.endsWith('.txt')) {
      cb(null, true);
    } else {
      cb(new Error('Only text and markdown files are allowed'));
    }
  }
});

// In-memory document fallback store when Mongo is disconnected
const inMemoryDocs = new Map();

router.post('/documents', upload.single('file'), async (req, res) => {
  try {
    let filename, content, sizeBytes, mimeType;

    if (req.file) {
      filename = req.file.originalname;
      content = req.file.buffer.toString('utf8');
      sizeBytes = req.file.size;
      mimeType = req.file.mimetype;
    } else if (req.body && req.body.filename && req.body.content) {
      filename = req.body.filename;
      content = req.body.content;
      sizeBytes = Buffer.byteLength(content, 'utf8');
      mimeType = 'text/plain';
    } else {
      return res.status(400).json({ error: 'No file or content provided' });
    }

    const isDbConnected = mongoose.connection.readyState === 1;
    let docId = new mongoose.Types.ObjectId().toString();

    let doc = {
      _id: docId,
      filename,
      originalText: content,
      sizeBytes,
      mimeType,
      chunkCount: 0,
      uploadedAt: new Date()
    };

    if (isDbConnected) {
      const mongoDoc = new LoreDocument({ filename, originalText: content, sizeBytes, mimeType });
      await mongoDoc.save();
      docId = mongoDoc._id.toString();
      doc._id = docId;
    } else {
      inMemoryDocs.set(docId, doc);
    }

    const chunks = chunkText(content);
    const savedChunks = [];

    for (let i = 0; i < chunks.length; i++) {
      const chunkTextStr = chunks[i].text;
      const embedding = await embeddingService.embed(chunkTextStr);
      const isArrayEmbed = Array.isArray(embedding);

      const chunkData = {
        documentId: docId,
        documentName: filename,
        chunkIndex: i,
        text: chunkTextStr,
        embedding: isArrayEmbed ? embedding : [],
        embeddingDimension: isArrayEmbed ? embedding.length : 0
      };

      if (isDbConnected) {
        const chunk = new LoreChunk(chunkData);
        await chunk.save();
        chunkData._id = chunk._id.toString();
      } else {
        chunkData._id = `${docId}-chunk-${i}`;
      }

      savedChunks.push(chunkData);
    }

    doc.chunkCount = savedChunks.length;
    if (isDbConnected) {
      await LoreDocument.findByIdAndUpdate(docId, { chunkCount: savedChunks.length });
    }

    vectorStore.addChunks(savedChunks);

    res.json({ document: doc, chunkCount: savedChunks.length });
  } catch (err) {
    console.error('Error uploading lore document:', err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/documents', async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const docs = await LoreDocument.find({}, '-originalText').sort('-uploadedAt');
      res.json(docs);
    } else {
      const docs = Array.from(inMemoryDocs.values()).map(d => {
        const copy = { ...d };
        delete copy.originalText;
        return copy;
      });
      res.json(docs);
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/documents/:id', async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const doc = await LoreDocument.findById(req.params.id);
      if (!doc) return res.status(404).json({ error: 'Not found' });
      res.json(doc);
    } else {
      const doc = inMemoryDocs.get(req.params.id);
      if (!doc) return res.status(404).json({ error: 'Not found' });
      res.json(doc);
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/documents/:id', async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const doc = await LoreDocument.findById(req.params.id);
      if (!doc) return res.status(404).json({ error: 'Not found' });
      await LoreChunk.deleteMany({ documentId: doc._id });
      await doc.deleteOne();
    } else {
      inMemoryDocs.delete(req.params.id);
    }

    vectorStore.removeByDocumentId(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
