require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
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
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174',
  'http://127.0.0.1:4173',
  'http://localhost:4173',
  ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL] : [])
];

app.use(cors({
  origin: function(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(Object.assign(new Error('Origin not allowed'), { status: 403 }));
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
  if (res.headersSent) return next(err);
  const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : err.status || (err.name === 'MulterError' ? 400 : 500);
  if (status >= 500) console.error('Server error:', err);
  res.status(status).json({ error: status === 413 ? 'Upload exceeds the 10 MB request limit.' : err.message });
});

// Start accepting imports only after the initial index load. Otherwise a late
// loadAll() can clear documents imported while the database was connecting.
async function start() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/npc-forge', {
      serverSelectionTimeoutMS: 5000
    });
  } catch (error) {
    console.warn('MongoDB unavailable. Running in memory-only mode:', error.message);
  }

  if (mongoose.connection.readyState === 1) await vectorStore.loadAll();
  const host = process.env.HOST || (process.env.RENDER ? '0.0.0.0' : '127.0.0.1');
  const server = app.listen(PORT, host, () => {
    console.log('NPC Forge listening on http://' + host + ':' + server.address().port);
  });
  return server;
}

if (require.main === module) start();
module.exports = { app, start };
