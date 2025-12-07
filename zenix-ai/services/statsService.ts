import api from './api';

export interface UserStats {
    xp: number;
    level: number;
    problemsSolved: number;
    streakDays: number;
    resumeScore: number;
    hoursStudied: number;
    rankTitle: string;
}

// Get user stats
export const getUserStats = async (userId: string): Promise<UserStats> => {
    try {
        const response = await api.get(`/stats/${userId}`);
        return response.data;
    } catch (error) {
        console.warn('Failed to get user stats from API:', error);
        // Return default stats
        return {
            xp: 0,
            level: 1,
            problemsSolved: 0,
            streakDays: 0,
            resumeScore: 0,
            hoursStudied: 0,
            rankTitle: 'Novice'
        };
    }
};

// Update user stats
export const updateUserStats = async (userId: string, stats: Partial<UserStats>): Promise<void> => {
    try {
        await api.put(`/stats/${userId}`, stats);
    } catch (error) {
        console.error('Failed to update user stats:', error);
    }
};

// Record a problem solved (adds XP)
export const recordProblemSolved = async (userId: string, xpReward: number = 50): Promise<void> => {
    try {
        await api.post(`/stats/${userId}/problem-solved`, { xpReward });
    } catch (error) {
        console.error('Failed to record problem solved:', error);
    }
};

// Add XP to user
export const addXp = async (userId: string, xpToAdd: number): Promise<void> => {
    try {
        await api.put(`/stats/${userId}`, { xpToAdd });
    } catch (error) {
        console.error('Failed to add XP:', error);
    }
};
