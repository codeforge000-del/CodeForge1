const express = require('express');
const router = express.Router();
const {
    logAiInteraction,
    getAiLogs,
    getAiStats,
    clearAiLogs
} = require('../controllers/aiLogController');

// Log an AI interaction
router.post('/', logAiInteraction);

// Get AI logs (with optional ?user_id=&tool=&limit= filters)
router.get('/', getAiLogs);

// Get AI usage statistics
router.get('/stats', getAiStats);

// Clear AI logs
router.delete('/', clearAiLogs);

module.exports = router;
