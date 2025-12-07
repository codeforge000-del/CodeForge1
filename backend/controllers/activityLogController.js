const { pool } = require('../config/db');

// Add activity log
const addActivityLog = async (req, res) => {
    try {
        const { action, detail, level = 'info' } = req.body;

        const result = await pool.query(
            `INSERT INTO activity_logs (action, detail, level)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [action, detail, level]
        );

        res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error('Add activity log error:', error);
        res.status(500).json({ error: 'Failed to add activity log' });
    }
};

// Get activity logs
const getActivityLogs = async (req, res) => {
    try {
        const { level, limit = 50 } = req.query;

        let query = 'SELECT * FROM activity_logs';
        const params = [];

        if (level) {
            query += ' WHERE level = $1';
            params.push(level);
        }

        query += ' ORDER BY timestamp DESC';

        if (params.length > 0) {
            query += ` LIMIT $2`;
            params.push(parseInt(limit));
        } else {
            query += ` LIMIT $1`;
            params.push(parseInt(limit));
        }

        const result = await pool.query(query, params);

        // Map to frontend expected format
        const logs = result.rows.map(row => ({
            id: row.id,
            action: row.action,
            detail: row.detail,
            level: row.level,
            timestamp: new Date(row.timestamp).getTime()
        }));

        res.json(logs);
    } catch (error) {
        console.error('Get activity logs error:', error);
        res.status(500).json({ error: 'Failed to get activity logs' });
    }
};

// Clear activity logs
const clearActivityLogs = async (req, res) => {
    try {
        await pool.query('DELETE FROM activity_logs');
        res.json({ message: 'Activity logs cleared successfully' });
    } catch (error) {
        console.error('Clear activity logs error:', error);
        res.status(500).json({ error: 'Failed to clear activity logs' });
    }
};

module.exports = {
    addActivityLog,
    getActivityLogs,
    clearActivityLogs
};
