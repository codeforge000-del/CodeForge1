const express = require('express');
const { saveMessage, getChatHistory } = require('../controllers/chatController');
const router = express.Router();

router.post('/', saveMessage);
router.get('/:chatId', getChatHistory);

module.exports = router;