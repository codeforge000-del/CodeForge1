
import React from 'react';
import { UserProfile, AppPlatform } from '../types';
import { GraduationCap, Code, Briefcase, Shield, LogOut, Sun, Moon } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

interface LandingPageProps {
    user: UserProfile;
    onSelectPlatform: (platform: AppPlatform) => void;
    onLogout: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ user, onSelectPlatform, onLogout }) => {
    const { theme, toggleTheme } = useTheme();

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex flex-col items-center p-6 relative overflow-x-hidden pt-12 pb-12 transition-colors duration-300">
            {/* Background Effects */}
            <div className="fixed inset-0 bg-[radial-gradient(circle_at_50%_10%,#e0e7ff_0%,#f8fafc_60%)] dark:bg-[radial-gradient(circle_at_50%_10%,#312e81_0%,#0f172a_60%)] pointer-events-none transition-all duration-500"></div>
            <div className="fixed w-full h-full bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-5 pointer-events-none"></div>

            <div className="relative z-10 w-full max-w-6xl">
                <header className="flex flex-col md:flex-row justify-between items-center mb-12 md:mb-16 gap-6">
                    <div className="flex items-center gap-3">
                        <div className="bg-indigo-600 p-2 rounded-xl text-white shadow-lg shadow-indigo-500/30">
                            <GraduationCap size={28} />
                        </div>
                        <div className="text-slate-900 dark:text-white text-center md:text-left">
                            <h1 className="text-2xl font-bold tracking-tight">Zenix AI</h1>
                            <p className="text-indigo-500 dark:text-indigo-300 text-xs tracking-widest uppercase">Student Ecosystem</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                        <button onClick={toggleTheme} className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors bg-white/50 dark:bg-white/5 rounded-full border border-slate-200 dark:border-white/5">
                            {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
                        </button>
                        <div className="flex items-center gap-3 bg-white/50 dark:bg-white/5 px-4 py-2 rounded-full border border-slate-200 dark:border-white/10 backdrop-blur-sm">
                            <div className={`w-8 h-8 rounded-full ${user.avatar} flex items-center justify-center text-xs font-bold text-white`}>
                                {user.displayName?.[0] || 'U'}
                            </div>
                            <span className="text-slate-700 dark:text-slate-200 text-sm font-medium">{user.displayName}</span>
                        </div>
                        <button onClick={onLogout} className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors bg-white/50 dark:bg-white/5 rounded-full hover:bg-white/80 dark:hover:bg-white/10 border border-slate-200 dark:border-white/5">
                            <LogOut size={20} />
                        </button>
                    </div>
                </header>

                <div className="text-center mb-12 md:mb-16 px-4">
                    <h2 className="text-4xl md:text-5xl font-bold text-slate-900 dark:text-white mb-4 leading-tight">Choose Your World</h2>
                    <p className="text-slate-600 dark:text-slate-400 text-lg max-w-2xl mx-auto">Access specialized environments for learning, coding, and career growth.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8 px-2">
                    {/* 1. Zenix AI - Student Suite */}
                    <button
                        onClick={() => onSelectPlatform(AppPlatform.ZENIX_OS)}
                        className="group relative min-h-[20rem] bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 hover:border-indigo-500 dark:hover:border-indigo-500 transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl hover:shadow-indigo-500/10 overflow-hidden text-left p-8 flex flex-col"
                    >
                        <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                        <div className="mb-auto relative z-10">
                            <div className="w-14 h-14 bg-indigo-100 dark:bg-indigo-900/50 rounded-2xl flex items-center justify-center text-indigo-600 dark:text-indigo-400 mb-6 group-hover:bg-indigo-600 group-hover:text-white transition-colors shadow-inner border border-indigo-200 dark:border-white/5">
                                <GraduationCap size={32} />
                            </div>
                            <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Zenix AI</h3>
                            <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                                Your Zenix AI-powered study companion. Chat with tutors, search the web, translate voice, and collaborate in study groups.
                            </p>
                        </div>
                        <span className="text-indigo-600 dark:text-indigo-400 text-sm font-bold flex items-center gap-2 group-hover:translate-x-2 transition-transform mt-6">
                            Enter Campus <span className="text-lg">→</span>
                        </span>
                    </button>

                    {/* 2. CodeZenix - Coding Arena */}
                    <button
                        onClick={() => onSelectPlatform(AppPlatform.CODE_ZENIX)}
                        className="group relative min-h-[20rem] bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl hover:shadow-emerald-500/10 overflow-hidden text-left p-8 flex flex-col"
                    >
                        <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                        <div className="mb-auto relative z-10">
                            <div className="w-14 h-14 bg-emerald-100 dark:bg-emerald-900/50 rounded-2xl flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-6 group-hover:bg-emerald-600 group-hover:text-white transition-colors shadow-inner border border-emerald-200 dark:border-white/5">
                                <Code size={32} />
                            </div>
                            <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">CodeZenix</h3>
                            <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                                A dedicated competitive programming arena. Solve algorithms, battle peers, and climb the global leaderboard.
                            </p>
                        </div>
                        <span className="text-emerald-600 dark:text-emerald-400 text-sm font-bold flex items-center gap-2 group-hover:translate-x-2 transition-transform mt-6">
                            Launch IDE <span className="text-lg">→</span>
                        </span>
                    </button>

                    {/* 3. ZenixMind - Career Engine */}
                    <button
                        onClick={() => onSelectPlatform(AppPlatform.ZENIX_MIND)}
                        className="group relative min-h-[20rem] bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 hover:border-purple-500 dark:hover:border-purple-500 transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl hover:shadow-purple-500/10 overflow-hidden text-left p-8 flex flex-col md:col-span-2 lg:col-span-1"
                    >
                        <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                        <div className="mb-auto relative z-10">
                            <div className="w-14 h-14 bg-purple-100 dark:bg-purple-900/50 rounded-2xl flex items-center justify-center text-purple-600 dark:text-purple-400 mb-6 group-hover:bg-purple-600 group-hover:text-white transition-colors shadow-inner border border-purple-200 dark:border-white/5">
                                <Briefcase size={32} />
                            </div>
                            <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">ZenixMind</h3>
                            <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                                Professional career builder. Craft ATS-friendly resumes and practice with AI interview simulations.
                            </p>
                        </div>
                        <span className="text-purple-600 dark:text-purple-400 text-sm font-bold flex items-center gap-2 group-hover:translate-x-2 transition-transform mt-6">
                            Build Career <span className="text-lg">→</span>
                        </span>
                    </button>
                </div>

                {/* Admin Access */}
                {user.role === 'admin' && (
                    <div className="mt-12 flex justify-center pb-10">
                        <button
                            onClick={() => onSelectPlatform(AppPlatform.ADMIN)}
                            className="flex items-center gap-2 px-6 py-3 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white transition-colors border border-slate-200 dark:border-slate-700 shadow-lg"
                        >
                            <Shield size={18} />
                            Access Admin Dashboard
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};
