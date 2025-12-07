const express = require('express');
const router = express.Router();
const {
    getUserStats,
    updateUserStats,
    recordProblemSolved
} = require('../controllers/statsController');

// Get user stats
router.get('/:userId', getUserStats);

// Update user stats
router.put('/:userId', updateUserStats);

// Record problem solved (adds XP)
router.post('/:userId/problem-solved', recordProblemSolved);

module.exports = router;
