
import React, { useState, useEffect } from 'react';
import { BookOpen, Globe, Languages, GraduationCap, Headphones, Users, LayoutDashboard, Menu, X, ChevronLeft, ChevronRight, Sun, Moon } from 'lucide-react';
import { AppPlatform, AppView, UserProfile } from './types';
import StudyBuddy from './components/StudyBuddy';
import { WebSearch } from './components/WebSearch';
import { Translator } from './components/Translator';
import { Transcriber } from './components/Transcriber';
import { VoiceAssistant } from './components/VoiceAssistant';
import { SocialHub } from './components/SocialHub';
import { Dashboard } from './components/Dashboard';
import { Auth } from './components/Auth';
import { LandingPage } from './components/LandingPage';
import { CodeForge } from './components/CodeForge';
import { ResumeBuilder } from './components/ResumeBuilder';
import { AdminDashboard } from './components/AdminDashboard';
import { TeacherDashboard } from './components/TeacherDashboard';
import { StudentDashboard } from './components/StudentDashboard';
import { HomePage } from './components/HomePage';
import { getCurrentUser, logoutUser, updateUserTimezone } from './services/authService';
import { ThemeProvider, useTheme } from './contexts/ThemeContext';

const AppContent: React.FC = () => {
    const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
    const [currentPlatform, setCurrentPlatform] = useState<AppPlatform>(AppPlatform.HOME);

    // Navigation State
    const [showLanding, setShowLanding] = useState(true); // Controls showing the public HomePage vs Auth

    // Zenix AI Navigation State
    const [currentScholarView, setCurrentScholarView] = useState<AppView>(AppView.DASHBOARD);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

    const { theme, toggleTheme } = useTheme();

    useEffect(() => {
        let sessionUser = getCurrentUser();
        if (sessionUser) {
            try {
                const liveTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
                if (liveTimezone) {
                    sessionUser = { ...sessionUser, timezone: liveTimezone };
                    updateUserTimezone(sessionUser.id, liveTimezone);
                }
            } catch (e) {
                console.error("Could not detect live timezone", e);
            }
            setCurrentUser(sessionUser);
            setShowLanding(false); // If user is logged in, skip landing

            // Auto-route based on role
            if (sessionUser.role === 'teacher') {
                setCurrentPlatform(AppPlatform.TEACHER_DASH);
            } else if (sessionUser.role === 'student') {
                setCurrentPlatform(AppPlatform.STUDENT_DASH);
            }
        }
    }, []);

    const handleLogout = () => {
        logoutUser();
        setCurrentUser(null);
        setCurrentPlatform(AppPlatform.HOME);
        setShowLanding(true); // Return to landing page on logout
    };

    const handleLoginSuccess = (user: UserProfile) => {
        setCurrentUser(user);
        setShowLanding(false);
        if (user.role === 'teacher') {
            setCurrentPlatform(AppPlatform.TEACHER_DASH);
        } else if (user.role === 'student') {
            setCurrentPlatform(AppPlatform.STUDENT_DASH);
        } else {
            // Admin and Standard (Professional) users go to Landing Page
            setCurrentPlatform(AppPlatform.HOME);
        }
    };

    const handleScholarViewChange = (view: AppView) => {
        if (view === AppView.CODE_ZENIX) {
            setCurrentPlatform(AppPlatform.CODE_ZENIX);
        } else if (view === AppView.ZENIX_MIND_BUILDER) {
            setCurrentPlatform(AppPlatform.ZENIX_MIND);
        } else {
            setCurrentScholarView(view);
        }
    };

    const NavItem = ({ view, icon: Icon, label, mobile = false }: { view: AppView; icon: any; label: string; mobile?: boolean }) => (
        <button
            onClick={() => {
                setCurrentScholarView(view);
                setMobileMenuOpen(false);
            }}
            className={`relative flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300 group
        ${mobile ? 'flex-col gap-1 py-2 px-1 justify-center text-center w-full' : 'w-full'}
        ${currentScholarView === view
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30'
                    : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }
      ${sidebarCollapsed && !mobile ? 'justify-center px-2' : ''}
      `}
            title={sidebarCollapsed ? label : ''}
        >
            <Icon size={mobile ? 20 : 20} className={`transition-transform duration-300 ${!mobile && currentScholarView === view ? 'scale-110' : ''}`} />

            {!sidebarCollapsed && (
                <span className={`${mobile ? 'text-[10px]' : 'text-sm font-semibold'} transition-opacity duration-200`}>{label}</span>
            )}

            {!mobile && currentScholarView === view && !sidebarCollapsed && (
                <div className="absolute right-2 w-1.5 h-1.5 bg-white rounded-full animate-pulse"></div>
            )}
        </button>
    );

    // --- RENDER LOGIC ---

    if (!currentUser) {
        if (showLanding) {
            return <HomePage onGetStarted={() => setShowLanding(false)} />;
        }
        return <Auth onLoginSuccess={handleLoginSuccess} onBack={() => setShowLanding(true)} />;
    }

    // Specialized Dashboards (Skip Landing Page)
    if (currentPlatform === AppPlatform.TEACHER_DASH) {
        return <TeacherDashboard user={currentUser} onLogout={handleLogout} />;
    }

    if (currentPlatform === AppPlatform.STUDENT_DASH) {
        return <StudentDashboard user={currentUser} onLogout={handleLogout} />;
    }

    // 1. HOME HUB (For standard users, Admin, & Premium)
    if (currentPlatform === AppPlatform.HOME) {
        return (
            <LandingPage
                user={currentUser}
                onSelectPlatform={setCurrentPlatform}
                onLogout={handleLogout}
            />
        );
    }

    // 2. CODE ZENIX (Standalone)
    if (currentPlatform === AppPlatform.CODE_ZENIX) {
        return <CodeForge onBack={() => setCurrentPlatform(AppPlatform.HOME)} />;
    }

    // 3. ZENIX MIND (Standalone)
    if (currentPlatform === AppPlatform.ZENIX_MIND) {
        return <ResumeBuilder user={currentUser} onBack={() => setCurrentPlatform(AppPlatform.HOME)} />;
    }

    // 4. ADMIN (Standalone)
    if (currentPlatform === AppPlatform.ADMIN) {
        return <AdminDashboard onBack={() => setCurrentPlatform(AppPlatform.HOME)} />;
    }

    // 5. ZENIX OS (Student OS - Sidebar Layout) - STANDARD USER
    if (currentPlatform === AppPlatform.ZENIX_OS) {
        const renderScholarContent = () => {
            switch (currentScholarView) {
                case AppView.DASHBOARD: return <Dashboard user={currentUser} onChangeView={handleScholarViewChange} />;
                case AppView.STUDY_BUDDY: return <StudyBuddy />;
                case AppView.WEB_SEARCH: return <WebSearch />;
                case AppView.SOCIAL: return <SocialHub currentUser={currentUser} />;
                case AppView.TRANSLATOR: return <Translator />;
                case AppView.TRANSCRIBER: return <Transcriber />;
                case AppView.VOICE_ASSISTANT: return <VoiceAssistant />;
                default: return <Dashboard user={currentUser} onChangeView={handleScholarViewChange} />;
            }
        };

        return (
            <div className="flex flex-col md:flex-row h-screen w-full bg-slate-50 dark:bg-slate-950 font-sans overflow-hidden transition-colors duration-300">
                {/* DESKTOP SIDEBAR */}
                <aside className={`hidden md:flex bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex-col p-4 flex-shrink-0 z-30 shadow-lg transition-all duration-300 ease-in-out ${sidebarCollapsed ? 'w-20' : 'w-72'}`}>
                    <div className={`flex items-center ${sidebarCollapsed ? 'justify-center flex-col gap-4' : 'justify-between'} mb-6 mt-2`}>
                        <div className="flex items-center gap-3">
                            <div className="bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 text-white p-2.5 rounded-xl shadow-lg shadow-indigo-500/20">
                                <GraduationCap size={26} strokeWidth={2.5} />
                            </div>
                            {!sidebarCollapsed && (
                                <div>
                                    <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight leading-none">Zenix AI</h1>
                                    <p className="text-[10px] font-bold text-indigo-500 dark:text-indigo-400 uppercase tracking-widest mt-1">Student OS</p>
                                </div>
                            )}
                        </div>

                        <button
                            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                            {sidebarCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
                        </button>
                    </div>

                    <nav className="flex-1 space-y-1 overflow-y-auto pr-1 custom-scrollbar">
                        <NavItem view={AppView.DASHBOARD} icon={LayoutDashboard} label="Dashboard" />

                        {!sidebarCollapsed && <div className="px-4 mt-6 mb-2"><span className="text-xs font-bold text-slate-500 dark:text-slate-500 uppercase tracking-wider">Learn</span></div>}
                        <NavItem view={AppView.STUDY_BUDDY} icon={BookOpen} label="Zenix Tutor" />
                        <NavItem view={AppView.WEB_SEARCH} icon={Globe} label="Research" />
                        <NavItem view={AppView.VOICE_ASSISTANT} icon={Headphones} label="Zenix Voice" />

                        {!sidebarCollapsed && <div className="px-4 mt-6 mb-2"><span className="text-xs font-bold text-slate-500 dark:text-slate-500 uppercase tracking-wider">Connect & Tools</span></div>}
                        <NavItem view={AppView.SOCIAL} icon={Users} label="Study Groups" />
                        <NavItem view={AppView.TRANSLATOR} icon={Languages} label="Translator" />
                    </nav>

                    <div className="mt-auto pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                        <button
                            onClick={toggleTheme}
                            className={`w-full flex items-center gap-3 px-4 py-2 text-slate-500 dark:text-slate-400 bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white rounded-xl transition-all duration-200 text-sm font-semibold ${sidebarCollapsed ? 'justify-center px-2' : ''}`}
                        >
                            {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
                            {!sidebarCollapsed && <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>}
                        </button>

                        <button
                            onClick={() => setCurrentPlatform(AppPlatform.HOME)}
                            className={`w-full flex items-center gap-2 px-4 py-2 text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white rounded-xl transition-all duration-200 text-sm font-semibold group border border-slate-200 dark:border-slate-800 ${sidebarCollapsed ? 'justify-center px-2' : ''}`}
                        >
                            <ChevronLeft size={16} />
                            {!sidebarCollapsed && <span>Back to Home</span>}
                        </button>
                    </div>
                </aside>

                {/* MOBILE HEADER */}
                <div className="md:hidden bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between z-30 sticky top-0 h-16 flex-shrink-0 transition-colors duration-300">
                    <div className="flex items-center gap-2">
                        <div className="bg-indigo-600 text-white p-1.5 rounded-lg">
                            <GraduationCap size={20} />
                        </div>
                        <h1 className="font-bold text-slate-900 dark:text-white">Zenix AI</h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <button onClick={toggleTheme} className="text-slate-500 dark:text-slate-400">
                            {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
                        </button>
                        <button onClick={() => setCurrentPlatform(AppPlatform.HOME)} className="text-xs font-bold text-indigo-600 dark:text-indigo-400">Exit</button>
                    </div>
                </div>

                {/* MAIN CONTENT AREA */}
                <main className="flex-1 overflow-hidden relative flex flex-col transition-all duration-300 bg-slate-50 dark:bg-slate-950">
                    <div className="relative flex-1 z-10 w-full mx-auto min-h-0 flex flex-col pb-20 md:pb-0">
                        {renderScholarContent()}
                    </div>
                </main>

                {/* MOBILE BOTTOM NAV */}
                <div className="md:hidden bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 pb-safe z-30 fixed bottom-0 left-0 right-0 h-16 transition-colors duration-300">
                    <div className="grid grid-cols-4 gap-1 p-2 h-full">
                        <NavItem view={AppView.DASHBOARD} icon={LayoutDashboard} label="Home" mobile />
                        <NavItem view={AppView.STUDY_BUDDY} icon={BookOpen} label="Tutor" mobile />
                        <NavItem view={AppView.WEB_SEARCH} icon={Globe} label="Search" mobile />

                        <button
                            onClick={() => setMobileMenuOpen(true)}
                            className={`flex flex-col items-center gap-1 py-2 px-1 rounded-xl transition-all ${[AppView.SOCIAL, AppView.VOICE_ASSISTANT].includes(currentScholarView) ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-500'
                                }`}
                        >
                            <Menu size={20} />
                            <span className="text-[10px]">More</span>
                        </button>
                    </div>
                </div>

                {/* MOBILE TOOLS DRAWER */}
                {mobileMenuOpen && (
                    <div className="fixed inset-0 z-50 bg-black/70 md:hidden flex flex-col justify-end" onClick={() => setMobileMenuOpen(false)}>
                        <div className="bg-white dark:bg-slate-900 rounded-t-2xl p-4 animate-in slide-in-from-bottom-10 border-t border-slate-200 dark:border-slate-800 transition-colors duration-300" onClick={e => e.stopPropagation()}>
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="font-bold text-slate-900 dark:text-white">More Apps</h3>
                                <button onClick={() => setMobileMenuOpen(false)} className="p-2 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-full"><X size={16} /></button>
                            </div>
                            <div className="space-y-2 mb-safe">
                                <NavItem view={AppView.SOCIAL} icon={Users} label="Study Groups" />
                                <NavItem view={AppView.VOICE_ASSISTANT} icon={Headphones} label="Zenix Voice" />
                                <NavItem view={AppView.TRANSLATOR} icon={Languages} label="Translator" />
                                <div className="h-px bg-slate-200 dark:bg-slate-800 my-2"></div>
                                <button onClick={() => setCurrentPlatform(AppPlatform.HOME)} className="w-full text-center py-3 text-sm font-bold text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white">Back to Home Hub</button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    return <div>Unknown State</div>;
};

const App: React.FC = () => {
    return (
        <ThemeProvider>
            <AppContent />
        </ThemeProvider>
    );
};

export default App;
