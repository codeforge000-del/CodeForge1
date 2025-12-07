const express = require('express');
const { 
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
  toggleBlockUser,
  sendFriendRequest,
  acceptFriendRequest,
  removeFriend,
  getUserById
} = require('../controllers/socialController');
const router = express.Router();

// Chat endpoints
router.get('/chats', getChats);
router.post('/chats/direct', createDirectChat);
router.post('/chats/group', createGroup);
router.post('/chats/:chatId/messages', sendMessage);
router.post('/chats/:chatId/join', joinOrRequestGroup);
router.post('/chats/:chatId/approve', approveJoinRequest);
router.post('/chats/:chatId/reject', rejectJoinRequest);
router.post('/chats/:chatId/add', addMemberToGroup);
router.post('/chats/:chatId/remove', removeMemberFromGroup);
router.post('/chats/:chatId/leave', leaveGroup);
router.put('/chats/:chatId', updateGroupSettings);

// Search endpoints
router.get('/users/search', searchUsers);
router.get('/groups/search', searchGroups);
router.get('/users/:id', getUserById);

// Friendship & blocking endpoints
router.post('/users/block', toggleBlockUser);
router.post('/friends/request', sendFriendRequest);
router.post('/friends/accept', acceptFriendRequest);
router.post('/friends/remove', removeFriend);

module.exports = router;
