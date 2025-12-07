
import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import Editor from "@monaco-editor/react";
import {
    Code, Terminal, Play, ChevronLeft, Send, Loader2,
    Trophy, Swords, Eye, Volume2, ArrowLeft, Filter, CheckCircle2, XCircle, ArrowRight, ChevronDown
} from 'lucide-react';
import { analyzeCodeExecution, generateSpeechBase64, verifyTestCasesWithAI, analyzeCode } from '../services/gemini';
import { CodingProblem } from '../types';
import { getProblems } from '../services/problemService';
import MarkdownRenderer from './MarkdownRenderer';

interface CodeForgeProps {
    onBack: () => void;
}

const LANGUAGE_OPTIONS = [
    { label: 'JavaScript', value: 'javascript' },
    { label: 'Python', value: 'python' },
    { label: 'Java', value: 'java' },
    { label: 'C++', value: 'cpp' },
    { label: 'C', value: 'c' },
];

export const CodeForge: React.FC<CodeForgeProps> = ({ onBack }) => {
    const [view, setView] = useState<'LIST' | 'SOLVE'>('LIST');
    const [activeProblem, setActiveProblem] = useState<CodingProblem | null>(null);

    // Data State
    const [problems, setProblems] = useState<CodingProblem[]>([]);
    const [loadingProblems, setLoadingProblems] = useState(true);
    const [difficultyFilter, setDifficultyFilter] = useState<string>('All');

    // SOLVE STATE
    const [language, setLanguage] = useState('javascript');
    const [code, setCode] = useState('');
    const [activeTab, setActiveTab] = useState<'description' | 'console' | 'visualize'>('description');
    const [consoleOutput, setConsoleOutput] = useState<string>('');
    const [isExecuting, setIsExecuting] = useState(false);

    // AI State
    const [visualization, setVisualization] = useState('');
    const [isVisualizing, setIsVisualizing] = useState(false);
    const [isPlayingAudio, setIsPlayingAudio] = useState(false);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    // Battle Mode
    const [isBattleMode, setIsBattleMode] = useState(false);
    const [opponentProgress, setOpponentProgress] = useState(0);

    // Chat/Coach
    const [chatOpen, setChatOpen] = useState(false);
    const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'model', text: string }[]>([]);
    const [chatInput, setChatInput] = useState('');
    const [chatLoading, setChatLoading] = useState(false);

    // Load Problems from API
    useEffect(() => {
        const loadProblems = async () => {
            try {
                const fetchedProblems = await getProblems();
                setProblems(fetchedProblems);
            } catch (e) {
                console.error("Failed to load problems", e);
                setProblems([]);
            } finally {
                setLoadingProblems(false);
            }
        };

        loadProblems();
    }, []);

    // Update code when language changes
    useEffect(() => {
        if (activeProblem) {
            const skeleton = activeProblem.codeSkeletons?.[language as keyof typeof activeProblem.codeSkeletons] || activeProblem.starterCode || '// No starter code available for this language.';
            setCode(skeleton);
        }
    }, [language, activeProblem]);

    // Battle Logic
    useEffect(() => {
        let interval: any;
        if (isBattleMode && view === 'SOLVE') {
            interval = setInterval(() => {
                setOpponentProgress(prev => {
                    if (prev >= 95) return prev;
                    return prev + Math.random() * 2;
                });
            }, 2000);
        } else {
            setOpponentProgress(0);
        }
        return () => clearInterval(interval);
    }, [isBattleMode, view]);

    const handleSelectProblem = (p: CodingProblem, battle: boolean = false) => {
        setActiveProblem(p);
        setLanguage('javascript'); // Reset to default
        // Code will be set by useEffect
        setIsBattleMode(battle);
        setView('SOLVE');
        setActiveTab('description');
        setConsoleOutput('');
        setVisualization('');
        setChatMessages([{ role: 'model', text: `Hi! I'm your AI Coach. I can give you hints for "${p.title}".` }]);
    };

    const handleRun = async () => {
        if (!activeProblem) return;
        setActiveTab('console');
        setIsExecuting(true);
        setConsoleOutput(`Compiling ${language}...\nRunning against test cases...\n`);

        try {
            // Use AI to verify (Mocking a backend judge)
            const result = await verifyTestCasesWithAI(code, activeProblem.testCases, language);

            let output = `Status: ${result.valid ? 'ACCEPTED' : 'WRONG ANSWER'}\n\n`;
            output += result.report;
            setConsoleOutput(output);

            if (result.valid && isBattleMode) {
                alert("You beat the opponent! +50 XP");
                setIsBattleMode(false);
            }
        } catch (e) {
            setConsoleOutput(`Runtime Error: ${(e as Error).message}`);
        } finally {
            setIsExecuting(false);
        }
    };

    const handleVisualize = async () => {
        if (!code.trim()) return;
        setActiveTab('visualize');
        setIsVisualizing(true);

        try {
            const trace = await analyzeCodeExecution({ language: language, code });
            setVisualization(trace);
        } catch (e) {
            setVisualization("Failed to generate trace.");
        } finally {
            setIsVisualizing(false);
        }
    };

    const handlePlayAudio = async () => {
        if (!visualization) return;
        setIsPlayingAudio(true);
        try {
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current = null;
            }
            const b64 = await generateSpeechBase64(visualization);
            if (b64) {
                const audio = new Audio(`data:audio/wav;base64,${b64}`);
                audioRef.current = audio;
                audio.play();
                audio.onended = () => setIsPlayingAudio(false);
            }
        } catch (e) {
            console.error(e);
            setIsPlayingAudio(false);
        }
    };

    const handleChatSend = async () => {
        if (!chatInput.trim() || !activeProblem) return;
        const msg = chatInput;
        setChatInput('');
        setChatMessages(prev => [...prev, { role: 'user', text: msg }]);
        setChatLoading(true);
        try {
            const hist = chatMessages.map(m => ({ role: m.role, text: m.text }));
            const res = await analyzeCode(activeProblem.title, activeProblem.description, code, msg, hist);
            setChatMessages(prev => [...prev, { role: 'model', text: res || "Error." }]);
        } catch (e) {
            setChatMessages(prev => [...prev, { role: 'model', text: "Connection failed." }]);
        } finally {
            setChatLoading(false);
        }
    };

    const filteredProblems = problems.filter(p =>
        difficultyFilter === 'All' ? true : p.difficulty === difficultyFilter
    );

    if (view === 'LIST') {
        return (
            <div className="h-screen bg-[#0f172a] text-slate-300 flex flex-col font-sans overflow-hidden">
                {/* Header */}
                <div className="h-16 border-b border-slate-700 bg-[#1e293b] flex items-center justify-between px-4 md:px-6 shrink-0">
                    <div className="flex items-center gap-4">
                        <button onClick={onBack} className="p-2 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white"><ChevronLeft /></button>
                        <h1 className="text-lg md:text-xl font-bold text-white flex items-center gap-2"><Code className="text-emerald-500" /> CodeZenix <span className="text-slate-500 font-normal hidden sm:inline">Arena</span></h1>
                    </div>
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2 bg-slate-800 px-3 py-1.5 rounded-full border border-slate-700">
                            <Trophy size={14} className="text-yellow-500" /> <span className="text-xs font-bold text-white">Rank #42</span>
                        </div>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 md:p-8 w-full">
                    <div className="max-w-6xl mx-auto">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-6 gap-4">
                            <div>
                                <h2 className="text-2xl md:text-3xl font-bold text-white mb-2">Problem Set</h2>
                                <p className="text-slate-400 text-sm md:text-base">Master algorithms through practice and battle. {problems.length} problems available.</p>
                            </div>
                            <div className="flex gap-2">
                                <div className="flex items-center gap-2 bg-slate-800 p-1 rounded-lg border border-slate-700">
                                    <Filter size={16} className="ml-2 text-slate-400" />
                                    {['All', 'Easy', 'Medium', 'Hard'].map(level => (
                                        <button
                                            key={level}
                                            onClick={() => setDifficultyFilter(level)}
                                            className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${difficultyFilter === level
                                                ? 'bg-slate-600 text-white shadow-sm'
                                                : 'text-slate-400 hover:text-white hover:bg-slate-700'
                                                }`}
                                        >
                                            {level}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="bg-[#1e293b] rounded-2xl border border-slate-700 overflow-hidden min-h-[400px]">
                            {loadingProblems ? (
                                <div className="flex flex-col items-center justify-center h-64 text-slate-500">
                                    <Loader2 className="animate-spin mb-2" size={32} />
                                    <p>Loading problems...</p>
                                </div>
                            ) : filteredProblems.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-64 text-slate-500">
                                    <Code className="mb-2 opacity-20" size={48} />
                                    <p>{problems.length === 0 ? "No problems available. Ask an Admin to generate some!" : `No problems found for filter "${difficultyFilter}".`}</p>
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-sm">
                                        <thead className="bg-slate-800/50 text-slate-400 uppercase text-xs font-bold border-b border-slate-700">
                                            <tr>
                                                <th className="p-4 w-12">Status</th>
                                                <th className="p-4">Title</th>
                                                <th className="p-4 hidden sm:table-cell">Difficulty</th>
                                                <th className="p-4 hidden md:table-cell">Tags</th>
                                                <th className="p-4 text-right">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-700">
                                            {filteredProblems.map(p => (
                                                <tr key={p.id} className="hover:bg-slate-800/50 transition-colors group">
                                                    <td className="p-4"><CheckCircle2 size={18} className="text-slate-600" /></td>
                                                    <td className="p-4 font-medium text-white group-hover:text-emerald-400 transition-colors">
                                                        {p.title}
                                                        <div className="sm:hidden mt-1 flex gap-2">
                                                            <span className={`text-[10px] ${p.difficulty === 'Easy' ? 'text-emerald-400' : p.difficulty === 'Medium' ? 'text-yellow-400' : 'text-red-400'}`}>{p.difficulty}</span>
                                                        </div>
                                                    </td>
                                                    <td className="p-4 hidden sm:table-cell">
                                                        <span className={`px-2 py-1 rounded text-xs font-bold border ${p.difficulty === 'Easy' ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10' :
                                                            p.difficulty === 'Medium' ? 'text-yellow-400 border-yellow-500/30 bg-yellow-500/10' :
                                                                'text-red-400 border-red-500/30 bg-red-500/10'
                                                            }`}>
                                                            {p.difficulty}
                                                        </span>
                                                    </td>
                                                    <td className="p-4 text-slate-400 text-xs hidden md:table-cell">
                                                        {p.tags.slice(0, 3).map(t => <span key={t} className="bg-slate-800 px-2 py-1 rounded mr-1">{t}</span>)}
                                                    </td>
                                                    <td className="p-4 text-right flex justify-end gap-2">
                                                        <button onClick={() => handleSelectProblem(p, false)} className="px-4 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold">Solve</button>
                                                        <button onClick={() => handleSelectProblem(p, true)} className="px-4 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-500/30 text-xs font-bold flex items-center gap-1"><Swords size={12} /> Battle</button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // SOLVE VIEW
    return (
        <div className="h-screen flex flex-col bg-[#0f172a] text-slate-300 font-sans overflow-hidden">
            {/* Battle Banner */}
            {isBattleMode && (
                <div className="bg-red-900/40 border-b border-red-500/20 px-6 py-2 flex items-center justify-between animate-in slide-in-from-top shrink-0">
                    <div className="flex items-center gap-2 text-red-400 font-bold text-sm">
                        <Swords size={16} className="animate-pulse" /> <span className="hidden sm:inline">BATTLE MODE</span>
                    </div>
                    <div className="flex items-center gap-4 w-1/3">
                        <div className="flex-1">
                            <div className="flex justify-between text-[10px] uppercase font-bold text-red-300 mb-1">
                                <span>Bot</span>
                                <span>{opponentProgress.toFixed(0)}%</span>
                            </div>
                            <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                <div className="h-full bg-red-500 transition-all duration-1000" style={{ width: `${opponentProgress}%` }}></div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* IDE Header */}
            <div className="h-14 bg-[#1e293b] border-b border-slate-700 flex items-center justify-between px-4 z-20 shrink-0">
                <div className="flex items-center gap-3 overflow-hidden">
                    <button onClick={() => setView('LIST')} className="flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-white transition-colors shrink-0">
                        <ArrowLeft size={16} /> <span className="hidden sm:inline">List</span>
                    </button>
                    <h1 className="font-bold text-white text-sm truncate max-w-[150px] sm:max-w-xs">{activeProblem?.title}</h1>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <div className="relative group">
                        <select
                            value={language}
                            onChange={(e) => setLanguage(e.target.value)}
                            className="appearance-none bg-slate-800 border border-slate-700 text-white text-xs font-bold rounded-lg px-3 py-1.5 pr-8 focus:outline-none focus:border-indigo-500 cursor-pointer"
                        >
                            {LANGUAGE_OPTIONS.map(opt => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                        </select>
                        <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400" />
                    </div>

                    <button onClick={handleVisualize} disabled={isVisualizing} className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-purple-500/10 text-purple-400 border border-purple-500/20 rounded-lg text-xs font-bold hover:bg-purple-500/20 transition-colors">
                        {isVisualizing ? <Loader2 size={14} className="animate-spin" /> : <Eye size={14} />} Viz
                    </button>
                    <button onClick={handleRun} disabled={isExecuting} className="flex items-center gap-2 px-3 py-1.5 bg-slate-700 text-white rounded-lg text-xs font-bold hover:bg-slate-600 transition-colors">
                        {isExecuting ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />} Run
                    </button>
                    <button onClick={handleRun} disabled={isExecuting} className="flex items-center gap-2 px-4 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-900/20">
                        <Send size={14} /> Submit
                    </button>
                </div>
            </div>

            <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
                {/* LEFT: Problem Info & Tools (Top on Mobile) */}
                <div className="w-full md:w-1/2 h-1/2 md:h-full flex flex-col border-b md:border-b-0 md:border-r border-slate-700 bg-[#0f172a]">
                    <div className="h-10 flex border-b border-slate-700 bg-[#1e293b] shrink-0 overflow-x-auto no-scrollbar">
                        <button onClick={() => setActiveTab('description')} className={`px-4 md:px-6 text-xs font-bold uppercase tracking-wider transition-colors border-b-2 whitespace-nowrap ${activeTab === 'description' ? 'border-emerald-500 text-white bg-slate-800' : 'border-transparent text-slate-500 hover:text-slate-300'}`}>Description</button>
                        <button onClick={() => setActiveTab('console')} className={`px-4 md:px-6 text-xs font-bold uppercase tracking-wider transition-colors border-b-2 whitespace-nowrap ${activeTab === 'console' ? 'border-emerald-500 text-white bg-slate-800' : 'border-transparent text-slate-500 hover:text-slate-300'}`}>Console</button>
                        <button onClick={() => setActiveTab('visualize')} className={`px-4 md:px-6 text-xs font-bold uppercase tracking-wider transition-colors border-b-2 whitespace-nowrap ${activeTab === 'visualize' ? 'border-purple-500 text-white bg-slate-800' : 'border-transparent text-slate-500 hover:text-slate-300'}`}>Visualize</button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 md:p-6 custom-scrollbar">
                        {activeTab === 'description' && activeProblem && (
                            <div className="space-y-6 animate-in fade-in pb-10">
                                <div>
                                    <h2 className="text-xl md:text-2xl font-bold text-white mb-2">{activeProblem.title}</h2>
                                    <div className="flex gap-2 flex-wrap">
                                        <span className={`px-2 py-0.5 rounded border text-xs font-bold ${activeProblem.difficulty === 'Easy' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' :
                                            activeProblem.difficulty === 'Medium' ? 'border-yellow-500/30 bg-yellow-500/10 text-yellow-400' :
                                                'border-red-500/30 bg-red-500/10 text-red-400'
                                            }`}>{activeProblem.difficulty}</span>
                                        {activeProblem.tags.map(t => <span key={t} className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 text-xs">{t}</span>)}
                                    </div>
                                </div>

                                <div className="prose prose-invert prose-sm max-w-none text-slate-300">
                                    <ReactMarkdown>{activeProblem.description}</ReactMarkdown>
                                </div>

                                <div className="bg-[#1e293b] p-4 rounded-xl border border-slate-700">
                                    <h3 className="text-sm font-bold text-white mb-2">Example</h3>
                                    <pre className="font-mono text-xs text-slate-400 bg-black/30 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap">{activeProblem.example}</pre>
                                </div>

                                <div>
                                    <h3 className="text-sm font-bold text-white mb-2">Constraints</h3>
                                    <pre className="font-mono text-xs text-slate-400 whitespace-pre-wrap">{activeProblem.constraints}</pre>
                                </div>
                            </div>
                        )}

                        {activeTab === 'console' && (
                            <div className="h-full flex flex-col font-mono text-xs">
                                {consoleOutput ? (
                                    <pre className={`whitespace-pre-wrap ${consoleOutput.includes('ACCEPTED') ? 'text-emerald-400' : 'text-red-400'}`}>{consoleOutput}</pre>
                                ) : (
                                    <div className="flex-1 flex items-center justify-center text-slate-500">Run code to see output...</div>
                                )}
                            </div>
                        )}

                        {activeTab === 'visualize' && (
                            <div className="h-full flex flex-col gap-4">
                                <div className="flex justify-between items-center">
                                    <h3 className="text-sm font-bold text-purple-400">Execution Trace</h3>
                                    <button onClick={handlePlayAudio} disabled={!visualization} className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-purple-400 disabled:opacity-50">
                                        {isPlayingAudio ? <Volume2 size={16} className="animate-pulse" /> : <Play size={16} />}
                                    </button>
                                </div>
                                {isVisualizing ? (
                                    <div className="flex-1 flex flex-col items-center justify-center gap-2 text-slate-500">
                                        <Loader2 size={24} className="animate-spin text-purple-500" />
                                        <p>Tracing execution flow...</p>
                                    </div>
                                ) : visualization ? (
                                    <div className="flex-1 bg-[#1e293b] rounded-xl p-4 border border-slate-700 overflow-y-auto font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-300">
                                        {visualization}
                                    </div>
                                ) : (
                                    <div className="flex-1 flex items-center justify-center text-slate-500">Click "Visualize" to see step-by-step logic.</div>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {/* RIGHT: Monaco Editor (Bottom on Mobile) */}
                <div className="w-full md:w-1/2 h-1/2 md:h-full flex flex-col bg-[#1e1e1e]">
                    <div className="flex-1 relative">
                        <Editor
                            height="100%"
                            defaultLanguage="javascript"
                            language={language === 'c' ? 'c' : language === 'cpp' ? 'cpp' : language} // Map custom values to Monaco
                            theme="vs-dark"
                            value={code}
                            onChange={(val) => setCode(val || '')}
                            options={{
                                minimap: { enabled: false },
                                fontSize: 14,
                                fontFamily: "'JetBrains Mono', monospace",
                                scrollBeyondLastLine: false,
                                automaticLayout: true,
                                wordWrap: 'on'
                            }}
                        />

                        {/* Floating Chat Button */}
                        <button
                            onClick={() => setChatOpen(!chatOpen)}
                            className="absolute bottom-6 right-6 p-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full shadow-lg transition-transform hover:scale-110 z-10"
                        >
                            <Terminal size={20} />
                        </button>

                        {/* Chat Overlay */}
                        {chatOpen && (
                            <div className="absolute bottom-20 right-6 w-72 md:w-80 h-80 md:h-96 bg-[#1e293b] border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 z-20">
                                <div className="p-3 bg-indigo-900/30 border-b border-indigo-500/20 flex justify-between items-center shrink-0">
                                    <span className="text-xs font-bold text-indigo-300">AI Coach</span>
                                    <button onClick={() => setChatOpen(false)} className="text-slate-400 hover:text-white"><XCircle size={16} /></button>
                                </div>
                                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                                    {chatMessages.map((m, i) => (
                                        <div key={i} className={`p-2 rounded-lg text-xs max-w-[85%] ${m.role === 'user' ? 'ml-auto bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300'}`}>
                                            {m.role === 'user' ? (
                                                <div className="prose prose-invert max-w-none text-inherit break-words whitespace-pre-wrap">{m.text}</div>
                                            ) : (
                                                <MarkdownRenderer content={m.text} />
                                            )}
                                        </div>
                                    ))}
                                    {chatLoading && <div className="text-xs text-slate-500 flex gap-1 items-center pl-2"><Loader2 size={10} className="animate-spin" /> Thinking...</div>}
                                </div>
                                <div className="p-2 border-t border-slate-700 flex gap-2 shrink-0">
                                    <input
                                        value={chatInput}
                                        onChange={(e) => setChatInput(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && handleChatSend()}
                                        placeholder="Ask for help..."
                                        className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                                    />
                                    <button onClick={handleChatSend} className="p-1.5 bg-indigo-600 text-white rounded-lg"><ArrowRight size={14} /></button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
