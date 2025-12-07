
import api from './api';
import { AiLog } from "../types";

// Log an AI interaction
export const logAiInteraction = async (
    userId: string | null,
    tool: string,
    inputType: 'text' | 'voice' | 'image',
    inputContent: string,
    outputContent: string
): Promise<AiLog | null> => {
    try {
        const response = await api.post('/ai-logs', {
            user_id: userId,
            tool,
            input_type: inputType,
            input_content: inputContent,
            output_content: outputContent
        });
        return response.data;
    } catch (error) {
        console.error('Failed to log AI interaction:', error);
        // Fallback to localStorage if API fails
        const AI_LOGS_KEY = 'scholar_ai_logs';
        const stored = localStorage.getItem(AI_LOGS_KEY);
        const logs = stored ? JSON.parse(stored) : [];
        const newLog: AiLog = {
            id: Date.now().toString(),
            timestamp: Date.now(),
            userId: userId || '',
            tool,
            inputType,
            inputContent,
            outputContent
        };
        const updated = [newLog, ...logs].slice(0, 100);
        localStorage.setItem(AI_LOGS_KEY, JSON.stringify(updated));
        return newLog;
    }
};

// Get AI logs
export const getAiLogs = async (userId?: string, tool?: string, limit: number = 100): Promise<AiLog[]> => {
    try {
        const params = new URLSearchParams();
        if (userId) params.append('user_id', userId);
        if (tool) params.append('tool', tool);
        params.append('limit', limit.toString());

        const response = await api.get(`/ai-logs?${params.toString()}`);
        return response.data;
    } catch (error) {
        console.error('Failed to get AI logs from API:', error);
        // Fallback to localStorage
        const AI_LOGS_KEY = 'scholar_ai_logs';
        const stored = localStorage.getItem(AI_LOGS_KEY);
        return stored ? JSON.parse(stored) : [];
    }
};

// Get AI usage statistics
export const getAiStats = async (userId?: string): Promise<{ byTool: any[], total: number }> => {
    try {
        const params = userId ? `?user_id=${userId}` : '';
        const response = await api.get(`/ai-logs/stats${params}`);
        return response.data;
    } catch (error) {
        console.error('Failed to get AI stats:', error);
        return { byTool: [], total: 0 };
    }
};

// Clear AI logs
export const clearAiLogs = async (userId?: string): Promise<void> => {
    try {
        await api.delete('/ai-logs', { data: { user_id: userId } });
    } catch (error) {
        console.error('Failed to clear AI logs:', error);
        localStorage.removeItem('scholar_ai_logs');
    }
};
