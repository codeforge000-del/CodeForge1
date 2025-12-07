import api from './api';
import { Submission } from '../types';

export const createSubmission = async (submission: Partial<Submission>): Promise<Submission | null> => {
    try {
        const response = await api.post('/submissions', submission);
        return response.data;
    } catch (error) {
        console.error("Failed to submit solution", error);
        return null;
    }
};

export const getUserSubmissions = async (userId: string): Promise<Submission[]> => {
    try {
        const response = await api.get(`/submissions/user/${userId}`);
        return response.data;
    } catch (error) {
        console.error("Failed to fetch submissions", error);
        return [];
    }
};
