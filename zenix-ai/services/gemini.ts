
import { GoogleGenAI, Type, LiveServerMessage, Modality, Schema, GenerateContentResponse } from "@google/genai";
import { Attachment, Source, SocialMessage, ResumeProfile, CodingProblem, TestCase, ChatMessage } from "../types";

const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_API_KEY });

// --- Model Configuration ---
// Using Flash models which are free-tier eligible.
const MODEL_BASIC = 'gemini-2.5-flash';
const MODEL_FAST = 'gemini-2.5-flash'; // Unified to Flash for better stability/consistency
const MODEL_PRO = 'gemini-2.5-flash';  // Unified to Flash
const MODEL_IMAGE = 'gemini-2.5-flash-image';
const MODEL_AUDIO = 'gemini-2.5-flash-native-audio-preview-09-2025';
const MODEL_TTS = 'gemini-2.5-flash-preview-tts';

// --- Utility: Error Handling & Throttling ---
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Global variables for client-side rate limiting
let lastRequestTime = 0;
// Minimum 2 seconds between requests to stay roughly under 15-30 RPM (Free Tier Limit)
const MIN_REQUEST_INTERVAL = 2000;

async function withRetry<T>(fn: () => Promise<T>, retries = 3, delayMs = 4000): Promise<T> {
    // 1. Client-Side Throttling
    // Ensure we don't fire requests too fast locally before even hitting the server
    const now = Date.now();
    const timeSinceLast = now - lastRequestTime;
    if (timeSinceLast < MIN_REQUEST_INTERVAL) {
        const wait = MIN_REQUEST_INTERVAL - timeSinceLast;
        await delay(wait);
    }
    lastRequestTime = Date.now();

    // 2. Execution with Server-Side Retry
    try {
        return await fn();
    } catch (error: any) {
        // Retry on 429 (Too Many Requests) or 503 (Service Unavailable)
        if (retries > 0 && (error?.status === 429 || error?.status === 503 || error?.message?.includes('429'))) {
            // Add jitter to prevent thundering herd if multiple clients retry at once
            const jitter = Math.random() * 1000;
            const waitTime = delayMs + jitter;

            console.warn(`API Rate Limit hit. Throttling and retrying in ${(waitTime / 1000).toFixed(1)}s...`);
            await delay(waitTime);

            // Exponential backoff capped at 20s
            const nextDelay = Math.min(delayMs * 1.5, 20000);

            // Recursive retry
            return withRetry(fn, retries - 1, nextDelay);
        }
        throw error;
    }
}

export const fileToGenerativePart = async (file: File): Promise<Attachment> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            const result = reader.result as string;
            const base64String = result.split(',')[1];
            resolve({
                name: file.name,
                mimeType: file.type,
                data: base64String
            });
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
};

const cleanCodeBlock = (text: string) => {
    return text.replace(/```(javascript|js|ts|typescript|python|java|cpp|c|json)?/gi, '').replace(/```/g, '').trim();
};

// --- 1. Study Buddy (Chatbot) ---
export const chatWithTutor = async (historyMessages: any[], newMessage: string, newAttachments: Attachment[] = []) => {
    const history = historyMessages.map(msg => {
        const parts: any[] = [];
        if (msg.attachments && msg.attachments.length > 0) {
            msg.attachments.forEach((att: any) => {
                if (att.data) parts.push({ inlineData: { mimeType: att.mimeType, data: att.data } });
            });
        }
        if (msg.text) parts.push({ text: msg.text });
        return { role: msg.role, parts: parts };
    });

    const chat = ai.chats.create({
        model: MODEL_PRO,
        config: {
            tools: [{ googleSearch: {} }],
            systemInstruction: `You are Zenix AI. Answer study queries. Analyze images/audio/video in detail using your advanced vision capabilities.`,
        },
        history: history,
    });

    const currentParts: any[] = [];
    newAttachments.forEach(att => currentParts.push({ inlineData: { mimeType: att.mimeType, data: att.data } }));
    if (newMessage) currentParts.push({ text: newMessage });

    // Wrap sendMessage in retry logic
    const result = await withRetry<GenerateContentResponse>(() => chat.sendMessage({ message: currentParts }));

    const sources: Source[] = result.candidates?.[0]?.groundingMetadata?.groundingChunks
        ?.filter((c: any) => c.web?.uri && c.web?.title)
        .map((c: any) => ({ title: c.web.title, uri: c.web.uri })) || [];

    return { text: result.text || "", sources: Array.from(new Set(sources.map(s => s.uri))).map(uri => sources.find(s => s.uri === uri)!) };
};

