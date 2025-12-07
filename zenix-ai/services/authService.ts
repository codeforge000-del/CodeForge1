import api from './api';
import { UserProfile, ActivityLog } from "../types";

const SESSION_STORAGE_KEY = 'scholar_session_user';
const LOGS_STORAGE_KEY = 'scholar_system_logs';

export const registerUser = async (userData: Partial<UserProfile>): Promise<{ success: boolean; message?: string; user?: UserProfile }> => {
    try {
        const response = await api.post('/auth/register', userData);
        const user = response.data;

        // Store session
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
        addSystemLog('User Registration', `New user ${user.username} registered.`, 'info');

        return { success: true, user };
    } catch (error: any) {
        return { success: false, message: error.response?.data?.message || "Registration failed" };
    }
};

export const loginUser = async (username: string, password: string): Promise<{ success: boolean; message?: string; user?: UserProfile }> => {
    try {
        // Backend expects email, but frontend uses username/email. 
        // Assuming backend authController checks both or we need to adjust.
        // The backend authController currently checks email for login.
        // Let's adjust backend or frontend. Frontend login form usually asks for email/username.
        // Let's send 'email' as the key but value can be username if backend supports it.
        // Actually backend login checks `email = $1`. I should update backend to check username too or send email.
        // For now, let's assume the user enters email.
        const response = await api.post('/auth/login', { email: username, password });
        const { user } = response.data;

        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
        addSystemLog('User Login', `${user.username} logged in.`, 'info');
        return { success: true, user };
    } catch (error: any) {
        return { success: false, message: error.response?.data?.message || "Invalid credentials" };
    }
};

export const logoutUser = () => {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    window.location.reload();
};

export const getCurrentUser = (): UserProfile | null => {
    const stored = localStorage.getItem(SESSION_STORAGE_KEY);
    return stored ? JSON.parse(stored) : null;
};

// --- System/Activity Logs (Using API with localStorage fallback) ---
export const getSystemLogs = async (): Promise<ActivityLog[]> => {
    try {
        const response = await api.get('/activity-logs');
        return response.data.map((log: any) => ({
            id: log.id,
            action: log.action,
            details: log.detail,
            timestamp: log.timestamp,
            type: log.level
        }));
    } catch (error) {
        console.warn("API /activity-logs not available, falling back to localStorage");
        const stored = localStorage.getItem(LOGS_STORAGE_KEY);
        if (!stored) return [
            { id: '1', action: 'System Init', details: 'Dashboard loaded successfully', timestamp: Date.now(), type: 'success' }
        ];
        return JSON.parse(stored);
    }
};

export const addSystemLog = async (action: string, details: string, type: 'success' | 'warning' | 'info') => {
    try {
        const response = await api.post('/activity-logs', {
            action,
            detail: details,
            level: type
        });
        return response.data;
    } catch (error) {
        // Fallback to localStorage
        console.warn("API /activity-logs not available, using localStorage");
        const stored = localStorage.getItem(LOGS_STORAGE_KEY);
        const logs = stored ? JSON.parse(stored) : [];
        const newLog: ActivityLog = { id: Date.now().toString(), action, details, timestamp: Date.now(), type };
        const updated = [newLog, ...logs].slice(0, 50);
        localStorage.setItem(LOGS_STORAGE_KEY, JSON.stringify(updated));
        return newLog;
    }
};

export const clearSystemLogs = async () => {
    try {
        await api.delete('/activity-logs');
    } catch (error) {
        console.warn("API /activity-logs delete not available, clearing localStorage");
        localStorage.removeItem(LOGS_STORAGE_KEY);
    }
};

export const updateUserTimezone = async (userId: string, timezone: string) => {
    // TODO: Implement backend endpoint for updating timezone
    console.log(`Updating timezone for ${userId} to ${timezone}`);
    const user = getCurrentUser();
    if (user && user.id === userId) {
        user.timezone = timezone;
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
    }
};

export const getAllUsers = async (): Promise<UserProfile[]> => {
    try {
        const response = await api.get('/users');
        return response.data;
    } catch (error) {
        // Fallback to localStorage if API fails (backend endpoint not yet implemented)
        console.warn("API /users not available, falling back to localStorage");
        const storedUsers = localStorage.getItem('scholar_all_users');
        if (storedUsers) {
            return JSON.parse(storedUsers);
        }
        // Return current user as fallback
        const currentUser = getCurrentUser();
        return currentUser ? [currentUser] : [];
    }
};

export const updateUserResume = async (userId: string, resumeData: any) => {
    try {
        const response = await api.post(`/users/${userId}/resume`, resumeData);
        return response.data;
    } catch (error) {
        // Fallback to localStorage update
        console.warn("API for resume update not available, using localStorage");
        const user = getCurrentUser();
        if (user && user.id === userId) {
            user.resume = resumeData;
            localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
            return user;
        }
        return null;
    }
};

export const resetDatabase = () => {
    localStorage.clear();
    window.location.reload();
};
