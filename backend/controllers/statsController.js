const { pool } = require('../config/db');

// Get user stats
const getUserStats = async (req, res) => {
    try {
        const { userId } = req.params;

        // Get or create user stats
        let result = await pool.query(
            'SELECT * FROM user_stats WHERE user_id = $1',
            [userId]
        );

        if (result.rows.length === 0) {
            // Create default stats
            result = await pool.query(
                `INSERT INTO user_stats (user_id) VALUES ($1) RETURNING *`,
                [userId]
            );
        }

        // Also get user's XP and level from users table
        const userResult = await pool.query(
            'SELECT xp, level FROM users WHERE id = $1',
            [userId]
        );

        // Count actual problems solved from submissions
        const submissionsResult = await pool.query(
            `SELECT COUNT(DISTINCT problem_id) as solved 
             FROM submissions 
             WHERE user_id = $1 AND status = 'Accepted'`,
            [userId]
        );

        const stats = result.rows[0];
        const userData = userResult.rows[0] || { xp: 0, level: 1 };

        res.json({
            xp: userData.xp,
            level: userData.level,
            problemsSolved: parseInt(submissionsResult.rows[0]?.solved || stats.problems_solved || 0),
            streakDays: stats.streak_days,
            resumeScore: stats.resume_score,
            hoursStudied: parseFloat(stats.hours_studied || 0),
            rankTitle: stats.rank_title
        });
    } catch (error) {
        console.error('Get user stats error:', error);
        res.status(500).json({ error: 'Failed to get user stats' });
    }
};

// Update user stats
const updateUserStats = async (req, res) => {
    try {
        const { userId } = req.params;
        const { xpToAdd, problemsSolved, streakDays, resumeScore, hoursStudied, rankTitle } = req.body;

        // Update XP and level in users table if xpToAdd provided
        if (xpToAdd) {
            await pool.query(
                `UPDATE users 
                 SET xp = xp + $1, 
                     level = GREATEST(1, FLOOR((xp + $1) / 1000) + 1)
                 WHERE id = $2`,
                [xpToAdd, userId]
            );
        }

        // Update or insert user_stats
        const existing = await pool.query(
            'SELECT id FROM user_stats WHERE user_id = $1',
            [userId]
        );

        if (existing.rows.length === 0) {
            await pool.query(
                `INSERT INTO user_stats (user_id, problems_solved, streak_days, resume_score, hours_studied, rank_title)
                 VALUES ($1, $2, $3, $4, $5, $6)`,
                [
                    userId,
                    problemsSolved || 0,
                    streakDays || 0,
                    resumeScore || 0,
                    hoursStudied || 0,
                    rankTitle || 'Novice'
                ]
            );
        } else {
            await pool.query(
                `UPDATE user_stats SET
                    problems_solved = COALESCE($2, problems_solved),
                    streak_days = COALESCE($3, streak_days),
                    resume_score = COALESCE($4, resume_score),
                    hours_studied = COALESCE($5, hours_studied),
                    rank_title = COALESCE($6, rank_title),
                    last_activity_date = CURRENT_DATE,
                    updated_at = CURRENT_TIMESTAMP
                 WHERE user_id = $1`,
                [userId, problemsSolved, streakDays, resumeScore, hoursStudied, rankTitle]
            );
        }

        res.json({ message: 'Stats updated successfully' });
    } catch (error) {
        console.error('Update user stats error:', error);
        res.status(500).json({ error: 'Failed to update user stats' });
    }
};

// Increment problem solved count and add XP
const recordProblemSolved = async (req, res) => {
    try {
        const { userId } = req.params;
        const { xpReward = 50 } = req.body;

        // Update users table XP
        await pool.query(
            `UPDATE users 
             SET xp = xp + $1, 
                 level = GREATEST(1, FLOOR((xp + $1) / 1000) + 1)
             WHERE id = $2`,
            [xpReward, userId]
        );

        // Update user_stats
        await pool.query(
            `INSERT INTO user_stats (user_id, problems_solved, last_activity_date)
             VALUES ($1, 1, CURRENT_DATE)
             ON CONFLICT (user_id) DO UPDATE SET
                problems_solved = user_stats.problems_solved + 1,
                last_activity_date = CURRENT_DATE,
                updated_at = CURRENT_TIMESTAMP`,
            [userId]
        );

        res.json({ message: 'Problem solved recorded', xpAdded: xpReward });
    } catch (error) {
        console.error('Record problem solved error:', error);
        res.status(500).json({ error: 'Failed to record problem solved' });
    }
};

module.exports = {
    getUserStats,
    updateUserStats,
    recordProblemSolved
};