// --- 2. Web Search & Maps ---
export const searchInternet = async (query: string, attachments: Attachment[] = []) => {
    const parts: any[] = [];

    // Add attachments first
    if (attachments && attachments.length > 0) {
        attachments.forEach(att => {
            if (att.data) {
                parts.push({ inlineData: { mimeType: att.mimeType, data: att.data } });
            }
        });
    }

    // Add query
    parts.push({ text: `Search query: ${query}` });

    const response = await withRetry<GenerateContentResponse>(() => ai.models.generateContent({
        model: MODEL_BASIC,
        contents: { parts },
        config: {
            tools: [{ googleSearch: {} }, { googleMaps: {} }]
        }
    }));

    const webSources = response.candidates?.[0]?.groundingMetadata?.groundingChunks
        ?.filter((c: any) => c.web?.uri).map((c: any) => ({ title: c.web.title, uri: c.web.uri })) || [];

    return { text: response.text || "", sources: webSources };
};

// --- 3. Image Generation ---
export const generateAiImage = async (prompt: string, aspectRatio: string = "1:1") => {
    try {
        const response = await withRetry<GenerateContentResponse>(() => ai.models.generateContent({
            model: MODEL_IMAGE,
            contents: { parts: [{ text: prompt }] },
            config: {
                imageConfig: {
                    aspectRatio: aspectRatio as any,
                }
            }
        }));

        for (const part of response.candidates?.[0]?.content?.parts || []) {
            if (part.inlineData) {
                return `data:image/png;base64,${part.inlineData.data}`;
            }
        }
        return null;
    } catch (e) {
        console.error("Image gen failed", e);
        return null;
    }
};

// --- 4. Translator & Transcriber ---
export const translateText = async (text: string, source: string, target: string) => {
    const res = await withRetry<GenerateContentResponse>(() => ai.models.generateContent({
        model: MODEL_FAST,
        contents: `Translate from ${source} to ${target}: ${text}`
    }));
    return res.text || "";
};

export const translateAudio = async (b64: string, target: string) => {
    const res = await withRetry<GenerateContentResponse>(() => ai.models.generateContent({
        model: MODEL_BASIC,
        contents: { parts: [{ inlineData: { mimeType: 'audio/webm', data: b64 } }, { text: `Translate speech to ${target}` }] }
    }));
    return res.text || "";
};

export const transcribeAudioFile = async (file: File) => {
    const att = await fileToGenerativePart(file);
    const res = await withRetry<GenerateContentResponse>(() => ai.models.generateContent({
        model: MODEL_BASIC,
        contents: { parts: [{ inlineData: { mimeType: att.mimeType, data: att.data } }, { text: "Transcribe this audio." }] }
    }));
    return res.text || "";
};

// --- 5. Live Voice ---
export const connectToLiveSession = (callbacks: any) => {
    // Live API connects via WebSocket, handles its own flow.
    return ai.live.connect({
        model: MODEL_AUDIO,
        callbacks,
        config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } }
        }
    });
};

// --- 5b. Live Mock Interview Session ---
export const connectToInterviewSession = (callbacks: any, resumeContext: any) => {
    // Create a system instruction based on resume context
    const systemInstruction = `You are a professional hiring manager conducting a live mock interview.
The candidate's resume: ${JSON.stringify(resumeContext)}.

Interview Guidelines:
- Start by greeting the candidate and asking them to introduce themselves.
- Ask relevant questions based on their experience, skills, and projects.
- Ask behavioral questions (STAR format) and technical questions appropriate to their level.
- Be professional, encouraging, and provide brief feedback.
- Keep your responses conversational and natural - speak as if you're having a real interview.
- Ask one question at a time and wait for the response before continuing.
- After 5-7 questions, wrap up the interview with feedback.`;

    return ai.live.connect({
        model: MODEL_AUDIO,
        callbacks,
        config: {
            responseModalities: [Modality.AUDIO],
            systemInstruction: systemInstruction,
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } }
        }
    });
};

// --- 6. Social Analysis ---
export const analyzeSocialChat = async (messages: any[], query: any) => {
    const prompt = `Analyze this chat history and answer the user query: ${JSON.stringify(messages)}`;
    const res = await withRetry<GenerateContentResponse>(() => ai.models.generateContent({ model: MODEL_PRO, contents: prompt }));
    return res.text || "";
};

// --- 7. Code Tools ---

