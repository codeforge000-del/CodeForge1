
import React, { useState, useEffect } from 'react';
import { UserProfile, Contest } from '../types';
import { BookOpen, Users, LogOut, CheckCircle2, Play } from 'lucide-react';
import { getContestsForStudent } from '../services/contestService';
import { getChats } from '../services/socialService';
import { SocialHub } from './SocialHub';
import StudyBuddy from './StudyBuddy';
import { CodeForge } from './CodeForge'; // Reusing CodeForge logic for solving

interface StudentDashboardProps {
    user: UserProfile;
    onLogout: () => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({ user, onLogout }) => {
    const [view, setView] = useState<'classes' | 'assignments' | 'study' | 'solve'>('assignments');
    const [contests, setContests] = useState<Contest[]>([]);

    // Get user's groups to find assigned contests
    useEffect(() => {
        const loadContests = async () => {
            const chats = await getChats(user.id);
            const userGroups = chats.filter(c => c.type === 'group').map(c => c.id);
            const fetched = await getContestsForStudent(user.id, userGroups);
            setContests(fetched);
        };
        loadContests();
    }, [user.id]);

    return (
        <div className="h-screen flex bg-slate-50 dark:bg-slate-950 font-sans">
            <aside className="w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col">
                <div className="p-6 border-b border-slate-200 dark:border-slate-800">
                    <h1 className="text-xl font-bold text-indigo-600 dark:text-indigo-400">Scholar Student</h1>
                    <p className="text-xs text-slate-500">My Campus</p>
                </div>
                <nav className="flex-1 p-4 space-y-2">
                    <button onClick={() => setView('assignments')} className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${view === 'assignments' ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                        <CheckCircle2 size={20} /> Assignments
                    </button>
                    <button onClick={() => setView('classes')} className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${view === 'classes' ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                        <Users size={20} /> My Classes
                    </button>
                    <button onClick={() => setView('study')} className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${view === 'study' ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                        <BookOpen size={20} /> Study Tools
                    </button>
                </nav>
                <div className="p-4 border-t border-slate-200 dark:border-slate-800">
                    <button onClick={onLogout} className="w-full flex items-center gap-2 text-slate-500 hover:text-red-500 p-2"><LogOut size={18} /> Logout</button>
                </div>
            </aside>

            <main className="flex-1 overflow-hidden flex flex-col">
                <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-8">
                    <h2 className="text-lg font-bold text-slate-800 dark:text-white capitalize">{view.replace('_', ' ')}</h2>
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-indigo-500 text-white flex items-center justify-center font-bold">{user.displayName ? user.displayName[0] : 'U'}</div>
                    </div>
                </header>

                <div className="flex-1 overflow-y-auto p-0 relative">
                    {view === 'assignments' && (
                        <div className="p-8">
                            <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-6">Upcoming Contests</h3>
                            {contests.length === 0 ? (
                                <p className="text-slate-500">No active contests found for your classes.</p>
                            ) : (
                                <div className="grid gap-4">
                                    {contests.map(c => (
                                        <div key={c.id} className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex justify-between items-center">
                                            <div>
                                                <h4 className="font-bold text-slate-800 dark:text-white text-lg">{c.title}</h4>
                                                <p className="text-slate-500 text-sm">{c.description}</p>
                                            </div>
                                            <button onClick={() => setView('solve')} className="bg-indigo-600 text-white px-6 py-2 rounded-lg font-bold text-sm flex items-center gap-2 hover:bg-indigo-700"><Play size={16} /> Start</button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {view === 'classes' && (
                        <div className="h-full p-8"><SocialHub currentUser={user} /></div>
                    )}

                    {view === 'study' && (
                        <div className="h-full p-8 max-w-4xl mx-auto"><StudyBuddy /></div>
                    )}

                    {view === 'solve' && (
                        <div className="h-full absolute inset-0 z-10 bg-slate-950">
                            <CodeForge onBack={() => setView('assignments')} />
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
};
