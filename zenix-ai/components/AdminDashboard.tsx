
import React, { useState, useEffect, useRef } from 'react';
import {
    Shield, Users, Code, Plus, Trash2, Search, ChevronLeft,
    Activity, Layers, Bot, Menu, Sparkles, RefreshCw, AlertTriangle, PlayCircle, Loader2, CheckCircle2, Save, X, Mic, PieChart, BrainCircuit, FileText, Database, Terminal, Eye, Edit2, Zap
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import Editor from "@monaco-editor/react";
import { getAllUsers, getSystemLogs, addSystemLog, resetDatabase } from '../services/authService';
import { UserProfile, CodingProblem, ChatMessage, ActivityLog, Difficulty } from '../types';
import {
    generateFullProblem,
    regenerateProblemPart,
    verifyTestCasesWithAI
} from '../services/gemini';
import { DashboardCompanion } from './DashboardCompanion';
import { createProblem } from '../services/problemService';

interface AdminDashboardProps {
    onBack: () => void;
}

type AdminView = 'overview' | 'library' | 'architect' | 'analytics';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onBack }) => {
    const [activeView, setActiveView] = useState<AdminView>('overview');
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const [users, setUsers] = useState<UserProfile[]>([]);
    const [problems, setProblems] = useState<CodingProblem[]>([]);
    const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);

    // Architect State
    const [mode, setMode] = useState<'manual' | 'ai'>('ai');
    const [topic, setTopic] = useState('');
    const [genLoading, setGenLoading] = useState(false);
    const [genError, setGenError] = useState('');
    const [verifying, setVerifying] = useState(false);
    const [verificationResult, setVerificationResult] = useState<{ valid: boolean, report: string } | null>(null);
    const [showPreview, setShowPreview] = useState(false);

    // Form State (for both Manual and AI generated)
    const [problemForm, setProblemForm] = useState<Partial<CodingProblem>>({
        title: '',
        difficulty: 'Medium',
        description: '',
        constraints: '',
        example: '',
        starterCode: '',
        testCases: [],
        tags: [],
        referenceSolutions: { python: '' },
        codeSkeletons: { javascript: '', python: '', java: '', cpp: '', c: '' },
        driverCodes: { javascript: '', python: '', java: '', cpp: '', c: '' }
    });
    const [activeCodeTab, setActiveCodeTab] = useState('javascript');
    const [regeneratingField, setRegeneratingField] = useState<string | null>(null);

    // Helper to refresh activity logs
    const refreshActivityLogs = async () => {
        const logs = await getSystemLogs();
        setActivityLogs(logs);
    };

    useEffect(() => {
        const loadData = async () => {
            try {
                // Load users from API
                const allUsers = await getAllUsers();
                setUsers(allUsers);

                // Load problems from API
                const { getProblems } = await import('../services/problemService');
                const apiProblems = await getProblems();
                setProblems(apiProblems);

                // Load activity logs from API
                const logs = await getSystemLogs();
                setActivityLogs(logs);
            } catch (error) {
                console.error('Failed to load admin data:', error);
            }
        };
        loadData();
    }, []);

    // --- Typing Effect Helper ---
    const streamTextToField = (field: keyof CodingProblem | string, text: string) => {
        let i = 0;
        const interval = setInterval(() => {
            setProblemForm(prev => {
                const currentText = text.slice(0, i + 1);

                if (field === 'referenceSolutions') {
                    return { ...prev, referenceSolutions: { ...prev.referenceSolutions, python: currentText } };
                }
                if (field === 'skeleton') {
                    return { ...prev, codeSkeletons: { ...prev.codeSkeletons, [activeCodeTab]: currentText } };
                }
                if (field === 'driver') {
                    return { ...prev, driverCodes: { ...prev.driverCodes, [activeCodeTab]: currentText } };
                }
                if (field in prev) {
                    return { ...prev, [field]: currentText };
                }
                return prev;
            });
            i += 5; // Chunk size
            if (i > text.length) clearInterval(interval);
        }, 10);
    };

    const handleGenerate = async () => {
        if (!topic && mode === 'ai') return;
        setGenLoading(true);
        setGenError('');
        setVerificationResult(null);

        try {
            const problem = await generateFullProblem(topic, problemForm.difficulty || 'Medium', 5);
            if (problem) {
                setProblemForm(problem);
                addSystemLog('AI Architect', `Generated draft for "${problem.title}"`, 'info');
            } else {
                setGenError('Failed to generate problem. Please try again.');
            }
        } catch (e) {
            setGenError('Generation failed.');
        } finally {
            setGenLoading(false);
            refreshActivityLogs();
        }
    };

    const handleRegeneratePart = async (field: keyof CodingProblem) => {
        if (!problemForm.title) return; // Need context
        setRegeneratingField(field as string);

        const context = {
            title: problemForm.title,
            description: problemForm.description,
            constraints: problemForm.constraints
        };

        const newText = await regenerateProblemPart(context, field as string);

        if (newText) {
            streamTextToField(field, newText);
        }
        setRegeneratingField(null);
    };

    const handleRegenerateTestCases = async () => {
        if (!problemForm.title) return;
        setRegeneratingField('testCases');
        const instruction = "Return strictly a valid JSON array of objects with 'input' and 'expectedOutput' string properties. No markdown.";
        const context = { title: problemForm.title, description: problemForm.description, constraints: problemForm.constraints };

        const res = await regenerateProblemPart(context, 'Test Cases', instruction);
        if (res) {
            try {
                const json = JSON.parse(res);
                if (Array.isArray(json)) {
                    setProblemForm(prev => ({ ...prev, testCases: json }));
                }
            } catch (e) { console.error("JSON parse error", e); }
        }
        setRegeneratingField(null);
    };

    const handleRegenerateCode = async (type: 'skeleton' | 'driver') => {
        if (!problemForm.title) return;
        setRegeneratingField(type);
        const fieldName = type === 'skeleton' ? `Code Skeleton for ${activeCodeTab}` : `Driver Code for ${activeCodeTab}`;
        const instruction = type === 'skeleton'
            ? "Provide the starter code skeleton that the user sees. Include 'TODO' comments."
            : "Provide the hidden driver code that reads input from STDIN and calls the user's function.";

        const context = { title: problemForm.title, description: problemForm.description, constraints: problemForm.constraints };
        const res = await regenerateProblemPart(context, fieldName, instruction);

        if (res) {
            streamTextToField(type, res);
        }
        setRegeneratingField(null);
    };

    const handleSaveProblem = async () => {
        if (!problemForm.title || !problemForm.description) {
            alert("Title and Description are required.");
            return;
        }

        // Generate slug from title
        const slug = problemForm.slug || problemForm.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

        // Save to database
        try {
            const dbProblem = await createProblem({
                title: problemForm.title,
                slug: slug,
                difficulty: problemForm.difficulty || 'Medium',
                description: problemForm.description,
                constraints: problemForm.constraints || '',
                example: problemForm.example || '',
                starter_code: problemForm.codeSkeletons?.javascript || problemForm.starterCode || '',
                test_cases: problemForm.testCases || [],
                tags: problemForm.tags || [],
                created_by: null // Will be set by backend if user is logged in
            } as any);

            if (dbProblem) {
                // Successfully saved to database
                const newProblem: CodingProblem = {
                    ...problemForm,
                    id: dbProblem.id,
                    slug: slug,
                    createdAt: Date.now(),
                    createdBy: 'Admin',
                    likes: 0,
                    dislikes: 0,
                    tags: problemForm.tags || [],
                    testCases: problemForm.testCases || [],
                    difficulty: problemForm.difficulty || 'Medium',
                    description: problemForm.description || '',
                    example: problemForm.example || '',
                    constraints: problemForm.constraints || '',
                    starterCode: problemForm.codeSkeletons?.javascript || '',
                } as CodingProblem;

                // Update local state
                const updated = [...problems, newProblem];
                setProblems(updated);

                addSystemLog('Problem Created', `Saved "${problemForm.title}" to Database`, 'success');
                refreshActivityLogs();

                // Reset form
                setProblemForm({
                    title: '', difficulty: 'Medium', description: '', constraints: '', example: '', starterCode: '',
                    testCases: [], tags: [], referenceSolutions: { python: '' },
                    codeSkeletons: { javascript: '', python: '', java: '', cpp: '', c: '' },
                    driverCodes: { javascript: '', python: '', java: '', cpp: '', c: '' }
                });
                setTopic('');
                setActiveView('library');
            } else {
                alert("Failed to save problem to database. Please try again.");
            }
        } catch (error) {
            console.error('Failed to save to database:', error);
            alert("Failed to save problem to database. Check console for details.");
        }
    };

    const handleDeleteProblem = async (id: string) => {
        if (confirm("Delete this problem?")) {
            try {
                const { deleteProblem } = await import('../services/problemService');
                const success = await deleteProblem(id);
                if (success) {
                    setProblems(problems.filter(p => p.id !== id));
                    addSystemLog('Problem Deleted', `Deleted problem ID ${id}`, 'warning');
                    refreshActivityLogs();
                } else {
                    alert('Failed to delete problem from database');
                }
            } catch (error) {
                console.error('Delete problem error:', error);
                alert('Failed to delete problem');
            }
        }
    };

    const handleVerify = async () => {
        if (!problemForm.referenceSolutions?.python) return;
        setVerifying(true);
        try {
            const result = await verifyTestCasesWithAI(problemForm.referenceSolutions.python, problemForm.testCases || [], 'python');
            setVerificationResult(result);
            addSystemLog('Verification', `Solution verified: ${result.valid ? 'PASS' : 'FAIL'}`, result.valid ? 'success' : 'warning');
        } catch (e) {
            setGenError("Verification failed.");
        } finally {
            setVerifying(false);
            refreshActivityLogs();
        }
    };

    // Prepare Context for Floating AI
    const dashboardContext = JSON.stringify({
        totalUsers: users.length,
        totalProblems: problems.length,
        recentActivity: activityLogs.slice(0, 5),
        currentView: activeView
    });

    const Sidebar = ({ mobile }: { mobile?: boolean }) => (
        <aside className={`${mobile ? 'flex flex-col h-full w-full' : 'hidden lg:flex w-64 border-r border-slate-800'} bg-slate-900 flex-col z-20 transition-all`}>
            <div className="h-16 flex items-center justify-center lg:justify-start lg:px-6 border-b border-slate-800 shrink-0 gap-2">
                <Shield className="text-red-500" size={24} />
                <span className="text-white font-bold text-lg hidden lg:block">Admin<span className="text-slate-500">Panel</span></span>
                {mobile && <button onClick={() => setMobileMenuOpen(false)} className="ml-auto text-slate-400 p-2"><X size={24} /></button>}
            </div>
            <nav className="flex-1 py-6 space-y-2 px-3 overflow-y-auto">
                {[
                    { id: 'overview', label: 'Command Center', icon: Activity },
                    { id: 'analytics', label: 'User Analytics', icon: PieChart },
                    { id: 'library', label: 'Problem Library', icon: Layers },
                    { id: 'architect', label: 'Problem Architect', icon: BrainCircuit },
                ].map(item => (
                    <button key={item.id} onClick={() => { setActiveView(item.id as AdminView); if (mobile) setMobileMenuOpen(false); }} className={`w-full flex items-center p-3 rounded-xl transition-all ${activeView === item.id ? 'bg-red-600 text-white shadow-lg shadow-red-900/20' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}>
                        <item.icon size={20} className="mr-3" />
                        <span className="font-medium text-sm">{item.label}</span>
                    </button>
                ))}
            </nav>
            <div className="p-4 border-t border-slate-800 shrink-0">
                <button onClick={onBack} className="w-full flex items-center justify-center lg:justify-start p-2 text-slate-500 hover:text-white hover:bg-slate-800 rounded-lg transition-colors">
                    <ChevronLeft size={20} className="lg:mr-2" /><span className="hidden lg:block text-sm">Back to App</span>
                </button>
            </div>
        </aside>
    );

    return (
        <div className="h-screen bg-slate-950 flex font-sans text-slate-300 overflow-hidden relative">
            <Sidebar />
            {mobileMenuOpen && (<div className="fixed inset-0 z-50 lg:hidden flex bg-black/50" onClick={() => setMobileMenuOpen(false)}><div className="w-64 h-full shadow-2xl animate-in slide-in-from-left" onClick={e => e.stopPropagation()}><Sidebar mobile /></div></div>)}

            <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
                <header className="h-16 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-4 lg:px-8 shrink-0">
                    <div className="flex items-center gap-3">
                        <button onClick={() => setMobileMenuOpen(true)} className="lg:hidden p-2 -ml-2 text-slate-400 hover:text-white"><Menu size={24} /></button>
                        <h2 className="text-xl font-bold text-white capitalize">{activeView.replace('_', ' ')}</h2>
                    </div>
                </header>

                <div className="flex-1 overflow-y-auto p-4 lg:p-8 custom-scrollbar bg-slate-950 relative">

                    {activeView === 'overview' && (
                        <div className="space-y-6 animate-in fade-in">
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                <div className="bg-slate-900 p-6 rounded-2xl border border-slate-800 flex items-center gap-4"><div className="p-4 bg-blue-500/10 text-blue-400 rounded-xl"><Users size={24} /></div><div><div className="text-2xl font-bold text-white">{users.length}</div><div className="text-xs text-slate-500 font-bold uppercase">Users</div></div></div>
                                <div className="bg-slate-900 p-6 rounded-2xl border border-slate-800 flex items-center gap-4"><div className="p-4 bg-purple-500/10 text-purple-400 rounded-xl"><Code size={24} /></div><div><div className="text-2xl font-bold text-white">{problems.length}</div><div className="text-xs text-slate-500 font-bold uppercase">Problems</div></div></div>
                            </div>
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                <div className="lg:col-span-2 bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden flex flex-col h-[500px]">
                                    <div className="p-4 border-b border-slate-800 font-bold text-white flex items-center gap-2"><Activity size={16} /> System Logs</div>
                                    <div className="flex-1 overflow-y-auto p-2 space-y-1">{activityLogs.map(log => (<div key={log.id} className="flex gap-3 p-3 hover:bg-white/5 rounded transition-colors text-sm"><span className="text-slate-500 font-mono text-xs">{new Date(log.timestamp).toLocaleTimeString()}</span><span className={`font-bold text-xs uppercase px-2 py-0.5 rounded ${log.type === 'success' ? 'text-green-400 bg-green-900/20' : log.type === 'warning' ? 'text-yellow-400 bg-yellow-900/20' : 'text-blue-400 bg-blue-900/20'}`}>{log.action}</span><span className="text-slate-300">{log.details}</span></div>))}</div>
                                </div>
                                <div className="bg-slate-900 rounded-2xl border border-slate-800 p-6 h-fit"><h3 className="font-bold text-red-400 mb-4 flex items-center gap-2"><AlertTriangle size={18} /> Danger Zone</h3><button onClick={() => { if (confirm("Nuke database?")) resetDatabase(); }} className="w-full py-3 bg-red-900/20 border border-red-500/30 text-red-400 hover:bg-red-900/40 rounded-xl font-bold text-sm flex items-center justify-center gap-2"><Trash2 size={16} /> NUKE DATABASE</button></div>
                            </div>
                        </div>
                    )}

                    {activeView === 'analytics' && (
                        <div className="space-y-6 animate-in fade-in">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="bg-slate-900 p-6 rounded-2xl border border-slate-800">
                                    <h3 className="text-lg font-bold text-white mb-4">Students vs Teachers</h3>
                                    <div className="flex items-center gap-8">
                                        <div className="flex flex-col">
                                            <span className="text-3xl font-bold text-blue-500">{users.filter(u => u.role === 'student').length}</span>
                                            <span className="text-xs text-slate-500 uppercase">Students</span>
                                        </div>
                                        <div className="flex flex-col">
                                            <span className="text-3xl font-bold text-purple-500">{users.filter(u => u.role === 'teacher').length}</span>
                                            <span className="text-xs text-slate-500 uppercase">Teachers</span>
                                        </div>
                                    </div>
                                    <div className="mt-4 h-2 bg-slate-800 rounded-full overflow-hidden flex">
                                        {users.length > 0 && (
                                            <>
                                                <div style={{ width: `${(users.filter(u => u.role === 'student').length / users.length) * 100}%` }} className="bg-blue-500 h-full"></div>
                                                <div style={{ width: `${(users.filter(u => u.role === 'teacher').length / users.length) * 100}%` }} className="bg-purple-500 h-full"></div>
                                            </>
                                        )}
                                    </div>
                                </div>
                                <div className="bg-slate-900 p-6 rounded-2xl border border-slate-800">
                                    <h3 className="text-lg font-bold text-white mb-4">User List</h3>
                                    <div className="space-y-2 max-h-60 overflow-y-auto custom-scrollbar">
                                        {users.length === 0 ? (
                                            <div className="text-slate-500 text-sm text-center py-4">No users found</div>
                                        ) : (
                                            users.map(u => (
                                                <div key={u.id} className="flex justify-between items-center p-2 bg-slate-950 rounded border border-slate-800">
                                                    <div className="flex items-center gap-2">
                                                        <div className={`w-8 h-8 rounded-full ${u.avatar || 'bg-slate-600'} flex items-center justify-center text-xs font-bold text-white`}>{u.displayName?.[0] || '?'}</div>
                                                        <div>
                                                            <div className="text-sm font-bold text-slate-300">{u.displayName || 'Unknown'}</div>
                                                            <div className="text-[10px] text-slate-500">{u.role || 'user'}</div>
                                                        </div>
                                                    </div>
                                                    <div className="text-xs text-slate-500">{u.country || '-'}</div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeView === 'library' && (
                        <div className="space-y-6 animate-in fade-in">
                            <div className="flex justify-between items-center">
                                <div className="relative w-full max-w-md"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" /><input placeholder="Search problems..." className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-sm text-white focus:border-red-500 outline-none" /></div>
                                <button onClick={() => { setActiveView('architect'); setMode('manual'); setProblemForm({ ...problemForm, title: '' }); }} className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-xl font-bold text-sm flex items-center gap-2"><Plus size={18} /> New</button>
                            </div>
                            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden"><table className="w-full text-left text-sm"><thead className="bg-slate-950 text-slate-400 uppercase text-xs font-bold border-b border-slate-800"><tr><th className="p-4">Title</th><th className="p-4">Difficulty</th><th className="p-4">Tags</th><th className="p-4 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-800">{problems.map(p => (<tr key={p.id} className="hover:bg-slate-800/50"><td className="p-4 font-medium text-white">{p.title}</td><td className="p-4"><span className={`px-2 py-1 rounded text-xs font-bold border ${p.difficulty === 'Easy' ? 'text-green-400 border-green-500/20 bg-green-500/10' : p.difficulty === 'Medium' ? 'text-yellow-400 border-yellow-500/20 bg-yellow-500/10' : 'text-red-400 border-red-500/20 bg-red-500/10'}`}>{p.difficulty}</span></td><td className="p-4 text-slate-400">{p.tags.slice(0, 2).join(', ')}</td><td className="p-4 text-right"><button onClick={() => handleDeleteProblem(p.id)} className="text-red-400 p-2 hover:bg-red-900/20 rounded"><Trash2 size={16} /></button></td></tr>))}</tbody></table></div>
                        </div>
                    )}

                    {activeView === 'architect' && (
                        <div className="space-y-8 animate-in fade-in">
                            <div className="flex justify-between items-center">
                                <button onClick={() => setActiveView('library')} className="flex items-center gap-2 text-slate-400 hover:text-white"><ChevronLeft size={20} /> Library</button>
                                <div className="flex bg-slate-900 p-1 rounded-lg border border-slate-800">
                                    <button onClick={() => setMode('ai')} className={`px-4 py-1.5 rounded-md text-sm font-bold flex items-center gap-2 ${mode === 'ai' ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:text-white'}`}><Sparkles size={16} /> AI Architect</button>
                                    <button onClick={() => setMode('manual')} className={`px-4 py-1.5 rounded-md text-sm font-bold flex items-center gap-2 ${mode === 'manual' ? 'bg-slate-700 text-white' : 'text-slate-500 hover:text-white'}`}><Edit2 size={16} /> Manual</button>
                                </div>
                            </div>

                            {/* Generator Section (Only visible in AI mode) */}
                            {mode === 'ai' && (
                                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl relative overflow-hidden">
                                    <div className="relative z-10">
                                        <div className="flex items-center gap-4 mb-8"><div className="p-4 bg-gradient-to-br from-red-500 to-orange-600 rounded-xl text-white shadow-lg"><BrainCircuit size={28} /></div><div><h1 className="text-3xl font-bold text-white">AI Problem Generator</h1><p className="text-slate-400">Describe a concept, and I will build the entire problem suite.</p></div></div>
                                        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                                            <div className="col-span-3"><label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Concept / Topic</label><input value={topic} onChange={e => setTopic(e.target.value)} placeholder="e.g. Graph BFS finding shortest path in a maze" className="w-full bg-slate-950 border border-slate-700 text-white rounded-lg px-4 py-3 focus:border-red-500 outline-none" /></div>
                                            <div><label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Difficulty</label><select value={problemForm.difficulty} onChange={e => setProblemForm({ ...problemForm, difficulty: e.target.value as Difficulty })} className="w-full bg-slate-950 border border-slate-700 text-white rounded-lg px-4 py-3 outline-none"><option value="Easy">Easy</option><option value="Medium">Medium</option><option value="Hard">Hard</option></select></div>
                                        </div>
                                        <button onClick={handleGenerate} disabled={genLoading || !topic} className="w-full bg-white text-slate-900 hover:bg-slate-200 font-bold py-4 rounded-xl flex items-center justify-center gap-3 transition-all disabled:opacity-50">{genLoading ? <RefreshCw className="animate-spin" size={20} /> : <Sparkles size={20} />} {genLoading ? 'Architecting Problem...' : 'Generate Draft'}</button>
                                        {genError && <div className="mt-6 p-4 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 flex items-center gap-2"><AlertTriangle size={20} />{genError}</div>}
                                    </div>
                                </div>
                            )}

                            {/* EDITOR FORM (Visible for both Manual and AI modes if data exists or Manual mode selected) */}
                            {(mode === 'manual' || problemForm.title || genLoading) && (
                                <div className="bg-slate-900 rounded-xl border border-slate-800 animate-in slide-in-from-bottom-10 overflow-hidden">
                                    <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-900 sticky top-0 z-20">
                                        <h3 className="text-lg font-bold text-white">Problem Editor</h3>
                                        <div className="flex gap-2">
                                            <button onClick={() => setShowPreview(true)} className="bg-slate-800 hover:bg-slate-700 text-white px-4 py-2 rounded-lg font-bold flex items-center gap-2 text-sm"><Eye size={16} /> Preview All</button>
                                            <button onClick={handleVerify} disabled={verifying} className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg font-bold flex items-center gap-2 text-sm disabled:opacity-50">{verifying ? <Loader2 className="animate-spin" size={16} /> : <PlayCircle size={16} />} Verify Solution</button>
                                            <button onClick={handleSaveProblem} className="bg-green-600 hover:bg-green-500 text-white px-4 py-2 rounded-lg font-bold flex items-center gap-2 text-sm"><Save size={16} /> Save to Library</button>
                                        </div>
                                    </div>

                                    <div className="p-6 space-y-6">
                                        {/* Basic Info */}
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            <div>
                                                <label className="text-xs font-bold text-slate-500 uppercase mb-2 flex justify-between">Title {mode === 'ai' && <button onClick={() => handleRegeneratePart('title')} disabled={!!regeneratingField} className="text-indigo-400 hover:text-indigo-300"><RefreshCw size={12} /></button>}</label>
                                                <input value={problemForm.title} onChange={e => setProblemForm({ ...problemForm, title: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-white" />
                                            </div>
                                            <div>
                                                <label className="text-xs font-bold text-slate-500 uppercase mb-2">Slug</label>
                                                <input value={problemForm.slug || ''} onChange={e => setProblemForm({ ...problemForm, slug: e.target.value })} placeholder="auto-generated" className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-slate-400" />
                                            </div>
                                        </div>

                                        {/* Description */}
                                        <div>
                                            <label className="text-xs font-bold text-slate-500 uppercase mb-2 flex justify-between">Description (Markdown) {mode === 'ai' && <button onClick={() => handleRegeneratePart('description')} disabled={!!regeneratingField} className="text-indigo-400 hover:text-indigo-300"><RefreshCw size={12} /></button>}</label>
                                            <textarea value={problemForm.description} onChange={e => setProblemForm({ ...problemForm, description: e.target.value })} className="w-full h-40 bg-slate-950 border border-slate-800 rounded-lg p-3 text-white font-mono text-sm" />
                                        </div>

                                        {/* Two Columns: Constraints & Examples */}
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            <div>
                                                <label className="text-xs font-bold text-slate-500 uppercase mb-2 flex justify-between">Constraints {mode === 'ai' && <button onClick={() => handleRegeneratePart('constraints')} disabled={!!regeneratingField} className="text-indigo-400 hover:text-indigo-300"><RefreshCw size={12} /></button>}</label>
                                                <textarea value={problemForm.constraints} onChange={e => setProblemForm({ ...problemForm, constraints: e.target.value })} className="w-full h-32 bg-slate-950 border border-slate-800 rounded-lg p-3 text-white font-mono text-sm" />
                                            </div>
                                            <div>
                                                <label className="text-xs font-bold text-slate-500 uppercase mb-2 flex justify-between">Example Case {mode === 'ai' && <button onClick={() => handleRegeneratePart('example')} disabled={!!regeneratingField} className="text-indigo-400 hover:text-indigo-300"><RefreshCw size={12} /></button>}</label>
                                                <textarea value={problemForm.example} onChange={e => setProblemForm({ ...problemForm, example: e.target.value })} className="w-full h-32 bg-slate-950 border border-slate-800 rounded-lg p-3 text-white font-mono text-sm" />
                                            </div>
                                        </div>

                                        {/* CODE TEMPLATES EDITOR */}
                                        <div className="border border-slate-800 rounded-xl overflow-hidden">
                                            <div className="bg-slate-900 border-b border-slate-800 p-2 flex gap-2 overflow-x-auto">
                                                {['javascript', 'python', 'java', 'cpp', 'c'].map(lang => (
                                                    <button key={lang} onClick={() => setActiveCodeTab(lang)} className={`px-4 py-2 rounded-lg text-xs font-bold uppercase transition-colors ${activeCodeTab === lang ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:bg-slate-800'}`}>{lang}</button>
                                                ))}
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-800">
                                                <div className="p-0">
                                                    <div className="p-2 bg-slate-900 text-xs font-bold text-slate-500 uppercase border-b border-slate-800 flex justify-between items-center">
                                                        User Skeleton (Visible)
                                                        {mode === 'ai' && <button onClick={() => handleRegenerateCode('skeleton')} disabled={!!regeneratingField} className="text-indigo-400 hover:text-indigo-300"><RefreshCw size={12} /></button>}
                                                    </div>
                                                    <Editor
                                                        height="300px"
                                                        language={activeCodeTab}
                                                        theme="vs-dark"
                                                        value={problemForm.codeSkeletons?.[activeCodeTab as keyof typeof problemForm.codeSkeletons] || ''}
                                                        onChange={(val) => setProblemForm(prev => ({ ...prev, codeSkeletons: { ...prev.codeSkeletons, [activeCodeTab]: val } }))}
                                                        options={{ minimap: { enabled: false }, fontSize: 12 }}
                                                    />
                                                </div>
                                                <div className="p-0">
                                                    <div className="p-2 bg-slate-900 text-xs font-bold text-slate-500 uppercase border-b border-slate-800 flex justify-between items-center">
                                                        Driver Code (Hidden)
                                                        {mode === 'ai' && <button onClick={() => handleRegenerateCode('driver')} disabled={!!regeneratingField} className="text-indigo-400 hover:text-indigo-300"><RefreshCw size={12} /></button>}
                                                    </div>
                                                    <Editor
                                                        height="300px"
                                                        language={activeCodeTab}
                                                        theme="vs-dark"
                                                        value={problemForm.driverCodes?.[activeCodeTab as keyof typeof problemForm.driverCodes] || ''}
                                                        onChange={(val) => setProblemForm(prev => ({ ...prev, driverCodes: { ...prev.driverCodes, [activeCodeTab]: val } }))}
                                                        options={{ minimap: { enabled: false }, fontSize: 12 }}
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        {/* Reference Solution */}
                                        <div>
                                            <label className="text-xs font-bold text-slate-500 uppercase mb-2 flex justify-between">Reference Solution (Python) {mode === 'ai' && <button onClick={() => handleRegeneratePart('referenceSolutions')} disabled={!!regeneratingField} className="text-indigo-400 hover:text-indigo-300"><RefreshCw size={12} /></button>}</label>
                                            <div className="border border-slate-800 rounded-lg overflow-hidden">
                                                <Editor
                                                    height="200px"
                                                    language="python"
                                                    theme="vs-dark"
                                                    value={problemForm.referenceSolutions?.python || ''}
                                                    onChange={(val) => setProblemForm(prev => ({ ...prev, referenceSolutions: { python: val || '' } }))}
                                                    options={{ minimap: { enabled: false }, fontSize: 12 }}
                                                />
                                            </div>
                                        </div>

                                        {/* Test Cases */}
                                        <div>
                                            <label className="text-xs font-bold text-slate-500 uppercase mb-2 flex justify-between">Test Cases (JSON Format) {mode === 'ai' && <button onClick={handleRegenerateTestCases} disabled={!!regeneratingField} className="text-indigo-400 hover:text-indigo-300"><RefreshCw size={12} /></button>}</label>
                                            <div className="border border-slate-800 rounded-lg overflow-hidden p-4 bg-slate-950">
                                                {problemForm.testCases?.map((tc, idx) => (
                                                    <div key={idx} className="flex gap-4 mb-2">
                                                        <input value={tc.input} onChange={e => {
                                                            const newTests = [...(problemForm.testCases || [])];
                                                            newTests[idx].input = e.target.value;
                                                            setProblemForm({ ...problemForm, testCases: newTests });
                                                        }} className="flex-1 bg-slate-900 border border-slate-800 rounded p-2 text-xs text-white font-mono" placeholder="Input" />
                                                        <input value={tc.expectedOutput} onChange={e => {
                                                            const newTests = [...(problemForm.testCases || [])];
                                                            newTests[idx].expectedOutput = e.target.value;
                                                            setProblemForm({ ...problemForm, testCases: newTests });
                                                        }} className="flex-1 bg-slate-900 border border-slate-800 rounded p-2 text-xs text-white font-mono" placeholder="Output" />
                                                        <button onClick={() => {
                                                            const newTests = problemForm.testCases?.filter((_, i) => i !== idx);
                                                            setProblemForm({ ...problemForm, testCases: newTests });
                                                        }} className="text-red-500"><Trash2 size={16} /></button>
                                                    </div>
                                                ))}
                                                <button onClick={() => setProblemForm(prev => ({ ...prev, testCases: [...(prev.testCases || []), { input: '', expectedOutput: '' }] }))} className="text-xs text-indigo-400 font-bold mt-2">+ Add Test Case</button>
                                            </div>
                                        </div>

                                        {verificationResult && (
                                            <div className={`p-4 rounded-lg border ${verificationResult.valid ? 'bg-green-900/10 border-green-500/30 text-green-300' : 'bg-red-900/10 border-red-500/30 text-red-300'}`}>
                                                <div className="font-bold flex items-center gap-2 mb-1">
                                                    {verificationResult.valid ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />} Verification Report
                                                </div>
                                                <div className="text-xs opacity-90 whitespace-pre-wrap font-mono">{verificationResult.report}</div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* PREVIEW MODAL */}
                {showPreview && (
                    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 md:p-10">
                        <div className="bg-slate-900 w-full max-w-4xl h-full rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95">
                            <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-900">
                                <h2 className="text-xl font-bold text-white flex items-center gap-2"><Eye size={20} /> Problem Preview</h2>
                                <button onClick={() => setShowPreview(false)} className="p-2 hover:bg-slate-800 rounded-full text-slate-400"><X size={24} /></button>
                            </div>
                            <div className="flex-1 overflow-y-auto p-8 bg-slate-950">
                                <div className="max-w-3xl mx-auto space-y-8">
                                    <div>
                                        <h1 className="text-3xl font-bold text-white mb-2">{problemForm.title || "Untitled Problem"}</h1>
                                        <div className="flex gap-2">
                                            <span className={`px-2 py-0.5 rounded text-xs font-bold border ${problemForm.difficulty === 'Easy' ? 'text-green-400 border-green-500/20 bg-green-500/10' : problemForm.difficulty === 'Medium' ? 'text-yellow-400 border-yellow-500/20 bg-yellow-500/10' : 'text-red-400 border-red-500/20 bg-red-500/10'}`}>{problemForm.difficulty}</span>
                                        </div>
                                    </div>

                                    <div className="prose prose-invert prose-sm max-w-none text-slate-300">
                                        <ReactMarkdown>{problemForm.description || ''}</ReactMarkdown>
                                    </div>

                                    <div className="bg-slate-900 p-6 rounded-xl border border-slate-800">
                                        <h3 className="text-sm font-bold text-white mb-4 uppercase tracking-wider">Example</h3>
                                        <div className="prose prose-invert prose-sm max-w-none text-slate-400">
                                            <ReactMarkdown>{problemForm.example || ''}</ReactMarkdown>
                                        </div>
                                    </div>

                                    <div>
                                        <h3 className="text-sm font-bold text-white mb-2 uppercase tracking-wider">Constraints</h3>
                                        <pre className="font-mono text-xs text-slate-400 bg-slate-900 p-4 rounded-xl border border-slate-800 whitespace-pre-wrap">{problemForm.constraints}</pre>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Floating Companion for Admin */}
                <DashboardCompanion userId="admin" role="admin" contextData={dashboardContext} />
            </main>
        </div>
    );
};
