const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { ChatMessage, ChatConversation } = require('../models/Chat');
const User = require('../models/User');
const { protect } = require('../middleware/authMiddleware');
const { sendNotificationEmail } = require('../utils/email');

const router = express.Router();

const withTimeout = (promise, ms) => {
  let timeoutId;
  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error('DB operation timed out')), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timeoutId));
};

const MAX_CHAT_IMAGE_BYTES = 1024 * 1024;

const validateChatContent = (messageValue, imageValue) => {
  const message = typeof messageValue === 'string' ? messageValue.trim() : '';
  if (message.length > 2000) {
    return { error: 'Messages cannot exceed 2000 characters.' };
  }

  if (imageValue == null || imageValue === '') {
    return message
      ? { message, imageData: undefined }
      : { error: 'Enter a message or attach an image.' };
  }

  if (typeof imageValue !== 'string') {
    return { error: 'The image attachment is invalid.' };
  }

  const match = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(imageValue);
  if (!match) {
    return { error: 'Upload a JPEG, PNG, or WebP image.' };
  }

  const base64Image = match[1];
  if (base64Image.length > Math.ceil(MAX_CHAT_IMAGE_BYTES * 4 / 3) + 4) {
    return { error: 'Images must be 1 MB or smaller.' };
  }

  const imageBytes = Buffer.from(base64Image, 'base64');
  if (
    imageBytes.length === 0
    || imageBytes.length > MAX_CHAT_IMAGE_BYTES
    || imageBytes.toString('base64') !== base64Image
  ) {
    return { error: 'The image is invalid or larger than 1 MB.' };
  }

  return { message: message || 'Image attachment', imageData: imageValue };
};

const canAccessConversation = (user, conversation) => (
  user.role === 'admin' || String(conversation.userId) === String(user._id)
);

const lockedSupportOnly = async (req, res, next) => {
  const authorization = req.headers.authorization || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) {
    return res.status(401).json({ success: false, message: 'Support chat authorization required.' });
  }

  try {
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || 'dev-access-secret-change-me'
    );
    if (decoded.type !== 'locked-support' || !decoded.userId) {
      return res.status(401).json({ success: false, message: 'Invalid support chat authorization.' });
    }

    const user = await User.findById(decoded.userId);
    if (!user || !user.isLocked) {
      return res.status(403).json({ success: false, message: 'Support chat access is no longer available.' });
    }

    req.user = user;
    req.userId = user._id.toString();
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Support chat session expired. Sign in again to continue.' });
    }
    console.error('Locked support authorization error:', error);
    return res.status(500).json({ success: false, message: 'Unable to authorize support chat.' });
  }
};

router.get('/locked-support/conversation', lockedSupportOnly, async (req, res) => {
  try {
    let conversation = await ChatConversation.findOne({ userId: req.userId });
    if (!conversation) {
      conversation = await ChatConversation.create({
        userId: req.userId,
        userName: `${req.user.firstName} ${req.user.lastName}`.trim(),
        userEmail: req.user.email,
        status: 'active',
      });
    }
    return res.json({ success: true, conversation });
  } catch (error) {
    console.error('Locked support conversation error:', error);
    return res.status(500).json({ success: false, message: 'Unable to start customer-service chat.' });
  }
});

router.get('/locked-support/messages/:conversationId', lockedSupportOnly, async (req, res) => {
  const { conversationId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(conversationId)) {
    return res.status(400).json({ success: false, message: 'Invalid conversation ID.' });
  }

  try {
    const conversation = await ChatConversation.findOne({ _id: conversationId, userId: req.userId });
    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Support conversation not found.' });
    }
    const messages = await ChatMessage.find({ conversationId }).sort({ createdAt: 1 });
    return res.json({ success: true, messages });
  } catch (error) {
    console.error('Locked support messages error:', error);
    return res.status(500).json({ success: false, message: 'Unable to load support messages.' });
  }
});

router.post('/locked-support/messages', lockedSupportOnly, async (req, res) => {
  const conversationId = String(req.body?.conversationId || '');
  const content = validateChatContent(req.body?.message, req.body?.imageData);
  if (!mongoose.Types.ObjectId.isValid(conversationId)) {
    return res.status(400).json({ success: false, message: 'Invalid conversation ID.' });
  }
  if (content.error) {
    return res.status(400).json({ success: false, message: content.error });
  }

  try {
    const conversation = await ChatConversation.findOne({ _id: conversationId, userId: req.userId });
    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Support conversation not found.' });
    }

    const newMessage = await ChatMessage.create({
      conversationId,
      senderId: req.userId,
      senderName: `${req.user.firstName} ${req.user.lastName}`.trim(),
      senderRole: 'user',
      message: content.message,
      imageData: content.imageData,
      read: false,
    });
    conversation.lastMessage = content.message;
    conversation.lastMessageTime = new Date();
    conversation.unreadCount = 0;
    await conversation.save();

    return res.status(201).json({ success: true, message: newMessage });
  } catch (error) {
    console.error('Locked support send message error:', error);
    return res.status(500).json({ success: false, message: 'Unable to send support message.' });
  }
});

router.put('/locked-support/messages/:conversationId/read', lockedSupportOnly, async (req, res) => {
  const { conversationId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(conversationId)) {
    return res.status(400).json({ success: false, message: 'Invalid conversation ID.' });
  }

  try {
    const conversation = await ChatConversation.findOne({ _id: conversationId, userId: req.userId });
    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Support conversation not found.' });
    }
    await ChatMessage.updateMany(
      { conversationId, senderRole: 'admin', read: false },
      { read: true }
    );
    return res.json({ success: true, message: 'Messages marked as read.' });
  } catch (error) {
    console.error('Locked support mark read error:', error);
    return res.status(500).json({ success: false, message: 'Unable to mark support messages as read.' });
  }
});

