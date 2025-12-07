
export enum AppPlatform {
  HOME = 'HOME',
  ZENIX_OS = 'ZENIX_OS', // Was SCHOLAR_AI
  CODE_ZENIX = 'CODE_ZENIX', // Was CODE_FORGE
  ZENIX_MIND = 'ZENIX_MIND', // Was RESUMIND
  ADMIN = 'ADMIN',
  TEACHER_DASH = 'TEACHER_DASH',
  STUDENT_DASH = 'STUDENT_DASH'
}

export enum AppView {
  DASHBOARD = 'DASHBOARD',
  STUDY_BUDDY = 'STUDY_BUDDY',
  WEB_SEARCH = 'WEB_SEARCH',
  TRANSLATOR = 'TRANSLATOR',
  TRANSCRIBER = 'TRANSCRIBER',
  VOICE_ASSISTANT = 'VOICE_ASSISTANT',
  SOCIAL = 'SOCIAL',
  CODE_ZENIX = 'CODE_ZENIX', // Was CODE_FORGE
  ZENIX_MIND_BUILDER = 'ZENIX_MIND_BUILDER', // Was RESUME_BUILDER
  CONTESTS = 'CONTESTS',
  CLASSROOM = 'CLASSROOM'
}

export type UserRole = 'student' | 'admin' | 'teacher' | 'professional';

export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export interface Attachment {
  name: string;
  mimeType: string;
  data: string; // Base64 encoded data
}

export interface Source {
  title: string;
  uri: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  attachments?: Attachment[];
  sources?: Source[];
  timestamp: number;
}

export interface StudySession {
  id: string;
  userId: string;
  title: string;
  lastMessagePreview: string;
  timestamp: number;
}

export interface SearchResult {
  text: string;
  sources: Source[];
}

export interface UserStats {
  streak: number;
  xp: number;
  level: number;
  streakDays: number;
  coins: number;
  rankTitle: string;
  problemsSolved: number;
  hoursStudied: number;
  resumeScore: number;
}

export interface ResumeProfile {
  summary: string;
  skills: string[];
  education: { school: string; degree: string; year: string }[];
  experience: { company: string; role: string; duration: string; details: string }[];
  projects: { name: string; tech: string; description: string }[];
}

export interface UserProfile {
  id: string;
  username: string;
  password?: string;
  role: UserRole;
  displayName: string;
  phone: string;
  avatar: string;
  country: string;
  timezone: string;
  status: 'online' | 'offline' | 'studying';
  stats: UserStats;
  resume?: ResumeProfile;
  friends: string[];
  friendRequests: string[];
  blockedUsers: string[];
}

export interface SocialMessage {
  id: string;
  senderId: string;
  text?: string;
  type: 'text' | 'audio' | 'image' | 'video' | 'file' | 'system';
  media?: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  timestamp: number;
}

export interface ChatSession {
  id: string;
  type: 'direct' | 'group';
  participants: string[];
  name?: string;
  privacy?: 'public' | 'private';
  admins?: string[];
  joinRequests?: string[];
  messages: SocialMessage[];
  unreadCount: number;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  timestamp: number;
  type: 'message' | 'call' | 'system';
}

export interface TestCase {
  input: string;
  expectedOutput: string;
  hidden?: boolean;
}

export interface CodingProblem {
  id: string;
  title: string;
  slug?: string;
  difficulty: Difficulty;
  description: string;
  example: string;
  constraints: string;
  explanation: string;
  starterCode: string;
  solutionCode?: string;
  codeSkeletons?: {
    javascript?: string;
    python?: string;
    cpp?: string;
    java?: string;
    c?: string;
  };
  driverCodes?: {
    javascript?: string;
    python?: string;
    cpp?: string;
    java?: string;
    c?: string;
  };
  referenceSolutions?: {
    python?: string;
    javascript?: string;
  };
  testCases: TestCase[];
  visualization?: string;
  tags: string[];
  likes?: number;
  dislikes?: number;
  createdBy?: string;
  createdAt?: number;
}

export interface Contest {
  id: string;
  title: string;
  description: string;
  creatorId: string;
  problemIds: string[];
  assignedGroups: string[]; // Group IDs
  startDate: number;
  endDate: number;
  isActive: boolean;
}

export interface Submission {
  id: string;
  contestId: string;
  problemId: string;
  studentId: string;
  code: string;
  language: string;
  status: 'Accepted' | 'Wrong Answer' | 'Runtime Error';
  timestamp: number;
}

export interface ActivityLog {
  id: string;
  action: string;
  details: string;
  timestamp: number;
  type: 'success' | 'warning' | 'info';
}

export interface AiLog {
  id: string;
  timestamp: number;
  userId: string;
  tool: string;
  inputType: 'text' | 'voice' | 'image';
  inputContent: string;
  outputContent: string;
}
