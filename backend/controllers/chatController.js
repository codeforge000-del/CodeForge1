const { pool } = require('../config/db');

const saveMessage = async (req, res) => {
    const { chat_id, user_id, text, type, media_url, file_name, file_size, mime_type } = req.body;
    try {
        const newMessage = await pool.query(
            `INSERT INTO chat_messages (chat_id, user_id, text, type, media_url, file_name, file_size, mime_type) 
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
            [chat_id, user_id, text, type || 'text', media_url || null, file_name || null, file_size || null, mime_type || null]
        );
        res.status(201).json(newMessage.rows[0]);
    } catch (err) {
        console.error('Save message error:', err);
        res.status(500).json({ message: 'Server error' });
    }
};

const getChatHistory = async (req, res) => {
    const { chatId } = req.params;
    try {
        const result = await pool.query(
            `SELECT cm.*, u.username as sender_name
             FROM chat_messages cm
             JOIN users u ON cm.user_id = u.id
             WHERE cm.chat_id = $1
             ORDER BY cm.timestamp ASC`,
            [chatId]
        );
        res.json(result.rows);
    } catch (err) {
        console.error('Get chat history error:', err);
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = { saveMessage, getChatHistory };