// backend/routes/interviewRoute.js
const express = require('express');
const router = express.Router();

// TEMP safe test (no DB yet)
router.post('/', (req, res) => {
  console.log('➜ POST /api/interviews hit with body:', req.body);

  res.status(201).json({
    id: 'test-session-id',
    title: req.body.title || 'Test Interview',
    created_at: new Date().toISOString()
  });
});

router.post('/:id/messages', (req, res) => {
  console.log(`➜ POST /api/interviews/${req.params.id}/messages hit with body:`, req.body);

  res.status(201).json({
    message: 'Message stored (mock)',
    data: req.body
  });
});

module.exports = router;
