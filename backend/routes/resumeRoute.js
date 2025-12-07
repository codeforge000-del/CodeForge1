const express = require('express');
const router = express.Router();
const { saveResume, getResume, downloadResume } = require('../controllers/resumeController');

// Save/Update resume
router.post('/', saveResume);

// Get resume by user ID
router.get('/:userId', getResume);

// Download resume as HTML
router.get('/:userId/download', downloadResume);

module.exports = router;
