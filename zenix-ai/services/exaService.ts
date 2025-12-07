// Enhanced Exa Service with better error handling and options

const EXA_API_KEY = import.meta.env.VITE_EXA_API_KEY;
const EXA_API_URL = "https://api.exa.ai/search";

interface ExaResult {
    title: string;
    url: string;
    text?: string;
    publishedDate?: string;
    author?: string;
    score?: number;
}

interface ExaResponse {
    results: ExaResult[];
    autopromptString?: string;
}

interface ExaSearchOptions {
    numResults?: number;
    includeText?: boolean;
    useAutoprompt?: boolean;
    category?: 'news' | 'research' | 'github' | 'docs' | 'general';
}

export const searchExa = async (query: string, options: ExaSearchOptions = {}): Promise<ExaResponse | null> => {
    if (!EXA_API_KEY) {
        console.warn("Exa API Key is missing. Falling back to Gemini.");
        return null;
    }

    const {
        numResults = 8,
        includeText = true,
        useAutoprompt = true,
        category = 'general'
    } = options;

    try {
        // Add category-specific search terms for better results
        let enhancedQuery = query;
        switch (category) {
            case 'news':
                enhancedQuery = `${query} news recent`;
                break;
            case 'research':
                enhancedQuery = `${query} research paper academic`;
                break;
            case 'github':
                enhancedQuery = `${query} github repository`;
                break;
            case 'docs':
                enhancedQuery = `${query} documentation guide`;
                break;
        }

        const response = await fetch(EXA_API_URL, {
            method: "POST",
            headers: {
                "x-api-key": EXA_API_KEY,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                query: enhancedQuery,
                numResults,
                useAutoprompt,
                contents: {
                    text: includeText
                },
                // Add filters for more relevant results
                excludeDomains: ["youtube.com", "facebook.com", "instagram.com"],
            }),
        });

        if (!response.ok) {
            console.error(`Exa API Error: ${response.status} ${response.statusText}`);
            return null;
        }

        const data: ExaResponse = await response.json();
        
        // Sort results by score if available
        if (data.results && data.results.length > 0) {
            data.results.sort((a, b) => {
                const scoreA = a.score || 0;
                const scoreB = b.score || 0;
                return scoreB - scoreA;
            });
        }
        
        return data;
    } catch (error) {
        console.error("Exa Search Failed:", error);
        return null;
    }
};

// Helper function for specific search types
export const searchNews = async (query: string) => {
    return searchExa(query, { category: 'news', numResults: 5 });
};

export const searchResearch = async (query: string) => {
    return searchExa(query, { category: 'research', numResults: 10 });
};

export const searchGitHub = async (query: string) => {
    return searchExa(query, { category: 'github', numResults: 5 });
};

export const searchDocumentation = async (query: string) => {
    return searchExa(query, { category: 'docs', numResults: 8 });
};