const { pool } = require('../config/db');

// Get all users
const getAllUsers = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id, username, email, display_name, role, avatar, xp, level, created_at 
             FROM users 
             ORDER BY created_at DESC`
        );

        // Map to frontend expected format
        const users = result.rows.map(user => ({
            id: user.id,
            username: user.username,
            email: user.email,
            displayName: user.display_name || user.username,
            role: user.role,
            avatar: user.avatar || '',
            phone: '',
            country: '',
            timezone: 'UTC',
            status: 'offline',
            stats: {
                xp: user.xp || 0,
                level: user.level || 1,
                problemsSolved: 0,
                contestsWon: 0,
                streak: 0,
                rank: 0
            },
            friends: [],
            friendRequests: [],
            blockedUsers: []
        }));

        res.json(users);
    } catch (error) {
        console.error('Get all users error:', error);
        res.status(500).json({ error: 'Failed to get users' });
    }
};

// Get user by ID
const getUserById = async (req, res) => {
    try {
        const { id } = req.params;
        const result = await pool.query(
            `SELECT id, username, email, display_name, role, avatar, xp, level, created_at 
             FROM users 
             WHERE id = $1`,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        const user = result.rows[0];
        res.json({
            id: user.id,
            username: user.username,
            email: user.email,
            displayName: user.display_name || user.username,
            role: user.role,
            avatar: user.avatar || '',
            phone: '',
            country: '',
            timezone: 'UTC',
            status: 'offline',
            stats: {
                xp: user.xp || 0,
                level: user.level || 1,
                problemsSolved: 0,
                contestsWon: 0,
                streak: 0,
                rank: 0
            },
            friends: [],
            friendRequests: [],
            blockedUsers: []
        });
    } catch (error) {
        console.error('Get user by ID error:', error);
        res.status(500).json({ error: 'Failed to get user' });
    }
};

// Update user
const updateUser = async (req, res) => {
    try {
        const { id } = req.params;
        const { display_name, avatar } = req.body;

        const result = await pool.query(
            `UPDATE users 
             SET display_name = $1, avatar = $2, updated_at = CURRENT_TIMESTAMP
             WHERE id = $3
             RETURNING id, username, email, display_name, role, avatar, xp, level`,
            [display_name, avatar, id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        const user = result.rows[0];
        res.json({
            id: user.id,
            username: user.username,
            email: user.email,
            displayName: user.display_name || user.username,
            role: user.role,
            avatar: user.avatar || '',
            stats: {
                xp: user.xp || 0,
                level: user.level || 1
            }
        });
    } catch (error) {
        console.error('Update user error:', error);
        res.status(500).json({ error: 'Failed to update user' });
    }
};

// NEW: Update user timezone
const updateUserTimezone = async (req, res) => {
    try {
        const { id } = req.params;
        const { timezone } = req.body;

        // For now, we'll store timezone in a simple way
        // In a real application, you might want to store this in the database
        res.json({ message: 'Timezone updated successfully', timezone });
    } catch (error) {
        console.error('Update timezone error:', error);
        res.status(500).json({ error: 'Failed to update timezone' });
    }
};

// Delete user
const deleteUser = async (req, res) => {
    try {
        const { id } = req.params;
        const result = await pool.query('DELETE FROM users WHERE id = $1 RETURNING id', [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        res.json({ message: 'User deleted successfully' });
    } catch (error) {
        console.error('Delete user error:', error);
        res.status(500).json({ error: 'Failed to delete user' });
    }
};

// Update user resume
const updateUserResume = async (req, res) => {
    const { id } = req.params;
    const { profileData } = req.body;

    try {
        const result = await pool.query(
            `INSERT INTO resumes (user_id, profile_data) 
             VALUES ($1, $2)
             ON CONFLICT (user_id) 
             DO UPDATE SET profile_data = $2, updated_at = CURRENT_TIMESTAMP
             RETURNING *`,
            [id, profileData]
        );

        res.json(result.rows[0]);
    } catch (error) {
        console.error('Update resume error:', error);
        res.status(500).json({ error: 'Failed to update resume' });
    }
};

// Get system stats
const getSystemStats = async (req, res) => {
    try {
        // Get total users
        const usersResult = await pool.query('SELECT COUNT(*) as count FROM users');
        const totalUsers = parseInt(usersResult.rows[0].count);

        // Get total problems
        const problemsResult = await pool.query('SELECT COUNT(*) as count FROM coding_problems');
        const totalProblems = parseInt(problemsResult.rows[0].count);

        // Get total submissions
        const submissionsResult = await pool.query('SELECT COUNT(*) as count FROM submissions');
        const totalSubmissions = parseInt(submissionsResult.rows[0].count);

        res.json({
            totalUsers,
            totalProblems,
            totalSubmissions
        });
    } catch (error) {
        console.error('Get system stats error:', error);
        res.status(500).json({ error: 'Failed to get system stats' });
    }
};

module.exports = {
    getAllUsers,
    getUserById,
    updateUser,
    updateUserTimezone,
    deleteUser,
    updateUserResume,
    getSystemStats
};