// Get or create conversation for current user
router.get('/conversation', protect, async (req, res) => {
  console.log('[CHAT] GET /conversation', { ip: req.ip, time: new Date().toISOString(), user: req.userId });
  const timeoutMs = 8000;
  try {
    const userId = req.userId;
    const user = await withTimeout(User.findById(userId), timeoutMs);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    let conversation = await withTimeout(ChatConversation.findOne({ userId }), timeoutMs);
    if (!conversation) {
      conversation = new ChatConversation({
        userId,
        userName: `${user.firstName} ${user.lastName}`.trim(),
        userEmail: user.email,
        status: 'active',
      });
      await withTimeout(conversation.save(), timeoutMs);
    }
    res.json({ success: true, conversation });
  } catch (err) {
    console.error('Error getting conversation:', err);
    res.status(500).json({ success: false, message: 'Failed to get conversation', error: err.message });
  }
});

// Get messages for a conversation
router.get('/messages/:conversationId', protect, async (req, res) => {
  console.log('[CHAT] GET /messages/:conversationId', { ip: req.ip, time: new Date().toISOString(), user: req.userId, params: req.params });
  const timeoutMs = 8000;
  try {
    const { conversationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({ success: false, message: 'Invalid conversation ID.' });
    }
    const conversation = await withTimeout(ChatConversation.findById(conversationId), timeoutMs);
    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Conversation not found.' });
    }
    if (!canAccessConversation(req.user, conversation)) {
      return res.status(403).json({ success: false, message: 'You cannot access this conversation.' });
    }
    const messages = await withTimeout(
      ChatMessage.find({ conversationId }).sort({ createdAt: 1 }),
      timeoutMs
    );
    res.json({ success: true, messages });
  } catch (err) {
    console.error('Error fetching messages:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch messages', error: err.message });
  }
});

// Send a message
router.post('/messages', protect, async (req, res) => {
  console.log('[CHAT] POST /messages', {
    ip: req.ip,
    time: new Date().toISOString(),
    user: req.userId,
    hasImage: Boolean(req.body?.imageData),
    messageLength: typeof req.body?.message === 'string' ? req.body.message.length : 0,
  });
  const timeoutMs = 8000;
  try {
    const conversationId = String(req.body?.conversationId || '');
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({ success: false, message: 'Invalid conversation ID.' });
    }
    const content = validateChatContent(req.body?.message, req.body?.imageData);
    if (content.error) {
      return res.status(400).json({ success: false, message: content.error });
    }

    const userId = req.userId;
    const user = await withTimeout(User.findById(userId), timeoutMs);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    const conversation = await withTimeout(ChatConversation.findById(conversationId), timeoutMs);
    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Conversation not found.' });
    }

    if (!canAccessConversation(user, conversation)) {
      return res.status(403).json({ success: false, message: 'You cannot access this conversation.' });
    }

    // Determine if sender is admin
    const senderRole = user.role === 'admin' ? 'admin' : 'user';

    const newMessage = new ChatMessage({
      conversationId,
      senderId: userId,
      senderName: `${user.firstName} ${user.lastName}`.trim(),
      senderRole,
      message: content.message,
      imageData: content.imageData,
      read: false,
    });
    await withTimeout(newMessage.save(), timeoutMs);
    // Update conversation last message time and content
    await withTimeout(
      ChatConversation.findByIdAndUpdate(
        conversationId,
        { 
          lastMessage: content.message,
          lastMessageTime: new Date(),
          unreadCount: senderRole === 'admin' ? 1 : 0
        },
        { new: true }
      ),
      timeoutMs
    );

    if (senderRole === 'admin') {
      try {
        const conversation = await withTimeout(ChatConversation.findById(conversationId), timeoutMs);
        const recipientEmail = conversation?.userEmail || user.email;
        if (recipientEmail) {
          await sendNotificationEmail(
            recipientEmail,
            'New support chat message from Aurora Bank',
              `You have a new support chat message:\n\n${content.message}`
          );
        }
      } catch (emailError) {
        console.error('⚠️ Failed to send support chat email:', emailError.message);
      }
    }

    res.status(201).json({ success: true, message: newMessage });
  } catch (err) {
    console.error('Error sending message:', err);
    res.status(500).json({ success: false, message: 'Failed to send message', error: err.message });
  }
});

// Mark messages as read
router.put('/messages/:conversationId/read', protect, async (req, res) => {
  console.log('[CHAT] PUT /messages/:conversationId/read', { ip: req.ip, time: new Date().toISOString(), user: req.userId, params: req.params });
  try {
    const { conversationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({ success: false, message: 'Invalid conversation ID.' });
    }
    const conversation = await ChatConversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Conversation not found.' });
    }
    if (!canAccessConversation(req.user, conversation)) {
      return res.status(403).json({ success: false, message: 'You cannot access this conversation.' });
    }

    const senderRole = req.user.role === 'admin' ? 'admin' : 'user';
    await ChatMessage.updateMany(
      { conversationId, senderRole: { $ne: senderRole }, read: false },
      { read: true }
    );

    res.json({ success: true, message: 'Messages marked as read' });
  } catch (err) {
    console.error('Error marking messages as read:', err);
    res.status(500).json({ success: false, message: 'Failed to mark as read' });
  }
});

module.exports = router;
