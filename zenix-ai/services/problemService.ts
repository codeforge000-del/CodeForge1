import api from './api';
import { CodingProblem } from '../types';

export const getProblems = async (): Promise<CodingProblem[]> => {
    try {
        const response = await api.get('/problems');
        // Map backend column names to frontend property names
        const problems = (response.data || []).map((p: any) => ({
            id: p.id,
            title: p.title,
            slug: p.slug,
            difficulty: p.difficulty,
            description: p.description,
            constraints: p.constraints,
            example: p.example,
            starterCode: p.starter_code,
            testCases: typeof p.test_cases === 'string' ? JSON.parse(p.test_cases) : (p.test_cases || []),
            tags: p.tags || [],
            createdAt: p.created_at,
            createdBy: p.created_by,
        }));
        return problems;
    } catch (error) {
        console.error("Failed to fetch problems from API:", error);
        return [];
    }
};

export const getProblemBySlug = async (slug: string): Promise<CodingProblem | null> => {
    try {
        const response = await api.get(`/problems/${slug}`);
        return response.data;
    } catch (error) {
        console.error("Failed to fetch problem", error);
        return null;
    }
};

export const createProblem = async (problem: Partial<CodingProblem>): Promise<CodingProblem | null> => {
    try {
        const response = await api.post('/problems', problem);
        return response.data;
    } catch (error) {
        console.error("Failed to create problem", error);
        return null;
    }
};

export const deleteProblem = async (id: string): Promise<boolean> => {
    try {
        await api.delete(`/problems/${id}`);
        return true;
    } catch (error) {
        console.error("Failed to delete problem", error);
        return false;
    }
};
