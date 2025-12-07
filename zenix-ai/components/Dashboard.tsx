
import React, { useState, useEffect } from 'react';
import { UserProfile, AppView } from '../types';
import { Trophy, Flame, Code, Target, Activity, Star, Briefcase } from 'lucide-react';
import { getUserStats, UserStats } from '../services/statsService';

interface DashboardProps {
    user: UserProfile;
    onChangeView: (view: AppView) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ user, onChangeView }) => {
    const defaultStats = { xp: 0, level: 1, streakDays: 0, rankTitle: 'Novice', problemsSolved: 0, hoursStudied: 0, resumeScore: 0 };
    const [stats, setStats] = useState<UserStats>(defaultStats);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadStats = async () => {
            try {
                const fetchedStats = await getUserStats(user.id);
                setStats(fetchedStats);
            } catch (error) {
                console.error('Failed to load stats:', error);
                // Use user.stats as fallback
                if (user.stats) {
                    setStats({
                        xp: user.stats.xp || 0,
                        level: user.stats.level || 1,
                        streakDays: user.stats.streak || 0,
                        problemsSolved: user.stats.problemsSolved || 0,
                        resumeScore: 0,
                        hoursStudied: 0,
                        rankTitle: 'Novice'
                    });
                }
            } finally {
                setLoading(false);
            }
        };
        loadStats();
    }, [user.id, user.stats]);

    // XP Progress Calculation (Simple Level * 1000)

    const xpProgress = (stats.xp % 1000) / 1000 * 100;

    return (
        <div className="h-full bg-slate-50 dark:bg-slate-950 overflow-y-auto p-4 md:p-8 space-y-8 transition-colors duration-300">

            {/* Welcome Banner */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 md:p-8 shadow-sm border border-slate-200 dark:border-slate-800 relative overflow-hidden transition-colors duration-300">
                <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4"></div>
                <div className="relative z-10">
                    <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">
                        Welcome back, {user.displayName?.split(' ')[0] || 'User'}! 🚀
                    </h1>
                    <p className="text-slate-600 dark:text-slate-400 max-w-xl">
                        You're on a <span className="font-bold text-orange-500">{stats.streakDays} day streak</span>.
                        Keep solving problems and updating your resume to reach <span className="font-bold text-indigo-600 dark:text-indigo-400">Level {stats.level + 1}</span>.
                    </p>

                    <div className="mt-8 flex gap-3">
                        {/* Redirects to ZenixMind Builder */}
                        <button onClick={() => onChangeView(AppView.ZENIX_MIND_BUILDER)} className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold shadow-lg shadow-indigo-500/20 transition-all flex items-center gap-2">
                            <Briefcase size={18} /> ZenixMind
                        </button>
                        <button onClick={() => onChangeView(AppView.CODE_ZENIX)} className="px-6 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-indigo-500/50 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-indigo-600 dark:hover:text-white rounded-xl font-semibold transition-all flex items-center gap-2">
                            <Code size={18} /> CodeZenix
                        </button>
                    </div>
                </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Streak */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col items-center text-center transition-colors duration-300">
                    <div className="w-12 h-12 bg-orange-100 dark:bg-orange-900/20 text-orange-500 rounded-full flex items-center justify-center mb-3">
                        <Flame size={24} fill="currentColor" />
                    </div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">{stats.streakDays} Days</div>
                    <div className="text-xs text-slate-500 dark:text-slate-500 font-medium uppercase tracking-wider">Current Streak</div>
                </div>

                {/* Resume Score */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col items-center text-center cursor-pointer hover:border-emerald-500/30 transition-colors duration-300" onClick={() => onChangeView(AppView.ZENIX_MIND_BUILDER)}>
                    <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-900/20 text-emerald-500 rounded-full flex items-center justify-center mb-3">
                        <Briefcase size={24} />
                    </div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">{stats.resumeScore}/100</div>
                    <div className="text-xs text-slate-500 dark:text-slate-500 font-medium uppercase tracking-wider">Career Readiness</div>
                </div>

                {/* Problems Solved */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col items-center text-center cursor-pointer hover:border-purple-500/30 transition-colors duration-300" onClick={() => onChangeView(AppView.CODE_ZENIX)}>
                    <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/20 text-purple-500 rounded-full flex items-center justify-center mb-3">
                        <Target size={24} />
                    </div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">{stats.problemsSolved}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-500 font-medium uppercase tracking-wider">Problems Solved</div>
                </div>

                {/* Rank */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col items-center text-center transition-colors duration-300">
                    <div className="w-12 h-12 bg-yellow-100 dark:bg-yellow-900/20 text-yellow-500 rounded-full flex items-center justify-center mb-3">
                        <Trophy size={24} />
                    </div>
                    <div className="text-xl font-bold text-slate-900 dark:text-white truncate px-2">{stats.rankTitle}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-500 font-medium uppercase tracking-wider">Current Rank</div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

                {/* XP & Level Progress */}
                <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors duration-300">
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <Star className="text-yellow-500" size={20} fill="currentColor" /> Level Progress
                        </h3>
                        <span className="text-indigo-600 dark:text-indigo-400 font-bold bg-indigo-100 dark:bg-indigo-900/20 px-3 py-1 rounded-full text-sm">Level {stats.level}</span>
                    </div>

                    <div className="mb-2 flex justify-between text-sm text-slate-500 dark:text-slate-400 font-medium">
                        <span>{stats.xp % 1000} XP</span>
                        <span>1000 XP</span>
                    </div>
                    <div className="w-full h-4 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mb-6">
                        <div className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full transition-all duration-1000" style={{ width: `${xpProgress}%` }}></div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                            <h4 className="font-semibold text-slate-700 dark:text-slate-300 mb-1">Next Reward</h4>
                            <p className="text-sm text-slate-500">Unlock "Algorithm Knight" Badge at Level {stats.level + 1}</p>
                        </div>
                        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                            <h4 className="font-semibold text-slate-700 dark:text-slate-300 mb-1">Daily Goal</h4>
                            <p className="text-sm text-slate-500">Solve 1 Coding Problem (+50 XP)</p>
                        </div>
                    </div>
                </div>

                {/* Activity Feed */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col transition-colors duration-300">
                    <h3 className="font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                        <Activity size={20} className="text-slate-400" /> Recent Activity
                    </h3>
                    <div className="space-y-4 overflow-y-auto max-h-[250px] pr-2 custom-scrollbar">
                        {[1, 2, 3].map((_, i) => (
                            <div key={i} className="flex gap-3 items-start">
                                <div className={`w-2 h-2 rounded-full mt-2 shrink-0 ${i === 0 ? 'bg-green-500' : 'bg-slate-300 dark:bg-slate-600'}`}></div>
                                <div>
                                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                                        {i === 0 ? 'Solved "Two Sum"' : i === 1 ? 'Updated Resume Summary' : 'Studied React Hooks'}
                                    </p>
                                    <p className="text-xs text-slate-500">{i === 0 ? '2 hours ago' : 'Yesterday'}</p>
                                </div>
                                {i === 0 && <span className="ml-auto text-xs font-bold text-green-500">+20 XP</span>}
                            </div>
                        ))}
                    </div>
                    <button className="mt-auto pt-4 text-center text-sm text-indigo-600 dark:text-indigo-400 font-medium hover:text-indigo-500 dark:hover:text-indigo-300">View History</button>
                </div>
            </div>
        </div>
    );
};
