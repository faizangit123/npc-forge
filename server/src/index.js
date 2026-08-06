require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const embeddingService = require('./services/embeddingService');
const vectorStore = require('./services/vectorStore');

const healthRoutes = require('./routes/health');
const loreRoutes = require('./routes/lore');
const conversationRoutes = require('./routes/conversations');
const chatRoutes = require('./routes/chat');

const app = express();
const PORT = process.env.PORT || 3000;

const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:5174',
  'https://npc-forge-client.vercel.app',
  ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL] : [])
];

app.use(cors({
  origin: function(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));

app.use('/api/health', healthRoutes);
app.use('/api/lore', loreRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/chat', chatRoutes);

app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ error: err.message || 'Internal Server Error' });
});

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 NPC Forge Server listening at http://localhost:${PORT}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.warn(`⚠️ Port ${PORT} is in use. Attempting graceful retry...`);
    setTimeout(() => {
      server.close();
      server.listen(PORT, '0.0.0.0');
    }, 1000);
  } else {
    console.error('Server socket error:', err);
  }
});

// Async background initialization (MongoDB & Vectors)
(async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/npc-forge', {
      serverSelectionTimeoutMS: 2000
    });
    await vectorStore.loadAll();
  } catch (error) {
    console.warn('⚠️ MongoDB connection warning:', error.message);
    console.warn('ℹ️ Running in memory-only mode. Ensure MongoDB is started for persistence.');
  }

  try {
    await embeddingService.initialize();
  } catch (e) {
    console.warn('⚠️ Embedding init warning:', e.message);
  }
})();
