import api from './api';
import { UserProfile, ChatSession, SocialMessage } from "../types";

// --- SERVICE FUNCTIONS ---

// 1. Search Users
export const searchUsers = async (query: string): Promise<UserProfile[]> => {
    try {
        const response = await api.get(`/social/users/search?q=${encodeURIComponent(query)}`);
        return response.data;
    } catch (error) {
        console.error("Failed to search users", error);
        return [];
    }
};

// 2. Search Groups
export const searchGroups = async (query: string): Promise<ChatSession[]> => {
    try {
        const response = await api.get(`/social/groups/search?q=${encodeURIComponent(query)}`);
        return response.data;
    } catch (error) {
        console.error("Failed to search groups", error);
        return [];
    }
};

// 3. Get User Details
export const getUserById = async (id: string): Promise<UserProfile | undefined> => {
    try {
        const response = await api.get(`/social/users/${id}`);
        return response.data;
    } catch (error) {
        console.error(`Failed to get user ${id}`, error);
        return undefined;
    }
};

// 4. Get Chats for Current User
export const getChats = async (currentUserId: string): Promise<ChatSession[]> => {
    try {
        const response = await api.get(`/social/chats?userId=${currentUserId}`);
        return response.data;
    } catch (error) {
        console.error("Failed to get chats", error);
        return [];
    }
};

// 5. Create Direct Message
export const createDirectChat = async (currentUserId: string, peerId: string): Promise<ChatSession | null> => {
    try {
        const response = await api.post(`/social/chats/direct`, { currentUserId, peerId });
        return response.data;
    } catch (error) {
        console.error("Failed to create direct chat", error);
        return null;
    }
};

// 6. Create Group
export const createGroup = async (
    currentUserId: string,
    name: string,
    memberIds: string[],
    privacy: 'public' | 'private'
): Promise<ChatSession | null> => {
    try {
        const response = await api.post(`/social/chats/group`, { currentUserId, name, memberIds, privacy });
        return response.data;
    } catch (error) {
        console.error("Failed to create group", error);
        return null;
    }
};

// 7. Send Message
export const sendMessage = async (
    chatId: string,
    senderId: string,
    text: string,
    type: 'text' | 'audio' | 'image' | 'video' | 'file' | 'system' = 'text',
    media?: string,
    fileName?: string,
    fileSize?: number,
    mimeType?: string
): Promise<ChatSession | null> => {
    try {
        const payload = {
            senderId,
            text,
            type,
            mediaUrl: media,
            fileName,
            fileSize,
            mimeType
        };
        const response = await api.post(`/social/chats/${chatId}/messages`, payload);
        return response.data;
    } catch (error) {
        console.error("Failed to send message", error);
        return null;
    }
};

// --- GROUP MANAGEMENT FUNCTIONS ---

// 8. Join Group (Public) or Request (Private)
export const joinOrRequestGroup = async (chatId: string, userId: string): Promise<{ status: 'joined' | 'requested' | 'error', chat?: ChatSession }> => {
    try {
        const response = await api.post(`/social/chats/${chatId}/join`, { userId });
        return response.data;
    } catch (error) {
        console.error("Failed to join group", error);
        return { status: 'error' };
    }
};

// 9. Approve Request
export const approveJoinRequest = async (chatId: string, adminId: string, targetUserId: string): Promise<ChatSession | null> => {
    try {
        const response = await api.post(`/social/chats/${chatId}/approve`, { currentUserId: adminId, targetUserId });
        return response.data;
    } catch (error) {
        console.error("Failed to approve request", error);
        return null;
    }
};

// 10. Reject Request
export const rejectJoinRequest = async (chatId: string, adminId: string, targetUserId: string): Promise<ChatSession | null> => {
    try {
        const response = await api.post(`/social/chats/${chatId}/reject`, { currentUserId: adminId, targetUserId });
        return response.data;
    } catch (error) {
        console.error("Failed to reject request", error);
        return null;
    }
};

// 11. Add Member Direct (by existing member/admin)
export const addMemberToGroup = async (chatId: string, actorId: string, targetUserId: string): Promise<ChatSession | null> => {
    try {
        const response = await api.post(`/social/chats/${chatId}/add`, { currentUserId: actorId, targetUserId });
        return response.data;
    } catch (error) {
        console.error("Failed to add member", error);
        return null;
    }
};

// 12. Remove Member (Kick)
export const removeMemberFromGroup = async (chatId: string, adminId: string, targetUserId: string): Promise<ChatSession | null> => {
    try {
        const response = await api.post(`/social/chats/${chatId}/remove`, { currentUserId: adminId, targetUserId });
        return response.data;
    } catch (error) {
        console.error("Failed to remove member", error);
        return null;
    }
};

// 13. Leave Group
export const leaveGroup = async (chatId: string, userId: string): Promise<void> => {
    try {
        await api.post(`/social/chats/${chatId}/leave`, { userId });
    } catch (error) {
        console.error("Failed to leave group", error);
    }
};

// 14. Update Group Settings
export const updateGroupSettings = async (chatId: string, adminId: string, newName: string, newPrivacy: 'public' | 'private'): Promise<ChatSession | null> => {
    try {
        const response = await api.put(`/social/chats/${chatId}`, { currentUserId: adminId, name: newName, privacy: newPrivacy });
        return response.data;
    } catch (error) {
        console.error("Failed to update group settings", error);
        return null;
    }
};

// --- FRIENDSHIP & BLOCKING ---

export const toggleBlockUser = async (blockerId: string, blockedId: string): Promise<UserProfile | null> => {
    try {
        const response = await api.post(`/social/users/block`, { currentUserId: blockerId, blockedId });
        return response.data;
    } catch (error) {
        console.error("Failed to toggle block", error);
        return null;
    }
};

export const sendFriendRequest = async (senderId: string, receiverId: string): Promise<void> => {
    try {
        await api.post(`/social/friends/request`, { currentUserId: senderId, receiverId });
    } catch (error) {
        console.error("Failed to send friend request", error);
    }
};

export const acceptFriendRequest = async (userId: string, senderId: string): Promise<UserProfile | null> => {
    try {
        const response = await api.post(`/social/friends/accept`, { currentUserId: userId, senderId });
        return response.data;
    } catch (error) {
        console.error("Failed to accept friend request", error);
        return null;
    }
};

export const removeFriend = async (userId: string, friendId: string): Promise<UserProfile | null> => {
    try {
        const response = await api.post(`/social/friends/remove`, { currentUserId: userId, friendId });
        return response.data;
    } catch (error) {
        console.error("Failed to remove friend", error);
        return null;
    }
};