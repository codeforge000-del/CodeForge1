const express = require('express');
const { getTest, getHealth, postEcho } = require('../controllers/testController');
const router = express.Router();

// Basic test endpoint
router.get('/', getTest);

// Health check endpoint
router.get('/health', getHealth);

// Echo endpoint for testing
router.post('/echo', postEcho);

module.exports = router;
