const { pool } = require('../config/db');

// Log an AI interaction
const logAiInteraction = async (req, res) => {
    try {
        const { user_id, tool, input_type, input_content, output_content } = req.body;

        const result = await pool.query(
            `INSERT INTO ai_logs (user_id, tool, input_type, input_content, output_content)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING *`,
            [user_id || null, tool, input_type, input_content, output_content]
        );

        res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error('Log AI interaction error:', error);
        res.status(500).json({ error: 'Failed to log AI interaction' });
    }
};

// Get AI logs (with optional filters)
const getAiLogs = async (req, res) => {
    try {
        const { user_id, tool, limit = 100 } = req.query;

        let query = 'SELECT * FROM ai_logs WHERE 1=1';
        const params = [];
        let paramCount = 0;

        if (user_id) {
            paramCount++;
            query += ` AND user_id = $${paramCount}`;
            params.push(user_id);
        }

        if (tool) {
            paramCount++;
            query += ` AND tool = $${paramCount}`;
            params.push(tool);
        }

        paramCount++;
        query += ` ORDER BY timestamp DESC LIMIT $${paramCount}`;
        params.push(parseInt(limit));

        const result = await pool.query(query, params);

        // Map to frontend expected format
        const logs = result.rows.map(row => ({
            id: row.id,
            timestamp: new Date(row.timestamp).getTime(),
            userId: row.user_id,
            tool: row.tool,
            inputType: row.input_type,
            inputContent: row.input_content,
            outputContent: row.output_content
        }));

        res.json(logs);
    } catch (error) {
        console.error('Get AI logs error:', error);
        res.status(500).json({ error: 'Failed to get AI logs' });
    }
};

// Get AI usage statistics
const getAiStats = async (req, res) => {
    try {
        const { user_id } = req.query;

        let query = `
            SELECT 
                tool,
                COUNT(*) as usage_count,
                COUNT(DISTINCT user_id) as unique_users
            FROM ai_logs
        `;
        const params = [];

        if (user_id) {
            query += ' WHERE user_id = $1';
            params.push(user_id);
        }

        query += ' GROUP BY tool ORDER BY usage_count DESC';

        const result = await pool.query(query, params);

        // Also get total count
        let totalQuery = 'SELECT COUNT(*) as total FROM ai_logs';
        if (user_id) {
            totalQuery += ' WHERE user_id = $1';
        }
        const totalResult = await pool.query(totalQuery, params);

        res.json({
            byTool: result.rows,
            total: parseInt(totalResult.rows[0].total)
        });
    } catch (error) {
        console.error('Get AI stats error:', error);
        res.status(500).json({ error: 'Failed to get AI stats' });
    }
};

// Clear AI logs (admin only)
const clearAiLogs = async (req, res) => {
    try {
        const { user_id } = req.body;

        if (user_id) {
            await pool.query('DELETE FROM ai_logs WHERE user_id = $1', [user_id]);
        } else {
            await pool.query('DELETE FROM ai_logs');
        }

        res.json({ message: 'AI logs cleared successfully' });
    } catch (error) {
        console.error('Clear AI logs error:', error);
        res.status(500).json({ error: 'Failed to clear AI logs' });
    }
};

module.exports = {
    logAiInteraction,
    getAiLogs,
    getAiStats,
    clearAiLogs
};
