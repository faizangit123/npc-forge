const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');

// In-memory conversation fallback stores when Mongo is disconnected
const inMemoryConversations = new Map();
const inMemoryMessages = new Map(); // convId -> array of messages

router.get('/', async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const conversations = await Conversation.find().sort('-updatedAt');
      res.json(conversations);
    } else {
      const convs = Array.from(inMemoryConversations.values()).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      res.json(convs);
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const conversation = await Conversation.findById(req.params.id);
      if (!conversation) return res.status(404).json({ error: 'Not found' });

      const messages = await Message.find({ conversationId: conversation._id }).sort('createdAt');
      res.json({ conversation, messages });
    } else {
      const conversation = inMemoryConversations.get(req.params.id);
      if (!conversation) return res.status(404).json({ error: 'Not found' });

      const messages = inMemoryMessages.get(req.params.id) || [];
      res.json({ conversation, messages });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const { title } = req.body;
    const convTitle = title || 'New Conversation';

    if (mongoose.connection.readyState === 1) {
      const conversation = new Conversation({ title: convTitle });
      await conversation.save();
      res.json(conversation);
    } else {
      const id = 'mem-conv-' + Date.now();
      const conversation = {
        _id: id,
        title: convTitle,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      inMemoryConversations.set(id, conversation);
      inMemoryMessages.set(id, []);
      res.json(conversation);
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const conversation = await Conversation.findById(req.params.id);
      if (!conversation) return res.status(404).json({ error: 'Not found' });

      await Message.deleteMany({ conversationId: conversation._id });
      await conversation.deleteOne();
    } else {
      inMemoryConversations.delete(req.params.id);
      inMemoryMessages.delete(req.params.id);
    }

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
