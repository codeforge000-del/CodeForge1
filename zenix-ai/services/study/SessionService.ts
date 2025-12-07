
import { ChatMessage, StudySession } from "../../types";

// Keys are prefixed with user ID to ensure isolation
const getSessionListKey = (userId: string) => `zenix_sessions_${userId}`;
const getSessionMessagesKey = (sessionId: string) => `zenix_messages_${sessionId}`;

export const getUserSessions = (userId: string): StudySession[] => {
    try {
        const stored = localStorage.getItem(getSessionListKey(userId));
        return stored ? JSON.parse(stored) : [];
    } catch (e) {
        console.error("Failed to load sessions", e);
        return [];
    }
};

export const createNewSession = (userId: string): StudySession => {
    const sessions = getUserSessions(userId);
    const newSession: StudySession = {
        id: `session_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        userId,
        title: 'New Chat',
        lastMessagePreview: 'Start a conversation...',
        timestamp: Date.now()
    };

    const updatedSessions = [newSession, ...sessions];
    localStorage.setItem(getSessionListKey(userId), JSON.stringify(updatedSessions));

    // Initialize empty messages
    localStorage.setItem(getSessionMessagesKey(newSession.id), JSON.stringify([
        {
            id: 'welcome',
            role: 'model',
            text: "Hi! I'm your AI Study Tutor. Ask me anything about your studies, or upload documents to analyze!",
            timestamp: Date.now(),
        }
    ]));

    return newSession;
};

export const getSessionMessages = (sessionId: string): ChatMessage[] => {
    try {
        const stored = localStorage.getItem(getSessionMessagesKey(sessionId));
        return stored ? JSON.parse(stored) : [];
    } catch (e) {
        return [];
    }
};

export const saveSessionMessages = (userId: string, sessionId: string, messages: ChatMessage[], newTitle?: string) => {
    // 1. Save Messages
    // Clean heavy attachment data before saving to avoid quota limits
    const toSave = messages.map(msg => ({
        ...msg,
        attachments: msg.attachments?.map(att => ({
            ...att,
            data: '' // Don't save base64 in history to save space
        }))
    }));
    localStorage.setItem(getSessionMessagesKey(sessionId), JSON.stringify(toSave));

    // 2. Update Session Metadata (Preview & Timestamp)
    const sessions = getUserSessions(userId);
    const sessionIndex = sessions.findIndex(s => s.id === sessionId);

    if (sessionIndex !== -1) {
        const lastMsg = messages[messages.length - 1];
        const preview = lastMsg.role === 'user' ? `You: ${lastMsg.text}` : `AI: ${lastMsg.text}`;

        sessions[sessionIndex].lastMessagePreview = preview.slice(0, 50) + (preview.length > 50 ? '...' : '');
        sessions[sessionIndex].timestamp = Date.now();

        if (newTitle) {
            sessions[sessionIndex].title = newTitle;
        }

        // Move to top
        const updatedSession = sessions.splice(sessionIndex, 1)[0];
        sessions.unshift(updatedSession);

        localStorage.setItem(getSessionListKey(userId), JSON.stringify(sessions));
    }
};

export const deleteSession = (userId: string, sessionId: string) => {
    // Remove messages
    localStorage.removeItem(getSessionMessagesKey(sessionId));

    // Update list
    const sessions = getUserSessions(userId);
    const updated = sessions.filter(s => s.id !== sessionId);
    localStorage.setItem(getSessionListKey(userId), JSON.stringify(updated));
    return updated;
};
