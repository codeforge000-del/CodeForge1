const { pool } = require('../config/db');

// Get chats for the current user
const getChats = async (req, res) => {
  try {
    const userId = req.query.userId || req.user?.id;
    
    if (!userId) {
      return res.status(400).json({ message: 'User ID is required' });
    }
    
    // Get all chat sessions where the user is a participant
    const chatsResult = await pool.query(
      `SELECT DISTINCT cs.id, cs.name, cs.type, cs.privacy, cs.creator_id, cs.created_at
       FROM chat_sessions cs
       JOIN chat_participants cp ON cs.id = cp.chat_id
       WHERE cp.user_id = $1
       ORDER BY cs.created_at DESC`,
      [userId]
    );
    
    // Get participants for each chat (as user IDs)
    const chatsWithParticipants = await Promise.all(
      chatsResult.rows.map(async (chat) => {
        const participantsResult = await pool.query(
          `SELECT cp.user_id
           FROM chat_participants cp
           WHERE cp.chat_id = $1`,
          [chat.id]
        );
        
        // Get all messages for each chat
        let messagesResult;
        try {
          messagesResult = await pool.query(
            `SELECT cm.id, cm.chat_id, cm.user_id as senderId, cm.text, cm.type, cm.media_url as media, cm.file_name as fileName, cm.file_size as fileSize, cm.mime_type as mimeType, cm.timestamp
             FROM chat_messages cm
             WHERE cm.chat_id = $1
             ORDER BY cm.timestamp ASC`,
            [chat.id]
          );
        } catch (msgErr) {
          console.error('Error getting messages for chat', chat.id, ':', msgErr);
          messagesResult = { rows: [] };
        }
        
        // Transform messages to match frontend interface
        const messages = messagesResult.rows.map(row => ({
          ...row,
          timestamp: new Date(row.timestamp).getTime()
        }));
        
        return {
          ...chat,
          participants: participantsResult.rows.map(p => p.user_id),
          messages: messages,
          unreadCount: 0
        };
      })
    );
    
    res.json(chatsWithParticipants);
  } catch (err) {
    console.error('Get chats error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Create a direct chat
const createDirectChat = async (req, res) => {
  try {
    const { currentUserId, peerId } = req.body;
    
    if (!currentUserId) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    
    if (!peerId) {
      return res.status(400).json({ message: 'Peer ID is required' });
    }
    
    // Check if a direct chat already exists between these users
    const existingChatResult = await pool.query(
      `SELECT cs.id
       FROM chat_sessions cs
       JOIN chat_participants cp1 ON cs.id = cp1.chat_id
       JOIN chat_participants cp2 ON cs.id = cp2.chat_id
       WHERE cs.type = 'direct'
       AND ((cp1.user_id = $1 AND cp2.user_id = $2) OR (cp1.user_id = $2 AND cp2.user_id = $1))`,
      [currentUserId, peerId]
    );
    
    if (existingChatResult.rows.length > 0) {
      return res.json({ id: existingChatResult.rows[0].id });
    }
    
    // Create new direct chat
    const chatResult = await pool.query(
      `INSERT INTO chat_sessions (type) VALUES ('direct') RETURNING id`,
      []
    );
    
    const chatId = chatResult.rows[0].id;
    
    // Add participants
    await pool.query(
      `INSERT INTO chat_participants (chat_id, user_id, role) VALUES ($1, $2, 'member'), ($1, $3, 'member')`,
      [chatId, currentUserId, peerId]
    );
    
    res.status(201).json({ id: chatId });
  } catch (err) {
    console.error('Create direct chat error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Create a group chat
const createGroup = async (req, res) => {
  try {
    const { currentUserId, name, memberIds, privacy } = req.body;
    
    if (!currentUserId) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    
    if (!name || !memberIds || !Array.isArray(memberIds)) {
      return res.status(400).json({ message: 'Name and member IDs are required' });
    }
    
    // Create new group chat
    const chatResult = await pool.query(
      `INSERT INTO chat_sessions (name, type, privacy, creator_id) VALUES ($1, 'group', $2, $3) RETURNING id`,
      [name, privacy || 'public', currentUserId]
    );
    
    const chatId = chatResult.rows[0].id;
    
    // Add creator as admin
    await pool.query(
      `INSERT INTO chat_participants (chat_id, user_id, role) VALUES ($1, $2, 'admin')`,
      [chatId, currentUserId]
    );
    
    // Add other members
    for (const memberId of memberIds) {
      await pool.query(
        `INSERT INTO chat_participants (chat_id, user_id, role) VALUES ($1, $2, 'member')`,
        [chatId, memberId]
      );
    }
    
    res.status(201).json({ id: chatId });
  } catch (err) {
    console.error('Create group error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Send a message
const sendMessage = async (req, res) => {
  try {
    const { chatId } = req.params;
    const { senderId, text, type, mediaUrl, fileName, fileSize, mimeType } = req.body;
    
    if (!chatId || !senderId || !text) {
      return res.status(400).json({ message: 'Chat ID, sender ID, and text are required' });
    }
    
    // Verify user is a participant in the chat
    const participantCheck = await pool.query(
      `SELECT 1 FROM chat_participants WHERE chat_id = $1 AND user_id = $2`,
      [chatId, senderId]
    );
    
    if (participantCheck.rows.length === 0) {
      return res.status(403).json({ message: 'User is not a participant in this chat' });
    }
    
    // Insert message
    const messageResult = await pool.query(
      `INSERT INTO chat_messages (chat_id, user_id, text, type, media_url, file_name, file_size, mime_type)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, chat_id, user_id, text, type, media_url, file_name, file_size, mime_type, timestamp`,
      [chatId, senderId, text, type || 'text', mediaUrl || null, fileName || null, fileSize || null, mimeType || null]
    );
    
    // Get sender info for response
    const userResult = await pool.query(
      `SELECT username, display_name FROM users WHERE id = $1`,
      [senderId]
    );
    
    const message = {
      ...messageResult.rows[0],
      senderName: userResult.rows[0]?.display_name || userResult.rows[0]?.username || 'Unknown'
    };
    
    res.status(201).json(message);
  } catch (err) {
    console.error('Send message error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Join or request to join a group
const joinOrRequestGroup = async (req, res) => {
  try {
    const { chatId } = req.params;
    const { userId } = req.body;
    
    if (!userId) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    
    // Get chat details
    const chatResult = await pool.query(
      `SELECT privacy, creator_id FROM chat_sessions WHERE id = $1 AND type = 'group'`,
      [chatId]
    );
    
    if (chatResult.rows.length === 0) {
      return res.status(404).json({ message: 'Group not found' });
    }
    
    const chat = chatResult.rows[0];
    
    // Check if user is already a participant
    const participantCheck = await pool.query(
      `SELECT 1 FROM chat_participants WHERE chat_id = $1 AND user_id = $2`,
      [chatId, userId]
    );
    
    if (participantCheck.rows.length > 0) {
      return res.json({ status: 'already_member' });
    }
    
    if (chat.privacy === 'public') {
      // Add user directly
      await pool.query(
        `INSERT INTO chat_participants (chat_id, user_id, role) VALUES ($1, $2, 'member')`,
        [chatId, userId]
      );
      
      res.json({ status: 'joined' });
    } else {
      // For private groups, we would implement a request system
      // For now, we'll deny access
      res.status(403).json({ status: 'request_denied' });
    }
  } catch (err) {
    console.error('Join group error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Approve a join request (simplified implementation)
const approveJoinRequest = async (req, res) => {
  try {
    const { chatId } = req.params;
    const { currentUserId, targetUserId } = req.body;
    
    if (!currentUserId) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    
    // Check if current user is admin
    const adminCheck = await pool.query(
      `SELECT 1 FROM chat_participants WHERE chat_id = $1 AND user_id = $2 AND role = 'admin'`,
      [chatId, currentUserId]
    );
    
    if (adminCheck.rows.length === 0) {
      return res.status(403).json({ message: 'Only admins can approve requests' });
    }
    
    // Add user to chat
    await pool.query(
      `INSERT INTO chat_participants (chat_id, user_id, role) VALUES ($1, $2, 'member')`,
      [chatId, targetUserId]
    );
    
    res.json({ status: 'approved' });
  } catch (err) {
    console.error('Approve join request error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Reject a join request (simplified implementation)
const rejectJoinRequest = async (req, res) => {
  try {
    const { chatId } = req.params;
    const { targetUserId } = req.body;
    const currentUserId = req.user?.id;
    
    if (!currentUserId) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    
    // Check if current user is admin
    const adminCheck = await pool.query(
      `SELECT 1 FROM chat_participants WHERE chat_id = $1 AND user_id = $2 AND role = 'admin'`,
      [chatId, currentUserId]
    );
    
    if (adminCheck.rows.length === 0) {
      return res.status(403).json({ message: 'Only admins can reject requests' });
    }
    
    // In a full implementation, we would remove the request
    // For now, we'll just return success
    res.json({ status: 'rejected' });
  } catch (err) {
    console.error('Reject join request error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Add a member to a group
const addMemberToGroup = async (req, res) => {
  try {
    const { chatId } = req.params;
    const { targetUserId } = req.body;
    const currentUserId = req.user?.id;
    
    if (!currentUserId) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    
    // Check if current user is participant
    const participantCheck = await pool.query(
      `SELECT role FROM chat_participants WHERE chat_id = $1 AND user_id = $2`,
      [chatId, currentUserId]
    );
    
    if (participantCheck.rows.length === 0) {
      return res.status(403).json({ message: 'User is not a participant in this group' });
    }
    
    const currentUserRole = participantCheck.rows[0].role;
    
    // Only admins can add members
    if (currentUserRole !== 'admin') {
      return res.status(403).json({ message: 'Only admins can add members' });
    }
    
    // Check if target user is already a participant
    const targetCheck = await pool.query(
      `SELECT 1 FROM chat_participants WHERE chat_id = $1 AND user_id = $2`,
      [chatId, targetUserId]
    );
    
    if (targetCheck.rows.length > 0) {
      return res.json({ status: 'already_member' });
    }
    
    // Add member
    await pool.query(
      `INSERT INTO chat_participants (chat_id, user_id, role) VALUES ($1, $2, 'member')`,
      [chatId, targetUserId]
    );
    
    res.json({ status: 'added' });
  } catch (err) {
    console.error('Add member error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Remove a member from a group
const removeMemberFromGroup = async (req, res) => {
  try {
    const { chatId } = req.params;
    const { targetUserId } = req.body;
    const currentUserId = req.user?.id;
    
    if (!currentUserId) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    
    // Check if current user is admin
    const adminCheck = await pool.query(
      `SELECT 1 FROM chat_participants WHERE chat_id = $1 AND user_id = $2 AND role = 'admin'`,
      [chatId, currentUserId]
    );
    
    if (adminCheck.rows.length === 0) {
      return res.status(403).json({ message: 'Only admins can remove members' });
    }
    
    // Prevent removing oneself (admins should use leaveGroup)
    if (currentUserId === targetUserId) {
      return res.status(400).json({ message: 'Admins cannot remove themselves. Use leaveGroup instead.' });
    }
    
    // Remove member
    await pool.query(
      `DELETE FROM chat_participants WHERE chat_id = $1 AND user_id = $2`,
      [chatId, targetUserId]
    );
    
    res.json({ status: 'removed' });
  } catch (err) {
    console.error('Remove member error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Leave a group
const leaveGroup = async (req, res) => {
  try {
    const { chatId } = req.params;
    const userId = req.user?.id;
    
    if (!userId) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    
    // Check if user is a participant
    const participantCheck = await pool.query(
      `SELECT role FROM chat_participants WHERE chat_id = $1 AND user_id = $2`,
      [chatId, userId]
    );
    
    if (participantCheck.rows.length === 0) {
      return res.status(403).json({ message: 'User is not a participant in this group' });
    }
    
    const userRole = participantCheck.rows[0].role;
    
    // If user is admin, check if they're the last admin
    if (userRole === 'admin') {
      const adminCountResult = await pool.query(
        `SELECT COUNT(*) as count FROM chat_participants WHERE chat_id = $1 AND role = 'admin' AND user_id != $2`,
        [chatId, userId]
      );
      
      if (parseInt(adminCountResult.rows[0].count) === 0) {
        // Last admin leaving - transfer admin rights to another member or delete group
        const otherMembersResult = await pool.query(
          `SELECT user_id FROM chat_participants WHERE chat_id = $1 AND user_id != $2 LIMIT 1`,
          [chatId, userId]
        );
        
        if (otherMembersResult.rows.length > 0) {
          // Transfer admin rights to first other member
          await pool.query(
            `UPDATE chat_participants SET role = 'admin' WHERE chat_id = $1 AND user_id = $2`,
            [chatId, otherMembersResult.rows[0].user_id]
          );
        }
        // If no other members, the group will be left with no participants
      }
    }
    
    // Remove user from group
    await pool.query(
      `DELETE FROM chat_participants WHERE chat_id = $1 AND user_id = $2`,
      [chatId, userId]
    );
    
    res.json({ status: 'left' });
  } catch (err) {
    console.error('Leave group error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Update group settings
const updateGroupSettings = async (req, res) => {
  try {
    const { chatId } = req.params;
    const { name, privacy } = req.body;
    const currentUserId = req.user?.id;
    
    if (!currentUserId) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    
    // Check if current user is admin
    const adminCheck = await pool.query(
      `SELECT 1 FROM chat_participants WHERE chat_id = $1 AND user_id = $2 AND role = 'admin'`,
      [chatId, currentUserId]
    );
    
    if (adminCheck.rows.length === 0) {
      return res.status(403).json({ message: 'Only admins can update group settings' });
    }
    
    // Update group settings
    await pool.query(
      `UPDATE chat_sessions SET name = COALESCE($1, name), privacy = COALESCE($2, privacy) WHERE id = $3`,
      [name, privacy, chatId]
    );
    
    res.json({ status: 'updated' });
  } catch (err) {
    console.error('Update group settings error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Search users
const searchUsers = async (req, res) => {
  try {
    const { q } = req.query;
    
    if (!q) {
      return res.status(400).json({ message: 'Search query is required' });
    }
    
    const usersResult = await pool.query(
      `SELECT id, username, display_name, role, avatar
       FROM users
       WHERE username ILIKE $1 OR display_name ILIKE $1
       ORDER BY username
       LIMIT 20`,
      [`%${q}%`]
    );
    
    // Transform the database results to match frontend expectations
    const frontendUsers = usersResult.rows.map(dbUser => ({
      id: dbUser.id,
      username: dbUser.username,
      displayName: dbUser.display_name || dbUser.username,
      role: dbUser.role,
      avatar: dbUser.avatar || '',
      phone: '',
      country: '',
      timezone: 'UTC',
      status: 'offline',
      stats: {
        xp: 0,
        level: 1,
        problemsSolved: 0,
        contestsWon: 0,
        streak: 0,
        rank: 0
      },
      friends: [],
      friendRequests: [],
      blockedUsers: []
    }));
    
    res.json(frontendUsers);
  } catch (err) {
    console.error('Search users error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Search groups
const searchGroups = async (req, res) => {
  try {
    const { q } = req.query;
    
    if (!q) {
      return res.status(400).json({ message: 'Search query is required' });
    }
    
    const groupsResult = await pool.query(
      `SELECT cs.id, cs.name, cs.privacy, COUNT(cp.user_id) as member_count
       FROM chat_sessions cs
       LEFT JOIN chat_participants cp ON cs.id = cp.chat_id
       WHERE cs.type = 'group' AND cs.name ILIKE $1
       GROUP BY cs.id, cs.name, cs.privacy
       ORDER BY member_count DESC
       LIMIT 20`,
      [`%${q}%`]
    );
    
    // Transform the database results to match frontend expectations
    const frontendGroups = groupsResult.rows.map(dbGroup => ({
      id: dbGroup.id,
      name: dbGroup.name,
      privacy: dbGroup.privacy,
      participants: [], // Will be populated on frontend
      type: 'group',
      messages: [],
      unreadCount: 0,
      memberCount: parseInt(dbGroup.member_count)
    }));
    
    res.json(frontendGroups);
  } catch (err) {
    console.error('Search groups error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get user by ID
const getUserById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const userResult = await pool.query(
      `SELECT id, username, email, display_name, role, avatar, xp, level, created_at
       FROM users
       WHERE id = $1`,
      [id]
    );
    
    if (userResult.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Transform the database result to match frontend expectations
    const dbUser = userResult.rows[0];
    const frontendUser = {
      id: dbUser.id,
      username: dbUser.username,
      email: dbUser.email,
      displayName: dbUser.display_name || dbUser.username,
      role: dbUser.role,
      avatar: dbUser.avatar || '',
      phone: '',
      country: '',
      timezone: 'UTC',
      status: 'offline',
      stats: {
        xp: dbUser.xp || 0,
        level: dbUser.level || 1,
        problemsSolved: 0,
        contestsWon: 0,
        streak: 0,
        rank: 0
      },
      friends: [],
      friendRequests: [],
      blockedUsers: []
    };
    
    res.json(frontendUser);
  } catch (err) {
    console.error('Get user by ID error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Toggle block user
const toggleBlockUser = async (req, res) => {
  try {
    const { blockedId } = req.body;
    const blockerId = req.user?.id;
    
    if (!blockerId) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    
    if (!blockedId) {
      return res.status(400).json({ message: 'Blocked user ID is required' });
    }
    
    // Check if block already exists
    const blockCheck = await pool.query(
      `SELECT id FROM friendships
       WHERE (requester_id = $1 AND addressee_id = $2 AND status = 'blocked')
          OR (requester_id = $2 AND addressee_id = $1 AND status = 'blocked')`,
      [blockerId, blockedId]
    );
    
    if (blockCheck.rows.length > 0) {
      // Unblock user
      await pool.query(
        `UPDATE friendships SET status = 'accepted' WHERE id = $1`,
        [blockCheck.rows[0].id]
      );
      
      res.json({ status: 'unblocked' });
    } else {
      // Block user (or create friendship if it doesn't exist)
      const friendshipCheck = await pool.query(
        `SELECT id, status FROM friendships
         WHERE (requester_id = $1 AND addressee_id = $2)
            OR (requester_id = $2 AND addressee_id = $1)`,
        [blockerId, blockedId]
      );
      
      if (friendshipCheck.rows.length > 0) {
        // Update existing friendship to blocked
        await pool.query(
          `UPDATE friendships SET status = 'blocked' WHERE id = $1`,
          [friendshipCheck.rows[0].id]
        );
      } else {
        // Create new blocked friendship
        await pool.query(
          `INSERT INTO friendships (requester_id, addressee_id, status) VALUES ($1, $2, 'blocked')`,
          [blockerId, blockedId]
        );
      }
      
      res.json({ status: 'blocked' });
    }
  } catch (err) {
    console.error('Toggle block user error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Send friend request
const sendFriendRequest = async (req, res) => {
  try {
    const { receiverId } = req.body;
    const senderId = req.user?.id;
    
    if (!senderId) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    
    if (!receiverId) {
      return res.status(400).json({ message: 'Receiver ID is required' });
    }
    
    // Check if friendship already exists
    const friendshipCheck = await pool.query(
      `SELECT id, status FROM friendships
       WHERE (requester_id = $1 AND addressee_id = $2)
          OR (requester_id = $2 AND addressee_id = $1)`,
      [senderId, receiverId]
    );
    
    if (friendshipCheck.rows.length > 0) {
      const friendship = friendshipCheck.rows[0];
      
      if (friendship.status === 'accepted') {
        return res.status(400).json({ message: 'Already friends' });
      } else if (friendship.status === 'pending' && friendship.requester_id === senderId) {
        return res.status(400).json({ message: 'Friend request already sent' });
      } else if (friendship.status === 'blocked') {
        return res.status(400).json({ message: 'User is blocked' });
      }
    }
    
    // Create friend request
    await pool.query(
      `INSERT INTO friendships (requester_id, addressee_id, status) VALUES ($1, $2, 'pending')`,
      [senderId, receiverId]
    );
    
    res.json({ status: 'sent' });
  } catch (err) {
    console.error('Send friend request error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Accept friend request
const acceptFriendRequest = async (req, res) => {
  try {
    const { senderId } = req.body;
    const userId = req.user?.id;
    
    if (!userId) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    
    if (!senderId) {
      return res.status(400).json({ message: 'Sender ID is required' });
    }
    
    // Update friendship status
    const updateResult = await pool.query(
      `UPDATE friendships
       SET status = 'accepted'
       WHERE requester_id = $1 AND addressee_id = $2 AND status = 'pending'
       RETURNING id`,
      [senderId, userId]
    );
    
    if (updateResult.rows.length === 0) {
      return res.status(400).json({ message: 'No pending friend request found' });
    }
    
    // Get user info
    const userResult = await pool.query(
      `SELECT id, username, display_name, role, avatar FROM users WHERE id = $1`,
      [senderId]
    );
    
    res.json(userResult.rows[0]);
  } catch (err) {
    console.error('Accept friend request error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Remove friend
const removeFriend = async (req, res) => {
  try {
    const { friendId } = req.body;
    const userId = req.user?.id;
    
    if (!userId) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    
    if (!friendId) {
      return res.status(400).json({ message: 'Friend ID is required' });
    }
    
    // Delete friendship
    await pool.query(
      `DELETE FROM friendships
       WHERE (requester_id = $1 AND addressee_id = $2)
          OR (requester_id = $2 AND addressee_id = $1)`,
      [userId, friendId]
    );
    
    // Get user info
    const userResult = await pool.query(
      `SELECT id, username, display_name, role, avatar FROM users WHERE id = $1`,
      [friendId]
    );
    
    res.json(userResult.rows[0]);
  } catch (err) {
    console.error('Remove friend error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  getChats,
  createDirectChat,
  createGroup,
  sendMessage,
  joinOrRequestGroup,
  approveJoinRequest,
  rejectJoinRequest,
  addMemberToGroup,
  removeMemberFromGroup,
  leaveGroup,
  updateGroupSettings,
  searchUsers,
  searchGroups,
  getUserById,
  toggleBlockUser,
  sendFriendRequest,
  acceptFriendRequest,
  removeFriend
};