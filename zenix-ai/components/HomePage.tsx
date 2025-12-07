
import React from 'react';
import { GraduationCap, Code, Briefcase, ArrowRight, BrainCircuit, Globe, Zap, Users, CheckCircle2, Layout, Cpu, LineChart, FileText, Mic } from 'lucide-react';

interface HomePageProps {
    onGetStarted: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onGetStarted }) => {
    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 font-sans text-slate-900 dark:text-white transition-colors duration-300 overflow-x-hidden selection:bg-indigo-500/30">
            {/* Background Ambience */}
            <div className="fixed inset-0 pointer-events-none">
                <div className="absolute top-0 left-1/4 w-96 h-96 bg-indigo-500/20 rounded-full blur-[128px]"></div>
                <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-500/20 rounded-full blur-[128px]"></div>
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-slate-500/5 rounded-full blur-[100px]"></div>
            </div>

            {/* Navbar */}
            <nav className="relative z-50 flex items-center justify-between px-6 py-6 max-w-7xl mx-auto">
                <div className="flex items-center gap-2">
                    <div className="bg-gradient-to-tr from-indigo-600 to-purple-600 text-white p-2 rounded-xl shadow-lg shadow-indigo-500/20">
                        <GraduationCap size={24} />
                    </div>
                    <span className="text-xl font-bold tracking-tight">Zenix AI</span>
                </div>
                <button 
                    onClick={onGetStarted}
                    className="px-6 py-2.5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-full font-semibold text-sm hover:shadow-lg hover:scale-105 transition-all duration-300"
                >
                    Login / Sign Up
                </button>
            </nav>

            {/* Hero Section */}
            <section className="relative z-10 pt-20 pb-32 px-6 text-center max-w-5xl mx-auto">
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-200/50 dark:bg-slate-800/50 border border-slate-300/50 dark:border-slate-700/50 backdrop-blur-sm mb-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
                    </span>
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">The Future of Education</span>
                </div>
                
                <h1 className="text-5xl md:text-7xl font-black tracking-tight mb-8 leading-tight animate-in fade-in slide-in-from-bottom-8 duration-1000">
                    One Ecosystem. <br/>
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600">Three Dimensions.</span>
                </h1>
                
                <p className="text-lg md:text-xl text-slate-600 dark:text-slate-400 max-w-2xl mx-auto mb-12 leading-relaxed animate-in fade-in slide-in-from-bottom-10 duration-1000 delay-200">
                    Experience the ultimate convergence of academic mastery, competitive coding, and career acceleration. Powered by Zenix AI.
                </p>

                <button 
                    onClick={onGetStarted}
                    className="group relative inline-flex items-center gap-3 px-8 py-4 bg-indigo-600 text-white rounded-2xl font-bold text-lg hover:bg-indigo-700 transition-all duration-300 shadow-xl shadow-indigo-500/30 hover:shadow-indigo-500/50 hover:-translate-y-1 animate-in fade-in zoom-in duration-1000 delay-300"
                >
                    Start Your Journey
                    <ArrowRight className="group-hover:translate-x-1 transition-transform" />
                </button>
            </section>

            {/* The Trinity Architecture Showcase */}
            <section className="relative z-10 px-6 pb-32 max-w-7xl mx-auto">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    
                    {/* 1. Zenix AI Card */}
                    <div className="group relative bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/50 dark:hover:border-indigo-500/50 transition-all duration-500 hover:shadow-2xl hover:shadow-indigo-500/10 overflow-hidden">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 group-hover:bg-indigo-500/10 transition-colors"></div>
                        
                        <div className="relative z-10 h-full flex flex-col">
                            <div className="w-16 h-16 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-500">
                                <BrainCircuit size={32} />
                            </div>
                            <h3 className="text-3xl font-bold mb-2">Zenix AI</h3>
                            <p className="text-indigo-500 dark:text-indigo-400 font-bold text-sm uppercase tracking-widest mb-6">Student OS</p>
                            <p className="text-slate-600 dark:text-slate-400 mb-8 leading-relaxed">
                                Your central command for academic success. Features an advanced Zenix AI Tutor, real-time study groups, and instant resource analysis.
                            </p>
                            
                            <ul className="space-y-3 mt-auto">
                                <li className="flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                                    <div className="p-1 bg-indigo-100 dark:bg-indigo-900/50 rounded-full text-indigo-600"><CheckCircle2 size={14}/></div>
                                    Zenix AI Tutor
                                </li>
                                <li className="flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                                    <div className="p-1 bg-indigo-100 dark:bg-indigo-900/50 rounded-full text-indigo-600"><Users size={14}/></div>
                                    Collaborative Classrooms
                                </li>
                                <li className="flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                                    <div className="p-1 bg-indigo-100 dark:bg-indigo-900/50 rounded-full text-indigo-600"><Globe size={14}/></div>
                                    Smart Research Engine
                                </li>
                            </ul>
                        </div>
                    </div>

                    {/* 2. CodeZenix Card */}
                    <div className="group relative bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/50 dark:hover:border-emerald-500/50 transition-all duration-500 hover:shadow-2xl hover:shadow-emerald-500/10 overflow-hidden transform md:-translate-y-8">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 group-hover:bg-emerald-500/10 transition-colors"></div>
                        
                        <div className="relative z-10 h-full flex flex-col">
                            <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-900/50 rounded-2xl flex items-center justify-center text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-500">
                                <Code size={32} />
                            </div>
                            <h3 className="text-3xl font-bold mb-2">CodeZenix</h3>
                            <p className="text-emerald-500 dark:text-emerald-400 font-bold text-sm uppercase tracking-widest mb-6">Developer Arena</p>
                            <p className="text-slate-600 dark:text-slate-400 mb-8 leading-relaxed">
                                A dedicated environment for mastering algorithms. Write code, visualize execution, and battle peers in real-time.
                            </p>
                            
                            <ul className="space-y-3 mt-auto">
                                <li className="flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                                    <div className="p-1 bg-emerald-100 dark:bg-emerald-900/50 rounded-full text-emerald-600"><Cpu size={14}/></div>
                                    Multi-Language IDE
                                </li>
                                <li className="flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                                    <div className="p-1 bg-emerald-100 dark:bg-emerald-900/50 rounded-full text-emerald-600"><Zap size={14}/></div>
                                    Real-time PvP Battles
                                </li>
                                <li className="flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                                    <div className="p-1 bg-emerald-100 dark:bg-emerald-900/50 rounded-full text-emerald-600"><Layout size={14}/></div>
                                    Execution Visualizer
                                </li>
                            </ul>
                        </div>
                    </div>

                    {/* 3. ZenixMind Card */}
                    <div className="group relative bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-800 hover:border-purple-500/50 dark:hover:border-purple-500/50 transition-all duration-500 hover:shadow-2xl hover:shadow-purple-500/10 overflow-hidden">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-purple-500/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 group-hover:bg-purple-500/10 transition-colors"></div>
                        
                        <div className="relative z-10 h-full flex flex-col">
                            <div className="w-16 h-16 bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-500">
                                <Briefcase size={32} />
                            </div>
                            <h3 className="text-3xl font-bold mb-2">ZenixMind</h3>
                            <p className="text-purple-500 dark:text-purple-400 font-bold text-sm uppercase tracking-widest mb-6">Career Engine</p>
                            <p className="text-slate-600 dark:text-slate-400 mb-8 leading-relaxed">
                                Launch your career with Zenix AI-powered resume building and realistic mock interviews that adapt to your profile.
                            </p>
                            
                            <ul className="space-y-3 mt-auto">
                                <li className="flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                                    <div className="p-1 bg-purple-100 dark:bg-purple-900/50 rounded-full text-purple-600"><FileText size={14}/></div>
                                    ATS-Optimized Resumes
                                </li>
                                <li className="flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                                    <div className="p-1 bg-purple-100 dark:bg-purple-900/50 rounded-full text-purple-600"><Mic size={14}/></div>
                                    Voice Mock Interviews
                                </li>
                                <li className="flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                                    <div className="p-1 bg-purple-100 dark:bg-purple-900/50 rounded-full text-purple-600"><LineChart size={14}/></div>
                                    Career Scoring & Analysis
                                </li>
                            </ul>
                        </div>
                    </div>

                </div>
            </section>

            {/* Bottom CTA */}
            <section className="relative z-10 py-20 px-6 text-center">
                <div className="max-w-4xl mx-auto bg-gradient-to-r from-indigo-900 to-purple-900 rounded-[3rem] p-12 relative overflow-hidden shadow-2xl">
                    <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-10"></div>
                    <div className="relative z-10">
                        <h2 className="text-4xl md:text-5xl font-bold text-white mb-6">Ready to excel?</h2>
                        <p className="text-indigo-200 mb-8 max-w-xl mx-auto">Join the platform used by top students and developers to learn faster, code better, and get hired.</p>
                        <button 
                            onClick={onGetStarted}
                            className="px-10 py-4 bg-white text-indigo-900 rounded-2xl font-bold text-lg hover:scale-105 transition-transform duration-300 shadow-xl"
                        >
                            Get Started Now
                        </button>
                    </div>
                </div>
            </section>

            <footer className="py-8 text-center text-slate-500 text-sm">
                © 2025 Zenix AI Ecosystem. All rights reserved.
            </footer>
        </div>
    );
};
