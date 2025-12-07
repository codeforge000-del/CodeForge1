
import React, { useState, useRef, useEffect } from 'react';
import { Send, Mic, Loader2, WifiOff, StopCircle, Sparkles, Bot, X, MicOff } from 'lucide-react';
import MarkdownRenderer from './MarkdownRenderer';
import { chatWithAdminAssistant } from '../services/gemini';
import { ChatMessage } from '../types';
import { logAiInteraction } from '../services/aiLogService';

interface DashboardCompanionProps {
    userId: string;
    role: 'admin' | 'teacher';
    contextData: string; // JSON string of dashboard stats/state
}

export const DashboardCompanion: React.FC<DashboardCompanionProps> = ({ userId, role, contextData }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [mode, setMode] = useState<'text' | 'voice'>('text');
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    
    // Voice State (Now using MediaRecorder)
    const [isRecording, setIsRecording] = useState(false);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [voiceError, setVoiceError] = useState('');
    
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);
    const synthRef = useRef<SpeechSynthesis>(window.speechSynthesis);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        // Load persistent history for this session
        const saved = sessionStorage.getItem(`companion_history_${role}`);
        if (saved) {
            setMessages(JSON.parse(saved));
        } else {
            setMessages([{
                id: 'init',
                role: 'model',
                text: `Hello! I'm your ${role === 'admin' ? 'Admin' : 'Teaching'} Assistant. I can analyze your dashboard or answer questions.`,
                timestamp: Date.now()
            }]);
        }
    }, [role]);

    useEffect(() => {
        if (messages.length > 0) {
            sessionStorage.setItem(`companion_history_${role}`, JSON.stringify(messages));
        }
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, role, isOpen]);

    const handleSend = async (textOverride?: string, audioBase64?: string) => {
        const textToSend = textOverride || input;
        
        // Allow empty text if audio is present
        if (!textToSend.trim() && !audioBase64) return;

        const userMsg: ChatMessage = {
            id: Date.now().toString(),
            role: 'user',
            text: textToSend || (audioBase64 ? '🎤 Voice Input' : ''),
            timestamp: Date.now()
        };

        setMessages(prev => [...prev, userMsg]);
        setInput('');
        setLoading(true);

        try {
            // Include context in the prompt invisibly
            const prompt = `
            [Context: User is a ${role}. Current Dashboard Data: ${contextData}]
            User Query: ${textToSend}
            
            Answer concisely and helpfully based on the context provided.
            `;
            
            const historyForModel = messages.map(m => ({ id: m.id, role: m.role, text: m.text, timestamp: m.timestamp }));
            
            // Pass audio if available
            const responseText = await chatWithAdminAssistant(historyForModel, prompt, audioBase64);
            
            const botMsg: ChatMessage = {
                id: (Date.now() + 1).toString(),
                role: 'model',
                text: responseText,
                timestamp: Date.now()
            };

            setMessages(prev => [...prev, botMsg]);
            
            // Log to Database
            logAiInteraction(userId, 'Dashboard Companion', mode === 'voice' ? 'voice' : 'text', textToSend || 'Audio', responseText);

            if (mode === 'voice') {
                speak(responseText);
            }

        } catch (e) {
            console.error(e);
            setMessages(prev => [...prev, { id: Date.now().toString(), role: 'model', text: "I encountered an error processing that.", timestamp: Date.now() }]);
        } finally {
            setLoading(false);
        }
    };

    // Voice Logic (MediaRecorder - Robust)
    const toggleListening = async () => {
        setVoiceError('');
        if (isRecording) {
            // STOP Recording
            mediaRecorderRef.current?.stop();
            setIsRecording(false);
        } else {
            // START Recording
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                const mediaRecorder = new MediaRecorder(stream);
                mediaRecorderRef.current = mediaRecorder;
                audioChunksRef.current = [];

                mediaRecorder.ondataavailable = (event) => {
                    audioChunksRef.current.push(event.data);
                };

                mediaRecorder.onstop = () => {
                    const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
                    // Convert to base64
                    const reader = new FileReader();
                    reader.readAsDataURL(audioBlob);
                    reader.onloadend = () => {
                        const base64String = (reader.result as string).split(',')[1];
                        handleSend(undefined, base64String); // Send audio directly
                        
                        // Stop tracks
                        stream.getTracks().forEach(track => track.stop());
                    };
                };

                mediaRecorder.start();
                setIsRecording(true);
            } catch (err) {
                console.error("Microphone Access Error:", err);
                setVoiceError("Mic Access Denied.");
            }
        }
    };

    const speak = (text: string) => {
        if (synthRef.current.speaking) synthRef.current.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        
        // Try to find a good voice
        const voices = synthRef.current.getVoices();
        const preferredVoice = voices.find(v => v.name.includes('Google') && v.lang.startsWith('en')) || 
                               voices.find(v => v.lang.startsWith('en'));
        if (preferredVoice) utter.voice = preferredVoice;

        utter.onstart = () => setIsSpeaking(true);
        utter.onend = () => setIsSpeaking(false);
        utter.onerror = () => setIsSpeaking(false);
        synthRef.current.speak(utter);
    };

    const stopSpeaking = () => {
        if (synthRef.current.speaking) synthRef.current.cancel();
        setIsSpeaking(false);
    };

    const analyzeNow = () => {
        handleSend("Analyze the current dashboard state and summarize key metrics or alerts.");
    };

    if (!isOpen) {
        return (
            <button 
                onClick={() => setIsOpen(true)}
                className="fixed bottom-6 right-6 md:bottom-8 md:right-8 w-14 h-14 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full shadow-2xl flex items-center justify-center z-50 transition-transform hover:scale-110 animate-bounce"
            >
                <Sparkles size={24} />
            </button>
        );
    }

    return (
        <div className="fixed bottom-4 right-4 md:bottom-8 md:right-8 w-[calc(100vw-2rem)] md:w-96 h-[500px] max-h-[80vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden animate-in slide-in-from-bottom-10">
            {/* Header */}
            <div className="p-4 bg-indigo-600 text-white flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2 font-bold">
                    <Bot size={20} /> AI Companion
                </div>
                <div className="flex items-center gap-2">
                     <button onClick={() => setMode(mode === 'text' ? 'voice' : 'text')} className="p-1.5 hover:bg-white/20 rounded-lg text-xs font-medium uppercase border border-white/20">
                         {mode} Mode
                     </button>
                    <button onClick={() => setIsOpen(false)} className="p-1 hover:bg-white/20 rounded-full"><X size={18}/></button>
                </div>
            </div>

            {/* Chat Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50 dark:bg-slate-950 min-h-0">
                {messages.map(m => (
                    <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`p-3 rounded-xl text-sm max-w-[85%] ${m.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 shadow-sm border border-slate-200 dark:border-slate-700'}`}>
                            {m.role === 'user' ? (
                                <div className="prose prose-invert max-w-none text-inherit break-words whitespace-pre-wrap">{m.text}</div>
                            ) : (
                                <MarkdownRenderer content={m.text} />
                            )}
                        </div>
                    </div>
                ))}
                {loading && <div className="text-slate-400 text-xs flex items-center gap-2"><Loader2 className="animate-spin" size={12}/> Processing...</div>}
                <div ref={messagesEndRef} />
            </div>

            {/* Controls */}
            <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
                {mode === 'voice' ? (
                    <div className="flex flex-col items-center gap-4 py-4">
                        <div className="text-sm text-slate-500 font-medium h-5">
                            {voiceError ? (
                                <span className="text-red-500 flex items-center gap-2 animate-pulse"><WifiOff size={14}/> {voiceError}</span>
                            ) : isRecording ? (
                                <span className="animate-pulse text-red-500 flex items-center gap-2">Recording... Tap to Stop</span>
                            ) : isSpeaking ? (
                                <span className="text-green-500 flex items-center gap-2">Speaking... <button onClick={stopSpeaking}><StopCircle size={14}/></button></span>
                            ) : (
                                'Tap to Record'
                            )}
                        </div>
                        
                        <div className="relative">
                            {isRecording && (
                                <div className="absolute inset-0 bg-red-500 rounded-full animate-ping opacity-20"></div>
                            )}
                            <button 
                                onClick={toggleListening}
                                className={`relative z-10 p-6 rounded-full transition-all duration-300 ${isRecording ? 'bg-red-500 shadow-lg shadow-red-500/50 scale-110' : voiceError ? 'bg-slate-700' : 'bg-indigo-600 shadow-lg hover:scale-105'}`}
                            >
                                {isRecording ? <MicOff size={32} className="text-white"/> : <Mic size={32} className="text-white"/>}
                            </button>
                        </div>

                        <button onClick={analyzeNow} className="text-xs text-indigo-500 hover:underline">Analyze Dashboard</button>
                    </div>
                ) : (
                    <div className="flex flex-col gap-2">
                        <button onClick={analyzeNow} className="text-xs bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 py-1.5 rounded hover:bg-indigo-100 dark:hover:bg-indigo-900/40 font-medium">✨ Analyze Dashboard</button>
                        <div className="flex gap-2">
                            <input 
                                value={input}
                                onChange={e => setInput(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && handleSend()}
                                placeholder="Ask about analytics..."
                                className="flex-1 bg-slate-100 dark:bg-slate-800 border-none rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none dark:text-white"
                            />
                            <button onClick={() => handleSend()} disabled={!input.trim() || loading} className="p-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50">
                                <Send size={18}/>
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
