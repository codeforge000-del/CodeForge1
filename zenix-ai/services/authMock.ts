
import { UserProfile, UserStats, ActivityLog } from "../types";
import { COUNTRIES } from "../data/countries";

const USERS_STORAGE_KEY = 'scholar_users';
const SESSION_STORAGE_KEY = 'scholar_session_user';
const LOGS_STORAGE_KEY = 'scholar_system_logs';

const INITIAL_STATS: UserStats = {
  xp: 1250,
  level: 5,
  streakDays: 3,
  coins: 450,
  rankTitle: 'Script Kiddie',
  problemsSolved: 12,
  hoursStudied: 24.5,
  resumeScore: 65
};

const INITIAL_RESUME = {
  summary: "Computer Science student passionate about AI and Web Development.",
  skills: ["JavaScript", "React", "Python"],
  education: [{ school: "Tech University", degree: "B.Sc Computer Science", year: "2025" }],
  experience: [],
  projects: []
};

// Seed initial users if empty
const SEED_USERS: UserProfile[] = [
  { 
    id: 'admin1', 
    username: 'admin', 
    password: '123', 
    role: 'admin',
    displayName: 'System Admin', 
    phone: '0000000000', 
    avatar: 'bg-slate-900', 
    country: 'United States', 
    timezone: 'UTC', 
    status: 'online',
    stats: { ...INITIAL_STATS, rankTitle: 'Administrator' },
    resume: INITIAL_RESUME,
    friends: [],
    friendRequests: [],
    blockedUsers: []
  },
  { 
    id: 'teacher1', 
    username: 'teacher', 
    password: '123', 
    role: 'teacher',
    displayName: 'Prof. Albus', 
    phone: '1112223333', 
    avatar: 'bg-emerald-600', 
    country: 'United Kingdom', 
    timezone: 'Europe/London', 
    status: 'online',
    stats: INITIAL_STATS,
    resume: INITIAL_RESUME,
    friends: [],
    friendRequests: [],
    blockedUsers: []
  },
  { 
    id: 'student1', 
    username: 'student', 
    password: '123', 
    role: 'student',
    displayName: 'Harry Potter', 
    phone: '4445556666', 
    avatar: 'bg-red-500', 
    country: 'United Kingdom', 
    timezone: 'Europe/London', 
    status: 'online',
    stats: { ...INITIAL_STATS, xp: 5000, level: 12, rankTitle: 'Code Ninja', resumeScore: 82 },
    resume: INITIAL_RESUME,
    friends: [],
    friendRequests: [],
    blockedUsers: []
  },
  { 
    id: 'u1', 
    username: 'alice', 
    password: '123', 
    role: 'student',
    displayName: 'Alice Chen', 
    phone: '1234567890', 
    avatar: 'bg-pink-500', 
    country: 'United States', 
    timezone: 'America/New_York', 
    status: 'online',
    stats: { ...INITIAL_STATS, xp: 5000, level: 12, rankTitle: 'Code Ninja', resumeScore: 82 },
    resume: INITIAL_RESUME,
    friends: [],
    friendRequests: [],
    blockedUsers: []
  },
  { 
    id: 'u2', 
    username: 'bob', 
    password: '123', 
    role: 'student',
    displayName: 'Bob Smith', 
    phone: '9876543210', 
    avatar: 'bg-blue-500', 
    country: 'United Kingdom', 
    timezone: 'Europe/London', 
    status: 'studying',
    stats: { ...INITIAL_STATS },
    resume: INITIAL_RESUME,
    friends: [],
    friendRequests: [],
    blockedUsers: []
  },
];

export const getAllUsers = (): UserProfile[] => {
  const stored = localStorage.getItem(USERS_STORAGE_KEY);
  if (!stored) {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(SEED_USERS));
    return SEED_USERS;
  }
  return JSON.parse(stored);
};

