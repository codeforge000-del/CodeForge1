const express = require('express');
const router = express.Router();
const {
    getAllUsers,
    getUserById,
    updateUser,
    updateUserTimezone,
    deleteUser,
    updateUserResume,
    getSystemStats
} = require('../controllers/userController');

// Get all users
router.get('/', getAllUsers);

// Get system stats
router.get('/stats', getSystemStats);

// Get user by ID
router.get('/:id', getUserById);

// Update user
router.put('/:id', updateUser);

// Update user timezone
router.put('/:id/timezone', updateUserTimezone);

// Delete user
router.delete('/:id', deleteUser);

// Update user resume
router.post('/:id/resume', updateUserResume);

module.exports = router;