export const analyzeCode = async (title: string, desc: string, code: string, question: string, history: any[]) => {
    const chat = ai.chats.create({
        model: MODEL_PRO,
        config: { systemInstruction: "You are a DSA Coach. Be helpful and concise." },
        history: history.map(h => ({ role: h.role, parts: [{ text: h.text }] }))
    });
    const res = await withRetry<GenerateContentResponse>(() => chat.sendMessage({ message: `Problem: ${title}. Code: ${code}. User Question: ${question}` }));
    return res.text || "";
};

export const analyzeCodeExecution = async (params: { language: string, code: string }) => {
    const prompt = `
    Act as a code visualizer. Explain the execution of this ${params.language} code step-by-step.
    Format the output as a list of steps, starting each step with "• Step X:".
    CODE: ${params.code}
    `;
    const res = await withRetry<GenerateContentResponse>(() => ai.models.generateContent({ model: MODEL_BASIC, contents: prompt }));
    return res.text || "";
};

export const generateSpeechBase64 = async (text: string) => {
    const response = await withRetry<GenerateContentResponse>(() => ai.models.generateContent({
        model: MODEL_TTS,
        contents: { parts: [{ text: text }] },
        config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } }
        }
    }));
    return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
};

// --- 8. Resume Tools & Mock Interview ---
export const analyzeResume = async (resume: ResumeProfile) => {
    const prompt = `Act as a Senior Tech Recruiter. Analyze this resume: ${JSON.stringify(resume, null, 2)}`;
    const response = await withRetry<GenerateContentResponse>(() => ai.models.generateContent({
        model: MODEL_PRO,
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    score: { type: Type.NUMBER },
                    strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                    weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
                    suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
                    career_match: { type: Type.STRING }
                }
            }
        }
    }));
    return JSON.parse(response.text || "");
};

export const generateResumeBullet = async (role: string, details: string) => {
    const response = await withRetry<GenerateContentResponse>(() => ai.models.generateContent({
        model: MODEL_PRO,
        contents: `Rewrite this resume experience into a powerful "Action-Result" bullet point. Role: ${role}. Details: ${details}. Return only text.`
    }));
    return response.text || "";
};

export const conductMockInterview = async (history: ChatMessage[], audioBase64: string | null, resumeContext: any) => {
    const chat = ai.chats.create({
        model: MODEL_BASIC,
        config: {
            systemInstruction: `You are a professional hiring manager conducting a mock interview. 
            The candidate's resume summary: ${JSON.stringify(resumeContext)}.
            Ask one relevant question at a time. Be professional but encouraging. 
            If the user provides an audio input, transcribe it in your mind and respond textually.
            Keep responses concise (under 50 words) to allow for a fluid conversation.`
        },
        history: history.map(h => ({ role: h.role, parts: [{ text: h.text }] }))
    });

    const parts: any[] = [];
    if (audioBase64) {
        parts.push({ inlineData: { mimeType: 'audio/webm', data: audioBase64 } });
        parts.push({ text: "Please process this audio response." });
    } else {
        parts.push({ text: "Start the interview or continue based on previous context." });
    }

    const res = await withRetry<GenerateContentResponse>(() => chat.sendMessage({ message: parts }));
    return res.text || "";
};

// --- 9. ADMIN: AI ARCHITECT (Advanced Problem Generation) ---

