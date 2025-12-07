
import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { 
  ArrowLeft, 
  Edit3, 
  Square, 
  StopCircle,
  Users,
  Bot,
  ChevronLeft, 
  Save, 
  Plus, 
  Trash2, 
  FileText,
  Briefcase, 
  GraduationCap, 
  Code, 
  CheckCircle2, 
  Zap, 
  BrainCircuit, 
  PenTool, 
  MicOff, 
  MessageSquare, 
  PhoneOff,
  Eye,
  Download,
  Sparkles,
  Loader2,
  Play,
  Mic
} from 'lucide-react';
import MarkdownRenderer from './MarkdownRenderer';
import { UserProfile, ResumeProfile } from '../types';
import {
    analyzeResume, generateResumeBullet, connectToInterviewSession
} from '../services/gemini';
import { LiveServerMessage } from '@google/genai';
import { updateUserResume } from '../services/authService';

interface ResumeBuilderProps {
    user: UserProfile;
    onBack: () => void;
}

export const ResumeBuilder: React.FC<ResumeBuilderProps> = ({ user, onBack }) => {
    const [resume, setResume] = useState<ResumeProfile>(user.resume || {
        summary: '',
        skills: [],
        education: [],
        experience: [],
        projects: []
    });
    const [activeTab, setActiveTab] = useState<'edit' | 'preview' | 'analysis' | 'interview'>('edit');
    const [loading, setLoading] = useState(false);
    const [analysis, setAnalysis] = useState<any>(null);
    const [optimizingIndex, setOptimizingIndex] = useState<number | null>(null);

    // Live Interview State
    const [interviewStatus, setInterviewStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
    const [transcript, setTranscript] = useState<{ role: 'user' | 'interviewer'; text: string }[]>([]);
    const [currentUserSpeech, setCurrentUserSpeech] = useState('');
    const [currentInterviewerSpeech, setCurrentInterviewerSpeech] = useState('');
    const [isMuted, setIsMuted] = useState(false);
    const interviewEndRef = useRef<HTMLDivElement>(null);

    // Audio refs for live interview
    const sessionRef = useRef<any>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const mediaStreamRef = useRef<MediaStream | null>(null);
    const gainNodeRef = useRef<GainNode | null>(null);
    const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const processorRef = useRef<ScriptProcessorNode | null>(null);
    const nextStartTimeRef = useRef<number>(0);
    const audioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

    useEffect(() => {
        interviewEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [transcript, currentUserSpeech, currentInterviewerSpeech]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            stopInterview();
        };
    }, []);

    const startInterview = async () => {
        if (interviewStatus === 'connected' || interviewStatus === 'connecting') return;

        setInterviewStatus('connecting');
        setTranscript([]);
        setCurrentUserSpeech('');
        setCurrentInterviewerSpeech('');

        try {
            // Initialize Audio Context
            const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
            const audioCtx = new AudioContextClass({ sampleRate: 24000 });
            audioContextRef.current = audioCtx;
            nextStartTimeRef.current = audioCtx.currentTime;

            // Create Volume Gain Node
            const gainNode = audioCtx.createGain();
            gainNode.gain.value = 1.0;
            gainNode.connect(audioCtx.destination);
            gainNodeRef.current = gainNode;

            // Get User Media
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaStreamRef.current = stream;

            // Connect to Gemini Live Interview Session
            const session = await connectToInterviewSession({
                onopen: () => {
                    console.log("Interview Session Opened");
                    setInterviewStatus('connected');

                    // Setup Input Streaming
                    const inputCtx = new AudioContextClass({ sampleRate: 16000 });
                    const source = inputCtx.createMediaStreamSource(stream);
                    const processor = inputCtx.createScriptProcessor(4096, 1, 1);

                    processor.onaudioprocess = (e: AudioProcessingEvent) => {
                        if (isMuted) return;

                        const inputData = e.inputBuffer.getChannelData(0);
                        const pcmData = new Int16Array(inputData.length);
                        for (let i = 0; i < inputData.length; i++) {
                            pcmData[i] = inputData[i] * 32768;
                        }

                        // Base64 encode
                        let binary = '';
                        const bytes = new Uint8Array(pcmData.buffer);
                        for (let i = 0; i < bytes.byteLength; i++) {
                            binary += String.fromCharCode(bytes[i]);
                        }
                        const base64 = btoa(binary);

                        sessionRef.current?.sendRealtimeInput({
                            media: {
                                mimeType: 'audio/pcm;rate=16000',
                                data: base64
                            }
                        });
                    };

                    source.connect(processor);
                    processor.connect(inputCtx.destination);
                    sourceNodeRef.current = source;
                    processorRef.current = processor;
                },
                onmessage: (msg: LiveServerMessage) => {
                    // Handle audio output from serverContent.modelTurn
                    const base64Audio = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
                    if (base64Audio && audioCtx && gainNodeRef.current) {
                        // Decode base64 to ArrayBuffer
                        const binaryString = atob(base64Audio);
                        const len = binaryString.length;
                        const bytes = new Uint8Array(len);
                        for (let i = 0; i < len; i++) {
                            bytes[i] = binaryString.charCodeAt(i);
                        }

                        // Convert raw PCM (Int16) to Float32 AudioBuffer
                        const dataInt16 = new Int16Array(bytes.buffer);
                        const buffer = audioCtx.createBuffer(1, dataInt16.length, 24000);
                        const channelData = buffer.getChannelData(0);
                        for (let i = 0; i < dataInt16.length; i++) {
                            channelData[i] = dataInt16[i] / 32768.0;
                        }

                        // Play via Gain Node
                        const audioSource = audioCtx.createBufferSource();
                        audioSource.buffer = buffer;
                        audioSource.connect(gainNodeRef.current);

                        // Schedule - ensure we don't schedule in the past
                        if (nextStartTimeRef.current < audioCtx.currentTime) {
                            nextStartTimeRef.current = audioCtx.currentTime;
                        }
                        audioSource.start(nextStartTimeRef.current);
                        nextStartTimeRef.current += buffer.duration;

                        // Track audio sources for cleanup
                        audioSourcesRef.current.add(audioSource);
                        audioSource.onended = () => {
                            audioSourcesRef.current.delete(audioSource);
                        };
                    }

                    // Handle transcription
                    if (msg.serverContent) {
                        const content = msg.serverContent as any;

                        // Handle input transcription (user speech)
                        if (content.inputTranscription?.text) {
                            setCurrentUserSpeech(prev => prev + content.inputTranscription.text);
                        }

                        // Handle output transcription (interviewer speech)
                        if (content.outputTranscription?.text) {
                            setCurrentInterviewerSpeech(prev => prev + content.outputTranscription.text);
                        }

                        // Handle turn complete - save interviewer response
                        if (content.turnComplete) {
                            setCurrentInterviewerSpeech(prev => {
                                if (prev.trim()) {
                                    setTranscript(t => [...t, { role: 'interviewer', text: prev.trim() }]);
                                }
                                return '';
                            });
                        }

                        // Handle interrupted (user started speaking) - stop audio and save user speech
                        if (content.interrupted) {
                            // Stop all playing audio immediately
                            audioSourcesRef.current.forEach(s => {
                                try { s.stop(); } catch (e) { }
                            });
                            audioSourcesRef.current.clear();
                            if (audioCtx) {
                                nextStartTimeRef.current = audioCtx.currentTime;
                            }

                            setCurrentUserSpeech(prev => {
                                if (prev.trim()) {
                                    setTranscript(t => [...t, { role: 'user', text: prev.trim() }]);
                                }
                                return '';
                            });
                        }
                    }
                },
                onerror: (error: any) => {
                    console.error("Interview Session Error:", error);
                    setInterviewStatus('error');
                },
                onclose: () => {
                    console.log("Interview Session Closed");
                    setInterviewStatus('idle');
                }
            }, resume);

            sessionRef.current = session;
        } catch (err) {
            console.error("Failed to start interview:", err);
            setInterviewStatus('error');
            alert("Failed to start interview. Please check microphone permissions.");
        }
    };

    const stopInterview = () => {
        // Stop all playing audio
        audioSourcesRef.current.forEach(s => {
            try { s.stop(); } catch (e) { }
        });
        audioSourcesRef.current.clear();

        // Close session
        sessionRef.current?.close();
        sessionRef.current = null;

        // Stop media stream
        mediaStreamRef.current?.getTracks().forEach(track => track.stop());
        mediaStreamRef.current = null;

        // Disconnect audio nodes
        processorRef.current?.disconnect();
        sourceNodeRef.current?.disconnect();

        // Close audio context
        audioContextRef.current?.close();
        audioContextRef.current = null;

        // Save final transcripts using functional updates to get latest state
        setCurrentUserSpeech(prev => {
            if (prev.trim()) {
                setTranscript(t => [...t, { role: 'user', text: prev.trim() }]);
            }
            return '';
        });
        setCurrentInterviewerSpeech(prev => {
            if (prev.trim()) {
                setTranscript(t => [...t, { role: 'interviewer', text: prev.trim() }]);
            }
            return '';
        });

        setInterviewStatus('idle');
    };

    const toggleMute = () => {
        setIsMuted(!isMuted);
    };

    const handleSave = async () => {
        try {
            // Save to local auth service
            await updateUserResume(user.id, resume);

            // Also save to database
            await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/resumes`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user_id: user.id,
                    profile_data: resume,
                    analysis_result: analysis
                })
            });

            alert("Resume saved successfully!");
        } catch (error) {
            console.error('Save error:', error);
            alert("Failed to save resume.");
        }
    };

    const handleAnalyze = async () => {
        setLoading(true);
        setActiveTab('analysis');
        try {
            const res = await analyzeResume(resume);
            setAnalysis(res);
        } catch (e) {
            console.error(e);
            alert("Analysis failed.");
        } finally {
            setLoading(false);
        }
    };

    const handleOptimizeExperience = async (index: number) => {
        const exp = resume.experience[index];
        if (!exp.role || !exp.details) return;

        setOptimizingIndex(index);
        try {
            const betterBullet = await generateResumeBullet(exp.role, exp.details);
            const newExp = [...resume.experience];
            newExp[index].details = betterBullet;
            setResume({ ...resume, experience: newExp });
        } catch (e) {
            console.error(e);
        } finally {
            setOptimizingIndex(null);
        }
    };

    // Helper to update simple fields
    const updateField = (field: keyof ResumeProfile, value: any) => {
        setResume(prev => ({ ...prev, [field]: value }));
    };

    const handleDownload = async () => {
        try {
            // First save to database
            const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/resumes`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user_id: user.id,
                    profile_data: resume,
                    analysis_result: analysis
                })
            });

            if (!response.ok) {
                throw new Error('Failed to save resume');
            }

            // Then download from backend
            const downloadUrl = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/resumes/${user.id}/download`;
            const a = document.createElement('a');
            a.href = downloadUrl;
            a.download = `${(user.displayName || user.username || 'Resume').replace(/\s+/g, '_')}_Resume.html`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        } catch (error) {
            console.error('Download error:', error);
            alert('Failed to download resume. Please try again.');
        }
    };

    // List helpers
    const addEducation = () => setResume(prev => ({ ...prev, education: [...prev.education, { school: '', degree: '', year: '' }] }));
    const removeEducation = (i: number) => setResume(prev => ({ ...prev, education: prev.education.filter((_, idx) => idx !== i) }));

    const addExperience = () => setResume(prev => ({ ...prev, experience: [...prev.experience, { company: '', role: '', duration: '', details: '' }] }));
    const removeExperience = (i: number) => setResume(prev => ({ ...prev, experience: prev.experience.filter((_, idx) => idx !== i) }));

    const addProject = () => setResume(prev => ({ ...prev, projects: [...prev.projects, { name: '', tech: '', description: '' }] }));
    const removeProject = (i: number) => setResume(prev => ({ ...prev, projects: prev.projects.filter((_, idx) => idx !== i) }));

    // Skills input handler
    const [skillInput, setSkillInput] = useState('');
    const addSkill = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && skillInput.trim()) {
            e.preventDefault();
            if (!resume.skills.includes(skillInput.trim())) {
                setResume(prev => ({ ...prev, skills: [...prev.skills, skillInput.trim()] }));
            }
            setSkillInput('');
        }
    };
    const removeSkill = (s: string) => setResume(prev => ({ ...prev, skills: prev.skills.filter(skill => skill !== s) }));

    return (
        <div className="h-screen bg-slate-950 flex flex-col font-sans overflow-hidden text-slate-300">
            {/* Header */}
            <header className="h-16 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-6 shrink-0 z-20">
                <div className="flex items-center gap-4">
                    <button onClick={onBack} className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors">
                        <ChevronLeft size={20} />
                    </button>
                    <h1 className="text-xl font-bold text-white flex items-center gap-2">
                        <Briefcase className="text-purple-500" /> ZenixMind Builder
                    </h1>
                </div>

                <div className="flex bg-slate-800 p-1 rounded-lg overflow-x-auto no-scrollbar">
                    {[
                        { id: 'edit', label: 'Editor', icon: PenTool },
                        { id: 'preview', label: 'Preview', icon: Eye },
                        { id: 'analysis', label: 'AI Analysis', icon: BrainCircuit },
                        { id: 'interview', label: 'Mock Interview', icon: MessageSquare },
                    ].map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id as any)}
                            className={`flex items-center gap-2 px-4 py-1.5 rounded-md text-sm font-medium transition-all whitespace-nowrap ${activeTab === tab.id ? 'bg-slate-700 text-purple-400 shadow-sm' : 'text-slate-500 hover:text-slate-300'
                                }`}
                        >
                            <tab.icon size={16} /> {tab.label}
                        </button>
                    ))}
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={handleDownload}
                        className="px-4 py-2 bg-green-900/30 text-green-400 hover:bg-green-900/50 rounded-lg text-sm font-bold flex items-center gap-2 transition-colors border border-green-500/30"
                    >
                        <Download size={18} /> Download
                    </button>
                    <button
                        onClick={handleAnalyze}
                        className="px-4 py-2 bg-purple-900/30 text-purple-400 hover:bg-purple-900/50 rounded-lg text-sm font-bold flex items-center gap-2 transition-colors border border-purple-500/30"
                    >
                        <Sparkles size={18} /> Analyze
                    </button>
                    <button
                        onClick={handleSave}
                        className="px-4 py-2 bg-slate-800 text-white hover:bg-slate-700 rounded-lg text-sm font-bold flex items-center gap-2 transition-colors shadow-lg shadow-slate-900/50 border border-slate-700"
                    >
                        <Save size={18} /> Save
                    </button>
                </div>
            </header>

            <main className="flex-1 overflow-hidden relative">
                <div className="h-full overflow-y-auto p-6 md:p-8 custom-scrollbar">
                    <div className="max-w-5xl mx-auto">

                        {activeTab === 'edit' && (
                            <div className="space-y-8 pb-20">

                                {/* Personal Info (Read Only) */}
                                <section className="bg-slate-900 rounded-2xl p-6 shadow-sm border border-slate-800">
                                    <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><FileText size={20} className="text-slate-500" /> Personal Info</h2>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                                            <label className="text-xs font-bold text-slate-500 uppercase">Full Name</label>
                                            <div className="text-slate-300 font-medium">{user.displayName}</div>
                                        </div>
                                        <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                                            <label className="text-xs font-bold text-slate-500 uppercase">Contact</label>
                                            <div className="text-slate-300 font-medium">{user.phone} • {user.username}</div>
                                        </div>
                                    </div>
                                </section>

                                {/* Summary */}
                                <section className="bg-slate-900 rounded-2xl p-6 shadow-sm border border-slate-800">
                                    <h2 className="text-lg font-bold text-white mb-4">Professional Summary</h2>
                                    <textarea
                                        value={resume.summary}
                                        onChange={(e) => updateField('summary', e.target.value)}
                                        placeholder="Write a brief summary of your career goals and key achievements..."
                                        className="w-full h-32 p-4 bg-slate-950 border border-slate-800 rounded-xl outline-none focus:border-purple-500 transition-colors text-sm resize-none text-slate-300 placeholder-slate-600"
                                    />
                                </section>

                                {/* Skills */}
                                <section className="bg-slate-900 rounded-2xl p-6 shadow-sm border border-slate-800">
                                    <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><Code size={20} className="text-slate-500" /> Skills</h2>
                                    <div className="flex flex-wrap gap-2 mb-4">
                                        {resume.skills.map((skill, idx) => (
                                            <span key={idx} className="px-3 py-1 bg-purple-900/30 text-purple-400 rounded-full text-sm font-medium border border-purple-500/30 flex items-center gap-1">
                                                {skill}
                                                <button onClick={() => removeSkill(skill)} className="hover:text-purple-300"><Trash2 size={12} /></button>
                                            </span>
                                        ))}
                                        <input
                                            value={skillInput}
                                            onChange={(e) => setSkillInput(e.target.value)}
                                            onKeyDown={addSkill}
                                            placeholder="+ Add skill"
                                            className="px-3 py-1 bg-slate-950 border border-slate-800 rounded-full text-sm outline-none focus:border-purple-500 w-32 text-slate-300 placeholder-slate-600"
                                        />
                                    </div>
                                </section>

                                {/* Experience */}
                                <section className="bg-slate-900 rounded-2xl p-6 shadow-sm border border-slate-800">
                                    <div className="flex justify-between items-center mb-4">
                                        <h2 className="text-lg font-bold text-white flex items-center gap-2"><Briefcase size={20} className="text-slate-500" /> Experience</h2>
                                        <button onClick={addExperience} className="text-sm font-bold text-purple-400 hover:text-purple-300 flex items-center gap-1"><Plus size={16} /> Add Role</button>
                                    </div>
                                    <div className="space-y-4">
                                        {resume.experience.map((exp, idx) => (
                                            <div key={idx} className="p-4 bg-slate-950 rounded-xl border border-slate-800 relative group">
                                                <button onClick={() => removeExperience(idx)} className="absolute top-4 right-4 text-slate-600 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={16} /></button>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                                                    <input placeholder="Role / Job Title" value={exp.role} onChange={(e) => { const n = [...resume.experience]; n[idx].role = e.target.value; setResume({ ...resume, experience: n }) }} className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm outline-none focus:border-purple-500 text-slate-300 placeholder-slate-600" />
                                                    <input placeholder="Company" value={exp.company} onChange={(e) => { const n = [...resume.experience]; n[idx].company = e.target.value; setResume({ ...resume, experience: n }) }} className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm outline-none focus:border-purple-500 text-slate-300 placeholder-slate-600" />
                                                </div>
                                                <div className="mb-3">
                                                    <input placeholder="Duration (e.g. Jan 2023 - Present)" value={exp.duration} onChange={(e) => { const n = [...resume.experience]; n[idx].duration = e.target.value; setResume({ ...resume, experience: n }) }} className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm outline-none focus:border-purple-500 text-slate-300 placeholder-slate-600" />
                                                </div>
                                                <div className="relative">
                                                    <textarea
                                                        placeholder="Describe your responsibilities and achievements..."
                                                        value={exp.details}
                                                        onChange={(e) => { const n = [...resume.experience]; n[idx].details = e.target.value; setResume({ ...resume, experience: n }) }}
                                                        className="w-full h-24 bg-slate-900 border border-slate-800 rounded-lg p-3 text-sm outline-none focus:border-purple-500 resize-none pr-12 text-slate-300 placeholder-slate-600"
                                                    />
                                                    <button
                                                        onClick={() => handleOptimizeExperience(idx)}
                                                        disabled={optimizingIndex === idx || !exp.role}
                                                        className="absolute bottom-3 right-3 p-1.5 bg-purple-900/30 text-purple-400 rounded-lg hover:bg-purple-900/50 transition-colors"
                                                        title="Optimize with AI"
                                                    >
                                                        {optimizingIndex === idx ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </section>

                                {/* Education */}
                                <section className="bg-slate-900 rounded-2xl p-6 shadow-sm border border-slate-800">
                                    <div className="flex justify-between items-center mb-4">
                                        <h2 className="text-lg font-bold text-white flex items-center gap-2"><GraduationCap size={20} className="text-slate-500" /> Education</h2>
                                        <button onClick={addEducation} className="text-sm font-bold text-purple-400 hover:text-purple-300 flex items-center gap-1"><Plus size={16} /> Add Education</button>
                                    </div>
                                    <div className="space-y-4">
                                        {resume.education.map((ed, idx) => (
                                            <div key={idx} className="p-4 bg-slate-950 rounded-xl border border-slate-800 relative group">
                                                <button onClick={() => removeEducation(idx)} className="absolute top-4 right-4 text-slate-600 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={16} /></button>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                                                    <input placeholder="School / University" value={ed.school} onChange={(e) => { const n = [...resume.education]; n[idx].school = e.target.value; setResume({ ...resume, education: n }) }} className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm outline-none focus:border-purple-500 text-slate-300 placeholder-slate-600" />
                                                    <input placeholder="Degree / Major" value={ed.degree} onChange={(e) => { const n = [...resume.education]; n[idx].degree = e.target.value; setResume({ ...resume, education: n }) }} className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm outline-none focus:border-purple-500 text-slate-300 placeholder-slate-600" />
                                                </div>
                                                <input placeholder="Year (e.g. 2025)" value={ed.year} onChange={(e) => { const n = [...resume.education]; n[idx].year = e.target.value; setResume({ ...resume, education: n }) }} className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm outline-none focus:border-purple-500 text-slate-300 placeholder-slate-600" />
                                            </div>
                                        ))}
                                    </div>
                                </section>

                                {/* Projects */}
                                <section className="bg-slate-900 rounded-2xl p-6 shadow-sm border border-slate-800">
                                    <div className="flex justify-between items-center mb-4">
                                        <h2 className="text-lg font-bold text-white flex items-center gap-2"><Zap size={20} className="text-slate-500" /> Projects</h2>
                                        <button onClick={addProject} className="text-sm font-bold text-purple-400 hover:text-purple-300 flex items-center gap-1"><Plus size={16} /> Add Project</button>
                                    </div>
                                    <div className="space-y-4">
                                        {resume.projects.map((proj, idx) => (
                                            <div key={idx} className="p-4 bg-slate-950 rounded-xl border border-slate-800 relative group">
                                                <button onClick={() => removeProject(idx)} className="absolute top-4 right-4 text-slate-600 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={16} /></button>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                                                    <input placeholder="Project Name" value={proj.name} onChange={(e) => { const n = [...resume.projects]; n[idx].name = e.target.value; setResume({ ...resume, projects: n }) }} className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm outline-none focus:border-purple-500 text-slate-300 placeholder-slate-600" />
                                                    <input placeholder="Technologies Used" value={proj.tech} onChange={(e) => { const n = [...resume.projects]; n[idx].tech = e.target.value; setResume({ ...resume, projects: n }) }} className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm outline-none focus:border-purple-500 text-slate-300 placeholder-slate-600" />
                                                </div>
                                                <textarea
                                                    placeholder="Project Description..."
                                                    value={proj.description}
                                                    onChange={(e) => { const n = [...resume.projects]; n[idx].description = e.target.value; setResume({ ...resume, projects: n }) }}
                                                    className="w-full h-20 bg-slate-900 border border-slate-800 rounded-lg p-3 text-sm outline-none focus:border-purple-500 resize-none text-slate-300 placeholder-slate-600"
                                                />
                                            </div>
                                        ))}
                                    </div>
                                </section>
                            </div>
                        )}

                        {activeTab === 'preview' && (
                            <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-4 md:p-8 overflow-auto flex justify-center items-start min-h-[600px]">
                                <div className="bg-white shadow-2xl w-[210mm] min-h-[297mm] p-12 text-slate-800 relative origin-top transform scale-75 md:scale-90 lg:scale-100">
                                    <div className="border-b-4 border-slate-800 pb-8 mb-8">
                                        <h1 className="text-4xl font-extrabold uppercase tracking-tight mb-4 text-slate-900">{user.displayName}</h1>
                                        <div className="flex gap-4 text-sm font-medium text-slate-500">
                                            <span>{user.phone}</span>
                                            <span>•</span>
                                            <span>{user.username}@zenix.ai</span>
                                            <span>•</span>
                                            <span>{user.country}</span>
                                        </div>
                                    </div>

                                    <div className="space-y-8">
                                        {resume.summary && (
                                            <section>
                                                <h2 className="text-sm font-bold uppercase tracking-widest border-b border-slate-200 pb-2 mb-4 text-slate-400">Profile Summary</h2>
                                                <p className="text-slate-700 leading-relaxed text-sm">{resume.summary}</p>
                                            </section>
                                        )}

                                        {resume.skills.length > 0 && (
                                            <section>
                                                <h2 className="text-sm font-bold uppercase tracking-widest border-b border-slate-200 pb-2 mb-4 text-slate-400">Technical Skills</h2>
                                                <div className="flex flex-wrap gap-2">
                                                    {resume.skills.map((s, i) => (
                                                        <span key={i} className="px-3 py-1 bg-slate-100 text-slate-700 text-xs font-bold uppercase tracking-wide rounded">{s}</span>
                                                    ))}
                                                </div>
                                            </section>
                                        )}

                                        {resume.experience.length > 0 && (
                                            <section>
                                                <h2 className="text-sm font-bold uppercase tracking-widest border-b border-slate-200 pb-2 mb-4 text-slate-400">Experience</h2>
                                                <div className="space-y-6">
                                                    {resume.experience.map((exp, i) => (
                                                        <div key={i}>
                                                            <div className="flex justify-between items-baseline mb-1">
                                                                <h3 className="font-bold text-lg text-slate-900">{exp.role}</h3>
                                                                <span className="text-sm font-medium text-slate-500">{exp.duration}</span>
                                                            </div>
                                                            <p className="text-sm font-bold text-slate-600 mb-2 uppercase">{exp.company}</p>
                                                            <p className="text-slate-700 text-sm leading-relaxed whitespace-pre-line">{exp.details}</p>
                                                        </div>
                                                    ))}
                                                </div>
                                            </section>
                                        )}

                                        {resume.projects.length > 0 && (
                                            <section>
                                                <h2 className="text-sm font-bold uppercase tracking-widest border-b border-slate-200 pb-2 mb-4 text-slate-400">Projects</h2>
                                                <div className="space-y-6">
                                                    {resume.projects.map((proj, i) => (
                                                        <div key={i}>
                                                            <div className="flex justify-between items-baseline mb-1">
                                                                <h3 className="font-bold text-base text-slate-900">{proj.name}</h3>
                                                                <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded">{proj.tech}</span>
                                                            </div>
                                                            <p className="text-slate-700 text-sm leading-relaxed">{proj.description}</p>
                                                        </div>
                                                    ))}
                                                </div>
                                            </section>
                                        )}

                                        {resume.education.length > 0 && (
                                            <section>
                                                <h2 className="text-sm font-bold uppercase tracking-widest border-b border-slate-200 pb-2 mb-4 text-slate-400">Education</h2>
                                                <div className="space-y-4">
                                                    {resume.education.map((ed, i) => (
                                                        <div key={i}>
                                                            <div className="flex justify-between items-baseline mb-1">
                                                                <h3 className="font-bold text-lg text-slate-900">{ed.school}</h3>
                                                                <span className="text-sm font-medium text-slate-500">{ed.year}</span>
                                                            </div>
                                                            <p className="text-slate-700 text-sm">{ed.degree}</p>
                                                        </div>
                                                    ))}
                                                </div>
                                            </section>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {activeTab === 'analysis' && (
                            <div className="space-y-6">
                                {loading ? (
                                    <div className="flex flex-col items-center justify-center h-96 text-slate-500">
                                        <Loader2 size={48} className="animate-spin text-purple-500 mb-4" />
                                        <p className="text-lg font-medium">Analyzing your profile with AI...</p>
                                        <p className="text-sm">Finding strengths, weaknesses, and job matches.</p>
                                    </div>
                                ) : analysis ? (
                                    <div className="animate-in fade-in slide-in-from-bottom-4">
                                        <div className="bg-slate-900 rounded-2xl p-8 border border-slate-800 shadow-lg mb-8 text-center">
                                            <div className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-2">Resume Score</div>
                                            <div className="text-6xl font-black text-transparent bg-clip-text bg-gradient-to-tr from-purple-500 to-indigo-500 mb-4">{analysis.score}</div>
                                            <div className="inline-block px-4 py-1 rounded-full bg-purple-900/30 text-purple-400 font-bold text-sm mb-6 border border-purple-500/30">
                                                Career Match: {analysis.career_match}
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
                                                <div className="p-4 bg-green-900/20 rounded-xl border border-green-500/30">
                                                    <h4 className="font-bold text-green-400 mb-3 flex items-center gap-2"><CheckCircle2 size={16} /> Strengths</h4>
                                                    <ul className="space-y-2">
                                                        {analysis.strengths.map((s: string, i: number) => (
                                                            <li key={i} className="text-sm text-green-300 flex items-start gap-2">• <div className="inline"><ReactMarkdown>{s}</ReactMarkdown></div></li>
                                                        ))}
                                                    </ul>
                                                </div>
                                                <div className="p-4 bg-red-900/20 rounded-xl border border-red-500/30">
                                                    <h4 className="font-bold text-red-400 mb-3 flex items-center gap-2"><Trash2 size={16} /> Weaknesses</h4>
                                                    <ul className="space-y-2">
                                                        {analysis.weaknesses.map((s: string, i: number) => (
                                                            <li key={i} className="text-sm text-red-300 flex items-start gap-2">• <div className="inline"><ReactMarkdown>{s}</ReactMarkdown></div></li>
                                                        ))}
                                                    </ul>
                                                </div>
                                                <div className="p-4 bg-blue-900/20 rounded-xl border border-blue-500/30">
                                                    <h4 className="font-bold text-blue-400 mb-3 flex items-center gap-2"><Sparkles size={16} /> Suggestions</h4>
                                                    <ul className="space-y-2">
                                                        {analysis.suggestions.map((s: string, i: number) => (
                                                            <li key={i} className="text-sm text-blue-300 flex items-start gap-2">• <div className="inline"><ReactMarkdown>{s}</ReactMarkdown></div></li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center justify-center h-96 text-slate-500">
                                        <BrainCircuit size={48} className="mb-4 opacity-20" />
                                        <p>Click "Analyze" to get Zenix AI feedback on your resume.</p>
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === 'interview' && (
                            <div className="flex flex-col h-[calc(100vh-200px)]">
                                {/* Transcript Area */}
                                <div className="flex-1 overflow-y-auto bg-slate-900 rounded-2xl p-6 border border-slate-800 space-y-4 mb-4 shadow-inner">
                                    {interviewStatus === 'idle' && transcript.length === 0 ? (
                                        <div className="flex flex-col items-center justify-center h-full text-slate-500 opacity-60">
                                            <MessageSquare size={64} className="mb-4" />
                                            <p className="text-lg font-medium">Ready for your Live Mock Interview?</p>
                                            <p className="text-sm">Have a real-time conversation with an AI interviewer based on your resume.</p>
                                            <button onClick={startInterview} className="mt-6 px-6 py-3 bg-purple-600 text-white rounded-xl font-bold hover:bg-purple-700 transition-colors">
                                                Start Live Interview
                                            </button>
                                        </div>
                                    ) : (
                                        <>
                                            {/* Past Transcript */}
                                            {transcript.map((entry, i) => (
                                                <div key={i} className={`flex ${entry.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                                    <div className={`max-w-[80%] p-4 rounded-2xl text-sm leading-relaxed ${entry.role === 'user' ? 'bg-purple-600 text-white rounded-br-none' : 'bg-slate-800 text-slate-200 rounded-bl-none border border-slate-700'}`}>
                                                        {entry.role === 'interviewer' && <p className="text-xs font-bold text-purple-400 mb-1">Interviewer</p>}
                                                        {entry.role === 'user' && <p className="text-xs font-bold text-purple-200 mb-1">You</p>}
                                                        {entry.role === 'interviewer' ? (
                                                                                                                <MarkdownRenderer content={entry.text} />
                                                                                                              ) : (
                                                                                                                <div className="prose prose-invert max-w-none text-inherit break-words whitespace-pre-wrap">{entry.text}</div>
                                                                                                              )}
                                                    </div>
                                                </div>
                                            ))}

                                            {/* Live Interviewer Speech */}
                                            {currentInterviewerSpeech && (
                                                <div className="flex justify-start">
                                                    <div className="max-w-[80%] p-4 rounded-2xl text-sm leading-relaxed bg-slate-800 text-slate-200 rounded-bl-none border border-slate-700 animate-pulse">
                                                        <p className="text-xs font-bold text-purple-400 mb-1">Interviewer (speaking...)</p>
                                                        <MarkdownRenderer content={currentInterviewerSpeech} />
                                                    </div>
                                                </div>
                                            )}

                                            {/* Live User Speech */}
                                            {currentUserSpeech && (
                                                <div className="flex justify-end">
                                                    <div className="max-w-[80%] p-4 rounded-2xl text-sm leading-relaxed bg-purple-600/70 text-white rounded-br-none animate-pulse">
                                                        <p className="text-xs font-bold text-purple-200 mb-1">You (speaking...)</p>
                                                        <div className="prose prose-invert max-w-none text-inherit break-words whitespace-pre-wrap">{currentUserSpeech}</div>
                                                    </div>
                                                </div>
                                            )}
                                        </>
                                    )}
                                    <div ref={interviewEndRef} />
                                </div>

                                {/* Control Bar */}
                                <div className="flex justify-center items-center gap-4 py-4 bg-slate-900/50 rounded-2xl border border-slate-800">
                                    {interviewStatus === 'idle' && transcript.length > 0 && (
                                        <button
                                            onClick={startInterview}
                                            className="px-6 py-3 bg-purple-600 text-white rounded-xl font-bold hover:bg-purple-700 transition-colors flex items-center gap-2"
                                        >
                                            <Play size={20} /> New Interview
                                        </button>
                                    )}

                                    {interviewStatus === 'connecting' && (
                                        <div className="flex items-center gap-3 text-purple-400">
                                            <Loader2 size={24} className="animate-spin" />
                                            <span className="font-bold">Connecting to interviewer...</span>
                                        </div>
                                    )}

                                    {interviewStatus === 'connected' && (
                                        <>
                                            <button
                                                onClick={toggleMute}
                                                className={`p-4 rounded-full transition-all duration-300 shadow-lg ${isMuted ? 'bg-yellow-500 shadow-yellow-500/30' : 'bg-green-500 shadow-green-500/30 animate-pulse'}`}
                                            >
                                                {isMuted ? <MicOff size={24} className="text-white" /> : <Mic size={24} className="text-white" />}
                                            </button>
                                            <div className="text-center">
                                                <p className="text-sm font-bold text-white">{isMuted ? "Muted" : "Listening..."}</p>
                                                <p className="text-xs text-slate-500">Speak naturally - it's a live conversation</p>
                                            </div>
                                            <button
                                                onClick={stopInterview}
                                                className="p-4 rounded-full bg-red-500 hover:bg-red-600 transition-colors shadow-lg shadow-red-500/30"
                                            >
                                                <PhoneOff size={24} className="text-white" />
                                            </button>
                                        </>
                                    )}

                                    {interviewStatus === 'error' && (
                                        <div className="flex flex-col items-center gap-2">
                                            <p className="text-red-400 font-bold">Connection Error</p>
                                            <button
                                                onClick={startInterview}
                                                className="px-4 py-2 bg-slate-700 text-white rounded-lg font-bold hover:bg-slate-600 transition-colors"
                                            >
                                                Retry
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                    </div>
                </div>
            </main>
        </div>
    );
};
