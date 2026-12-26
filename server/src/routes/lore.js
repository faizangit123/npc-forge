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
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const ext = file.originalname.toLowerCase();
    const isTextExt = /\.(txt|md|json|csv|log|yaml|yml|xml|ini|cfg|cs|js|py|cpp|h)$/i.test(ext);
    const isTextMime = file.mimetype.startsWith('text/') || file.mimetype === 'application/json' || file.mimetype === 'application/octet-stream';

    if (isTextExt || isTextMime) {
      cb(null, true);
    } else {
      cb(Object.assign(new Error('Upload a text file.'), { status: 400 }));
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
    } else if (typeof req.body?.filename === 'string' && req.body.filename.trim() && req.body.content != null) {
      filename = req.body.filename.trim();
      content = typeof req.body.content === 'string' ? req.body.content : JSON.stringify(req.body.content, null, 2);
      sizeBytes = Buffer.byteLength(content, 'utf8');
      mimeType = filename.endsWith('.json') ? 'application/json' : 'text/plain';
    } else {
      return res.status(400).json({ error: 'No file or content provided' });
    }

    if (!content.trim()) return res.status(400).json({ error: 'Lore cannot be empty.' });
    const isDbConnected = mongoose.connection.readyState === 1;
    const docId = new mongoose.Types.ObjectId().toString();

    const doc = {
      _id: docId,
      filename,
      originalText: content,
      sizeBytes,
      mimeType,
      chunkCount: 0,
      uploadedAt: new Date()
    };

    // No document becomes visible until all its passages are ready.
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

      savedChunks.push({ ...chunkData, _id: new mongoose.Types.ObjectId() });
    }

    doc.chunkCount = savedChunks.length;
    if (isDbConnected) {
      try {
        await LoreChunk.insertMany(savedChunks);
        await LoreDocument.create(doc);
      } catch (error) {
        await LoreChunk.deleteMany({ documentId: docId });
        throw error;
      }
    } else {
      inMemoryDocs.set(docId, doc);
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
      const docs = await LoreDocument.find({}, req.query.summary === '1' ? '-originalText' : undefined).sort('-uploadedAt');
      res.json(docs);
    } else {
      const docs = Array.from(inMemoryDocs.values()).reverse();
      res.json(req.query.summary === '1' ? docs.map(({ originalText, ...summary }) => summary) : docs);
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.param('id', (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) return res.status(404).json({ error: 'Document not found' });
  req.params.id = id.toLowerCase();
  next();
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
      if (!inMemoryDocs.delete(req.params.id)) return res.status(404).json({ error: 'Document not found' });
    }

    vectorStore.removeByDocumentId(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