export const generateFullProblem = async (topic: string, difficulty: string, testCaseCount: number = 5): Promise<CodingProblem | null> => {
    const prompt = `
    You are an expert Competitive Programming Problem Setter. 
    Follow this sequential process to generate a high-quality coding problem:

    1. **Conceptualize**: Create a unique problem based on the topic "${topic}" with difficulty "${difficulty}".
    2. **Title & Slug**: Generate a catchy title and a URL-friendly slug.
    3. **Description**: Write a clear, storytelling-style problem statement.
    4. **Input/Output Format**: Clearly define exactly how the input is provided and what the output should be.
    5. **Constraints**: Define strict mathematical constraints for variables (e.g., N <= 10^5) to enforce time complexity.
    6. **Example**: Create a pedagogical example case with explanation.
    7. **Test Cases**: Generate exactly ${testCaseCount} distinct test cases (including edge cases and large inputs).
    8. **Solution**: Write a correct Python reference solution.
    9. **Boilerplate**: Generate starter code skeletons for Javascript, Python, C++, Java, and C.
       - IMPORTANT: Inside each skeleton, include a comment like "// TODO: Implement this function" or "// TODO: Write your code here" to guide the user.
    10. **Driver Code**: Generate hidden driver code for all 5 languages that reads from STDIN and prints to STDOUT, invoking the user's function.

    Ensure ALL fields in the JSON schema are populated. Do not leave any field empty.
    `;

    const schema: Schema = {
        type: Type.OBJECT,
        properties: {
            title: { type: Type.STRING, description: "Problem Title" },
            slug: { type: Type.STRING, description: "url-slug" },
            difficulty: { type: Type.STRING, enum: ["Easy", "Medium", "Hard"] },
            description: { type: Type.STRING, description: "Main problem statement using Markdown" },
            inputFormat: { type: Type.STRING, description: "Description of input format" },
            outputFormat: { type: Type.STRING, description: "Description of output format" },
            constraints: { type: Type.STRING, description: "Bulleted list of constraints" },
            tags: { type: Type.ARRAY, items: { type: Type.STRING } },
            codeSkeletons: {
                type: Type.OBJECT,
                properties: {
                    javascript: { type: Type.STRING },
                    python: { type: Type.STRING },
                    cpp: { type: Type.STRING },
                    java: { type: Type.STRING },
                    c: { type: Type.STRING }
                },
                required: ["javascript", "python", "cpp", "java", "c"]
            },
            driverCodes: {
                type: Type.OBJECT,
                properties: {
                    javascript: { type: Type.STRING },
                    python: { type: Type.STRING },
                    cpp: { type: Type.STRING },
                    java: { type: Type.STRING },
                    c: { type: Type.STRING }
                },
                required: ["javascript", "python", "cpp", "java", "c"]
            },
            referenceSolutionPython: { type: Type.STRING },
            testCases: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        input: { type: Type.STRING },
                        expectedOutput: { type: Type.STRING }
                    }
                }
            },
            exampleInput: { type: Type.STRING },
            exampleOutput: { type: Type.STRING },
            exampleExplanation: { type: Type.STRING }
        },
        required: ["title", "slug", "difficulty", "description", "inputFormat", "outputFormat", "constraints", "codeSkeletons", "driverCodes", "referenceSolutionPython", "testCases", "tags", "exampleInput", "exampleOutput"]
    };

    try {
        const response = await withRetry<GenerateContentResponse>(() => ai.models.generateContent({
            model: MODEL_BASIC,
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: schema,
                temperature: 0.5,
            }
        }));

        if (!response.text) throw new Error("Generation Failed");
        const data = JSON.parse(response.text);

        // Construct the full description including I/O format if not already in description
        const fullDescription = `${data.description}\n\n**Input Format**\n${data.inputFormat}\n\n**Output Format**\n${data.outputFormat}`;

        return {
            id: crypto.randomUUID(),
            title: data.title,
            slug: data.slug,
            difficulty: data.difficulty as any,
            description: fullDescription,
            starterCode: data.codeSkeletons.javascript,
            codeSkeletons: data.codeSkeletons,
            driverCodes: data.driverCodes,
            referenceSolutions: { python: data.referenceSolutionPython },
            testCases: data.testCases,
            tags: data.tags,
            example: `**Input:**\n\`\`\`text\n${data.exampleInput}\n\`\`\`\n**Output:**\n\`\`\`text\n${data.exampleOutput}\n\`\`\`\n**Explanation:**\n${data.exampleExplanation || 'N/A'}`,
            constraints: data.constraints,
            explanation: data.exampleExplanation,
            visualization: "",
            likes: 0,
            dislikes: 0,
            createdBy: 'AI',
            createdAt: Date.now()
        };
    } catch (error) {
        console.error("Problem Generation Error:", error);
        return null;
    }
};

export const regenerateProblemPart = async (contextProblem: any, fieldToRegenerate: string, additionalInstructions: string = ""): Promise<string | null> => {
    const prompt = `
    You are editing a coding problem. The current details are:
    Title: ${contextProblem.title}
    Description: ${contextProblem.description}
    Constraints: ${contextProblem.constraints}
    
    User Request: Please completely rewrite and improve the "${fieldToRegenerate}".
    ${additionalInstructions}
    
    Return ONLY the raw content for the new "${fieldToRegenerate}". Do not include conversational text.
    `;

    try {
        const response = await withRetry<GenerateContentResponse>(() => ai.models.generateContent({
            model: MODEL_BASIC,
            contents: prompt
        }));
        return cleanCodeBlock(response.text || "");
    } catch (e) {
        return null;
    }
};

