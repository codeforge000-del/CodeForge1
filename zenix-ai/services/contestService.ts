import api from './api';
import { Contest, Submission } from '../types';

export const getContests = async (): Promise<Contest[]> => {
    try {
        const response = await api.get('/contests');
        return response.data;
    } catch (error) {
        console.error("Failed to fetch contests", error);
        return [];
    }
};

export const createContest = async (contest: Partial<Contest>): Promise<Contest | null> => {
    try {
        const response = await api.post('/contests', contest);
        return response.data;
    } catch (error) {
        console.error("Failed to create contest", error);
        return null;
    }
};

export const getContestsForStudent = async (studentId: string, groupIds: string[]): Promise<Contest[]> => {
    try {
        const response = await api.get('/contests/student');
        return response.data;
    } catch (error) {
        console.error("Failed to fetch student contests", error);
        return [];
    }
};

export const getContestsForTeacher = async (teacherId: string): Promise<Contest[]> => {
    try {
        const response = await api.get(`/contests/teacher/${teacherId}`);
        return response.data;
    } catch (error) {
        console.error("Failed to fetch teacher contests", error);
        return [];
    }
};

export const getSubmissions = async (): Promise<Submission[]> => {
    try {
        const response = await api.get('/submissions');
        return response.data;
    } catch (error) {
        console.error("Failed to fetch submissions", error);
        return [];
    }
};

export const getContestSubmissions = async (contestId: string): Promise<Submission[]> => {
    try {
        const response = await api.get(`/submissions/contest/${contestId}`);
        return response.data;
    } catch (error) {
        console.error("Failed to fetch contest submissions", error);
        return [];
    }
};

