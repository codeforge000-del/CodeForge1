import { searchExa } from "./exaService";
import { searchInternet, summarizeSearchResults, generateSearchQuery } from "./gemini";
import { SearchResult, Attachment } from "../types";

export const performWebSearch = async (query: string, attachments: Attachment[] = []): Promise<SearchResult> => {
    // 1. Hybrid Exa Search (Primary)
    try {
        let searchQ = query;

        // If attachments exist, generate a search query from them
        if (attachments.length > 0) {
            console.log("Attachments detected. Generating search query...");
            searchQ = await generateSearchQuery(query, attachments);
            console.log(`Generated Query: "${searchQ}"`);
        }

        console.log(`Attempting Exa Search for: "${searchQ}"...`);
        
        // Use enhanced Exa search with better options
        const exaResults = await searchExa(searchQ, {
            numResults: 8,
            includeText: true,
            useAutoprompt: true
        });

        if (exaResults && exaResults.results.length > 0) {
            console.log("Exa Search Successful, summarizing...");
            // Summarize with Gemini, passing original attachments for context
            const summary = await summarizeSearchResults(query, exaResults.results, attachments);

            // Map Exa sources to our Source type
            const sources = exaResults.results.map(r => ({
                title: r.title || "Source",
                uri: r.url
            }));

            return {
                text: summary,
                sources: sources
            };
        } else {
            console.warn("Exa returned no results, falling back to Gemini.");
        }
    } catch (error) {
        console.error("Exa Search Error, falling back to Gemini:", error);
    }

    // 2. Fallback to Gemini (Native Search)
    if (attachments.length > 0) {
        console.log("Attachments detected. Using Gemini Multimodal Search...");
    } else {
        console.log("Falling back to Gemini Search...");
    }
    return await searchInternet(query, attachments);
};

// Enhanced search function that tries to categorize the query for better Exa results
export const performCategorizedWebSearch = async (query: string, attachments: Attachment[] = []): Promise<SearchResult> => {
    // Try to determine the category of the search query
    let category: 'news' | 'research' | 'github' | 'docs' | 'general' = 'general';
    
    const lowerQuery = query.toLowerCase();
    
    if (lowerQuery.includes('news') || lowerQuery.includes('latest') || lowerQuery.includes('today')) {
        category = 'news';
    } else if (lowerQuery.includes('paper') || lowerQuery.includes('study') || lowerQuery.includes('research')) {
        category = 'research';
    } else if (lowerQuery.includes('github') || lowerQuery.includes('repo') || lowerQuery.includes('repository')) {
        category = 'github';
    } else if (lowerQuery.includes('doc') || lowerQuery.includes('guide') || lowerQuery.includes('tutorial')) {
        category = 'docs';
    }

    try {
        let searchQ = query;

        // If attachments exist, generate a search query from them
        if (attachments.length > 0) {
            console.log("Attachments detected. Generating search query...");
            searchQ = await generateSearchQuery(query, attachments);
            console.log(`Generated Query: "${searchQ}"`);
        }

        console.log(`Attempting categorized Exa Search for: "${searchQ}" in category: ${category}...`);
        
        // Use category-specific Exa search
        const exaResults = await searchExa(searchQ, {
            category,
            numResults: category === 'research' ? 10 : 8,
            includeText: true,
            useAutoprompt: true
        });

        if (exaResults && exaResults.results.length > 0) {
            console.log("Exa Search Successful, summarizing...");
            // Summarize with Gemini, passing original attachments for context
            const summary = await summarizeSearchResults(query, exaResults.results, attachments);

            // Map Exa sources to our Source type
            const sources = exaResults.results.map(r => ({
                title: r.title || "Source",
                uri: r.url
            }));

            return {
                text: summary,
                sources: sources
            };
        } else {
            console.warn("Exa returned no results, falling back to Gemini.");
        }
    } catch (error) {
        console.error("Exa Search Error, falling back to Gemini:", error);
    }

    // Fallback to standard search
    return performWebSearch(query, attachments);
};