
import React, { useState, useEffect } from 'react';
import { UserProfile, AppPlatform, CodingProblem, Contest, Submission } from '../types';
import { Users, BookOpen, LogOut, Plus, Search, Eye, Code, Calendar, CheckCircle2, ChevronRight, ChevronLeft, Award, PieChart } from 'lucide-react';
import { createContest, getContestsForTeacher, getContestSubmissions, getSubmissions } from '../services/contestService';
import { getUserById, searchUsers } from '../services/socialService';
import { SocialHub } from './SocialHub';
import { DashboardCompanion } from './DashboardCompanion';

interface TeacherDashboardProps {
    user: UserProfile;
    onLogout: () => void;
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({ user, onLogout }) => {
    const [view, setView] = useState<'classes' | 'contests' | 'create_contest' | 'contest_results' | 'analytics'>('classes');
    const [myContests, setMyContests] = useState<Contest[]>([]);
    const [selectedContest, setSelectedContest] = useState<Contest | null>(null);
    const [contestSubmissions, setContestSubmissions] = useState<Submission[]>([]);
    const [allSubmissions, setAllSubmissions] = useState<Submission[]>([]);
    const [students, setStudents] = useState<UserProfile[]>([]);

    // Contest Creation
    const [newContestTitle, setNewContestTitle] = useState('');
    const [newContestDesc, setNewContestDesc] = useState('');
    const [selectedProblems, setSelectedProblems] = useState<string[]>([]);

    // Load problems from Admin Library
    const [availableProblems, setAvailableProblems] = useState<CodingProblem[]>([]);

    useEffect(() => {
        const stored = localStorage.getItem('scholar_problems');
        if (stored) {
            setAvailableProblems(JSON.parse(stored));
        }
    }, []);

    useEffect(() => {
        const loadData = async () => {
            const contests = await getContestsForTeacher(user.id);
            setMyContests(contests);
            const subs = await getSubmissions();
            setAllSubmissions(subs);
            const users = await searchUsers("");
            setStudents(users.filter(u => u.role === 'student'));
        };
        loadData();
    }, [user.id]);

    const handleCreateContest = async () => {
        const contest: Contest = {
            id: `contest_${Date.now()}`,
            title: newContestTitle,
            description: newContestDesc,
            creatorId: user.id,
            problemIds: selectedProblems,
            assignedGroups: [], // Assign later
            startDate: Date.now(),
            endDate: Date.now() + 86400000,
            isActive: true
        };
        await createContest(contest);
        setMyContests(prev => [...prev, contest]);
        setView('contests');
        setNewContestTitle('');
        setNewContestDesc('');
        setSelectedProblems([]);
        alert("Contest Created!");
    };

    const handleViewResults = async (contest: Contest) => {
        setSelectedContest(contest);
        const subs = await getContestSubmissions(contest.id);
        setContestSubmissions(subs);
        setView('contest_results');
    };

    const getProblemTitle = (id: string) => availableProblems.find(p => p.id === id)?.title || id;
    const getStudentName = (id: string) => students.find(u => u.id === id)?.displayName || 'Unknown Student';

    const dashboardContext = JSON.stringify({
        myContests: myContests.length,
        recentContest: myContests[myContests.length - 1]?.title,
        totalStudents: students.length,
        submissionsToday: contestSubmissions.filter(s => s.timestamp > Date.now() - 86400000).length
    });

    return (
        <div className="h-screen flex bg-slate-50 dark:bg-slate-950 font-sans relative">
            {/* Sidebar */}
            <aside className="w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col z-20">
                <div className="p-6 border-b border-slate-200 dark:border-slate-800">
                    <h1 className="text-xl font-bold text-indigo-600 dark:text-indigo-400">Scholar Teacher</h1>
                    <p className="text-xs text-slate-500">Classroom Manager</p>
                </div>
                <nav className="flex-1 p-4 space-y-2">
                    <button onClick={() => setView('classes')} className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${view === 'classes' ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                        <Users size={20} /> Classrooms
                    </button>
                    <button onClick={() => setView('analytics')} className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${view === 'analytics' ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                        <PieChart size={20} /> Student Analytics
                    </button>
                    <button onClick={() => setView('contests')} className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${['contests', 'create_contest', 'contest_results'].includes(view) ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                        <Code size={20} /> Contests
                    </button>
                </nav>
                <div className="p-4 border-t border-slate-200 dark:border-slate-800">
                    <button onClick={onLogout} className="w-full flex items-center gap-2 text-slate-500 hover:text-red-500 p-2"><LogOut size={18} /> Logout</button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-hidden flex flex-col relative">
                <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-8">
                    <h2 className="text-lg font-bold text-slate-800 dark:text-white capitalize">{view === 'contest_results' ? selectedContest?.title : view.replace('_', ' ')}</h2>
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-indigo-500 text-white flex items-center justify-center font-bold">{user.displayName[0]}</div>
                    </div>
                </header>

                <div className="flex-1 overflow-y-auto p-8 relative">
                    {view === 'classes' && (
                        <div className="h-full">
                            {/* Reuse SocialHub but focused on Groups */}
                            <SocialHub currentUser={user} />
                        </div>
                    )}

                    {view === 'analytics' && (
                        <div className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800">
                                    <h3 className="font-bold text-slate-500 uppercase text-xs">Total Students</h3>
                                    <div className="text-3xl font-bold text-slate-800 dark:text-white">{students.length}</div>
                                </div>
                                <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800">
                                    <h3 className="font-bold text-slate-500 uppercase text-xs">Active Contests</h3>
                                    <div className="text-3xl font-bold text-indigo-600">{myContests.filter(c => c.isActive).length}</div>
                                </div>
                            </div>

                            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
                                <h3 className="font-bold text-slate-800 dark:text-white mb-4">Student Performance Overview</h3>
                                <div className="space-y-4">
                                    {students.map(s => {
                                        const subs = allSubmissions.filter(sub => sub.studentId === s.id);
                                        const accepted = subs.filter(sub => sub.status === 'Accepted').length;
                                        return (
                                            <div key={s.id} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-950 rounded-lg">
                                                <div className="flex items-center gap-3">
                                                    <div className={`w-8 h-8 rounded-full ${s.avatar} flex items-center justify-center text-xs font-bold text-white`}>{s.displayName[0]}</div>
                                                    <div>
                                                        <div className="font-bold text-slate-800 dark:text-white text-sm">{s.displayName}</div>
                                                        <div className="text-xs text-slate-500">Level {s.stats.level} • {s.stats.rankTitle}</div>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <div className="text-sm font-bold text-emerald-600">{accepted} Solved</div>
                                                    <div className="text-xs text-slate-400">{subs.length} Submissions</div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    )}

                    {view === 'contests' && (
                        <div className="space-y-6">
                            <div className="flex justify-between items-center">
                                <h3 className="text-xl font-bold text-slate-800 dark:text-white">Active Contests</h3>
                                <button onClick={() => setView('create_contest')} className="bg-indigo-600 text-white px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2"><Plus size={18} /> Create Contest</button>
                            </div>
                            <div className="grid gap-4">
                                {myContests.map(c => (
                                    <div key={c.id} className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex justify-between items-center">
                                        <div>
                                            <h4 className="font-bold text-slate-800 dark:text-white text-lg">{c.title}</h4>
                                            <p className="text-slate-500 text-sm">{c.description}</p>
                                            <div className="flex gap-4 mt-2 text-xs text-slate-400">
                                                <span className="flex items-center gap-1"><Calendar size={12} /> {new Date(c.startDate).toLocaleDateString()}</span>
                                                <span className="flex items-center gap-1"><Code size={12} /> {c.problemIds.length} Problems</span>
                                            </div>
                                        </div>
                                        <button onClick={() => handleViewResults(c)} className="text-indigo-600 font-bold text-sm flex items-center gap-1 hover:underline">View Results <ChevronRight size={16} /></button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {view === 'contest_results' && selectedContest && (
                        <div className="space-y-6">
                            <button onClick={() => setView('contests')} className="flex items-center gap-2 text-slate-500 hover:text-slate-800 dark:hover:text-white mb-2"><ChevronLeft size={16} /> Back to Contests</button>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800">
                                    <div className="text-3xl font-bold text-indigo-600 dark:text-indigo-400 mb-1">{contestSubmissions.length}</div>
                                    <div className="text-xs text-slate-500 uppercase font-bold">Total Submissions</div>
                                </div>
                                <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800">
                                    <div className="text-3xl font-bold text-emerald-500 mb-1">{contestSubmissions.filter(s => s.status === 'Accepted').length}</div>
                                    <div className="text-xs text-slate-500 uppercase font-bold">Accepted Solutions</div>
                                </div>
                                <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800">
                                    <div className="text-3xl font-bold text-slate-700 dark:text-white mb-1">{new Set(contestSubmissions.map(s => s.studentId)).size}</div>
                                    <div className="text-xs text-slate-500 uppercase font-bold">Unique Students</div>
                                </div>
                            </div>

                            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                                <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-bold text-slate-800 dark:text-white">Submission Log</div>
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500">
                                        <tr>
                                            <th className="p-4">Student</th>
                                            <th className="p-4">Problem</th>
                                            <th className="p-4">Status</th>
                                            <th className="p-4">Submitted At</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                        {contestSubmissions.length === 0 ? (
                                            <tr><td colSpan={4} className="p-8 text-center text-slate-500">No submissions yet.</td></tr>
                                        ) : contestSubmissions.map(sub => (
                                            <tr key={sub.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                                                <td className="p-4 font-medium text-slate-800 dark:text-white">{getStudentName(sub.studentId)}</td>
                                                <td className="p-4 text-slate-600 dark:text-slate-300">{getProblemTitle(sub.problemId)}</td>
                                                <td className="p-4">
                                                    <span className={`px-2 py-1 rounded text-xs font-bold ${sub.status === 'Accepted' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'}`}>
                                                        {sub.status}
                                                    </span>
                                                </td>
                                                <td className="p-4 text-slate-500 text-xs">{new Date(sub.timestamp).toLocaleString()}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {view === 'create_contest' && (
                        <div className="max-w-3xl mx-auto bg-white dark:bg-slate-900 rounded-2xl p-8 border border-slate-200 dark:border-slate-800 shadow-lg">
                            <h3 className="text-2xl font-bold text-slate-800 dark:text-white mb-6">New Contest</h3>
                            <div className="space-y-4 mb-8">
                                <div>
                                    <label className="block text-sm font-bold text-slate-500 mb-1">Title</label>
                                    <input className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3 outline-none text-slate-900 dark:text-white" value={newContestTitle} onChange={e => setNewContestTitle(e.target.value)} />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-slate-500 mb-1">Description</label>
                                    <textarea className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3 outline-none h-24 text-slate-900 dark:text-white" value={newContestDesc} onChange={e => setNewContestDesc(e.target.value)} />
                                </div>
                            </div>

                            <h4 className="font-bold text-slate-700 dark:text-slate-300 mb-3">Select Problems (From Library)</h4>
                            <div className="space-y-2 mb-8 max-h-60 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg p-2">
                                {availableProblems.length === 0 && <p className="text-sm text-slate-500 p-4">No problems available in the Admin Library.</p>}
                                {availableProblems.map(p => (
                                    <div key={p.id} className="flex items-center p-3 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg cursor-pointer" onClick={() => {
                                        if (selectedProblems.includes(p.id)) setSelectedProblems(prev => prev.filter(id => id !== p.id));
                                        else setSelectedProblems(prev => [...prev, p.id]);
                                    }}>
                                        <div className={`w-5 h-5 rounded border mr-3 flex items-center justify-center ${selectedProblems.includes(p.id) ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-slate-400'}`}>
                                            {selectedProblems.includes(p.id) && <CheckCircle2 size={14} />}
                                        </div>
                                        <div>
                                            <div className="font-bold text-slate-700 dark:text-slate-200 text-sm">{p.title}</div>
                                            <div className="text-xs text-slate-500">{p.difficulty}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="flex justify-end gap-3">
                                <button onClick={() => setView('contests')} className="px-6 py-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">Cancel</button>
                                <button onClick={handleCreateContest} disabled={!newContestTitle || selectedProblems.length === 0} className="px-6 py-2 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-700 disabled:opacity-50">Publish Contest</button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Floating Companion for Teacher */}
                <DashboardCompanion userId={user.id} role="teacher" contextData={dashboardContext} />
            </main>
        </div>
    );
};