export const registerUser = (userData: Partial<UserProfile>): { success: boolean; message?: string; user?: UserProfile } => {
  const users = getAllUsers();
  
  if (users.find(u => u.username === userData.username)) {
    return { success: false, message: "Username already taken." };
  }
  
  const countryData = COUNTRIES.find(c => c.name === userData.country);
  const timezone = countryData ? countryData.timezone : 'UTC';

  const newUser: UserProfile = {
    id: `user_${Date.now()}`,
    username: userData.username!,
    password: userData.password!,
    role: userData.role || 'student',
    displayName: userData.displayName!,
    phone: userData.phone!,
    country: userData.country!,
    timezone: timezone,
    avatar: `bg-${['indigo', 'purple', 'pink', 'rose', 'orange', 'emerald', 'teal', 'cyan'][Math.floor(Math.random() * 8)]}-500`,
    status: 'online',
    stats: INITIAL_STATS,
    resume: INITIAL_RESUME,
    friends: [],
    friendRequests: [],
    blockedUsers: []
  };

  users.push(newUser);
  localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(newUser));
  addSystemLog('User Registration', `New user ${newUser.username} registered.`, 'info');
  
  return { success: true, user: newUser };
};

export const loginUser = (username: string, password: string): { success: boolean; message?: string; user?: UserProfile } => {
  const users = getAllUsers();
  const user = users.find(u => u.username === username && u.password === password);

  if (!user) {
    return { success: false, message: "Invalid username or password." };
  }

  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
  addSystemLog('User Login', `${user.username} logged in.`, 'info');
  return { success: true, user };
};

export const logoutUser = () => {
  localStorage.removeItem(SESSION_STORAGE_KEY);
};

export const getCurrentUser = (): UserProfile | null => {
  const stored = localStorage.getItem(SESSION_STORAGE_KEY);
  return stored ? JSON.parse(stored) : null;
};

export const updateUserTimezone = (userId: string, timezone: string) => {
  if (!timezone) return;
  const users = getAllUsers();
  const userIndex = users.findIndex(u => u.id === userId);
  
  if (userIndex !== -1) {
    if (users[userIndex].timezone !== timezone) {
        users[userIndex].timezone = timezone;
        localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
    }
    const sessionUser = getCurrentUser();
    if (sessionUser && sessionUser.id === userId && sessionUser.timezone !== timezone) {
      sessionUser.timezone = timezone;
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessionUser));
    }
  }
};

export const updateUserStats = (userId: string, newStats: Partial<UserStats>) => {
  const users = getAllUsers();
  const index = users.findIndex(u => u.id === userId);
  if (index !== -1) {
    users[index].stats = { ...users[index].stats, ...newStats };
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
    
    const session = getCurrentUser();
    if (session && session.id === userId) {
       session.stats = users[index].stats;
       localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
    return users[index];
  }
  return null;
};

export const updateUserResume = (userId: string, resume: any) => {
    const users = getAllUsers();
    const index = users.findIndex(u => u.id === userId);
    if (index !== -1) {
        users[index].resume = resume;
        localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
        
        const session = getCurrentUser();
        if (session && session.id === userId) {
            session.resume = resume;
            localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
        }
    }
};

// --- System Logs ---
export const getSystemLogs = (): ActivityLog[] => {
    const stored = localStorage.getItem(LOGS_STORAGE_KEY);
    if (!stored) return [
        { id: '1', action: 'System Init', details: 'Dashboard loaded successfully', timestamp: Date.now(), type: 'success' }
    ];
    return JSON.parse(stored);
};

export const addSystemLog = (action: string, details: string, type: 'success' | 'warning' | 'info') => {
    const logs = getSystemLogs();
    const newLog: ActivityLog = { id: Date.now().toString(), action, details, timestamp: Date.now(), type };
    // Keep last 50 logs
    const updated = [newLog, ...logs].slice(0, 50);
    localStorage.setItem(LOGS_STORAGE_KEY, JSON.stringify(updated));
    return newLog;
};

export const clearSystemLogs = () => {
    localStorage.removeItem(LOGS_STORAGE_KEY);
};

export const resetDatabase = () => {
    localStorage.clear();
    window.location.reload();
};