// Verify if solution matches test cases (Simulated Judge)
export const verifyTestCasesWithAI = async (solution: string, testCases: TestCase[], language: string = 'python'): Promise<{ valid: boolean, report: string }> => {
    const prompt = `
    Act as a strict Code Judge.
    Analyze this Solution Code written in ${language}:
    ${solution}
    
    Verify it against these Test Cases:
    ${JSON.stringify(testCases)}
    
    Determine if the solution correctly produces the expected outputs for the inputs.
    Return JSON: { "valid": boolean, "report": "Detailed verification report." }
    `;

    const response = await withRetry<GenerateContentResponse>(() => ai.models.generateContent({
        model: MODEL_BASIC, // Reverting to Flash for reliability
        contents: prompt,
        config: { responseMimeType: "application/json" }
    }));

    return JSON.parse(response.text || "");
};

export const generateProblemVisualization = async (problemDesc: string): Promise<string> => {
    const prompt = `
    Create a valid Mermaid.js diagram definition (graph TD, sequenceDiagram) to visualize this problem:
    "${problemDesc}"
    Return ONLY the mermaid code string.
    `;
    const response = await withRetry<GenerateContentResponse>(() => ai.models.generateContent({ model: MODEL_BASIC, contents: prompt }));
    return cleanCodeBlock(response.text || "");
};

// Admin Chat
export const chatWithAdminAssistant = async (history: ChatMessage[], message: string, audioBase64?: string) => {
    // If audio is present, use Flash (multimodal). If text only, Flash Lite is sufficient.
    const modelToUse = audioBase64 ? MODEL_BASIC : MODEL_FAST;

    const chat = ai.chats.create({
        model: modelToUse,
        config: { systemInstruction: "You are the Admin Intelligence Assistant. Help analyze logs, suggest content strategies, and debug issues." },
        history: history.map(h => ({ role: h.role, parts: [{ text: h.text }] }))
    });

    const parts: any[] = [];
    if (audioBase64) {
        parts.push({ inlineData: { mimeType: 'audio/webm', data: audioBase64 } });
        // Include a prompt with audio if message is empty
        if (message) parts.push({ text: message });
        else parts.push({ text: "Please process this audio input." });
    } else {
        parts.push({ text: message });
    }

    const res = await withRetry<GenerateContentResponse>(() => chat.sendMessage({ message: parts }));
    return res.text || "";
};

// --- 10. Exa Search Summarization ---
export const generateSearchQuery = async (userPrompt: string, attachments: Attachment[]) => {
    const parts: any[] = [];
    if (attachments && attachments.length > 0) {
        attachments.forEach(att => {
            if (att.data) parts.push({ inlineData: { mimeType: att.mimeType, data: att.data } });
        });
    }
    parts.push({
        text: `
    Based on the attached file(s) and the user's prompt: "${userPrompt}", 
    generate a concise and effective web search query to find relevant information. 
    Return ONLY the search query text, nothing else.
    ` });

    const res = await withRetry<GenerateContentResponse>(() => ai.models.generateContent({
        model: MODEL_BASIC,
        contents: { parts }
    }));

    return res.text?.trim() || userPrompt;
};

export const summarizeSearchResults = async (query: string, searchResults: any[], attachments: Attachment[] = []) => {
    const parts: any[] = [];

    // Add attachments context if available
    if (attachments && attachments.length > 0) {
        attachments.forEach(att => {
            if (att.data) parts.push({ inlineData: { mimeType: att.mimeType, data: att.data } });
        });
        parts.push({ text: "Context from attached files above." });
    }

    const prompt = `
    You are a professional Web Search Summary Provider.
    
    User Query: "${query}"

    Here are the search results retrieved from the web:
    ${JSON.stringify(searchResults.map(r => ({ title: r.title, url: r.url, snippet: r.text?.slice(0, 500) })), null, 2)}

    **INSTRUCTIONS:**
    1. Synthesize a comprehensive answer to the user's query based **strictly** on the provided search results and the attached file context (if any).
    2. **CITE YOUR SOURCES**: When you use information from a search result, you MUST append a citation in the format [Title](URL).
    3. If the search results do not contain the answer, state that clearly.
    4. Do not make up information.
    
    Provide a well-structured markdown response.
    `;

    parts.push({ text: prompt });

    const res = await withRetry<GenerateContentResponse>(() => ai.models.generateContent({
        model: MODEL_FAST,
        contents: { parts }
    }));

    return res.text || "Failed to summarize results.";
};
