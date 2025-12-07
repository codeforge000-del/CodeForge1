
import React, { useState, useEffect, useRef } from 'react';
import { Mic, Volume2, Activity, XCircle, Pause, Play, VolumeX, PhoneOff } from 'lucide-react';
import { connectToLiveSession } from '../services/gemini';
import { LiveServerMessage } from '@google/genai';
import { logAiInteraction } from '../services/aiLogService';
import { getCurrentUser } from '../services/authService';

export const VoiceAssistant: React.FC = () => {
    const [active, setActive] = useState(false);
    const [status, setStatus] = useState<'disconnected' | 'connecting' | 'connected' | 'error'>('disconnected');
    const [isSpeaking, setIsSpeaking] = useState(false); // Model is speaking

    // Audio Control State
    const [volume, setVolume] = useState(1.0);
    const [isPaused, setIsPaused] = useState(false);

    // Refs for audio handling to avoid re-renders
    const audioContextRef = useRef<AudioContext | null>(null);
    const mediaStreamRef = useRef<MediaStream | null>(null);
    const processorRef = useRef<ScriptProcessorNode | null>(null);
    const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const gainNodeRef = useRef<GainNode | null>(null);
    const sessionRef = useRef<Promise<any> | null>(null);
    const nextStartTimeRef = useRef<number>(0);
    const audioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

    // Clean up function
    const cleanup = () => {
        setActive(false);
        setStatus('disconnected');
        setIsSpeaking(false);
        setIsPaused(false);

        // Stop recording
        if (processorRef.current) {
            processorRef.current.disconnect();
            processorRef.current = null;
        }
        if (sourceNodeRef.current) {
            sourceNodeRef.current.disconnect();
            sourceNodeRef.current = null;
        }
        if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach(track => track.stop());
            mediaStreamRef.current = null;
        }

        // Stop playback
        audioSourcesRef.current.forEach(source => source.stop());
        audioSourcesRef.current.clear();

        if (gainNodeRef.current) {
            gainNodeRef.current.disconnect();
            gainNodeRef.current = null;
        }

        if (audioContextRef.current) {
            audioContextRef.current.close();
            audioContextRef.current = null;
        }

        sessionRef.current = null;
    };

    useEffect(() => {
        return () => cleanup();
    }, []);

    const startSession = async () => {
        if (status === 'connected' || status === 'connecting') return;

        setStatus('connecting');
        setActive(true);
        setIsPaused(false);

        try {
            // 1. Initialize Audio Contexts
            const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
            const audioCtx = new AudioContextClass({ sampleRate: 24000 });
            audioContextRef.current = audioCtx;
            nextStartTimeRef.current = audioCtx.currentTime;

            // Create Volume Gain Node
            const gainNode = audioCtx.createGain();
            gainNode.gain.value = volume;
            gainNode.connect(audioCtx.destination);
            gainNodeRef.current = gainNode;

            // 2. Get User Media
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaStreamRef.current = stream;

            // 3. Connect to Gemini Live
            const sessionPromise = connectToLiveSession({
                onopen: () => {
                    console.log("Live Session Opened");
                    setStatus('connected');
                    const user = getCurrentUser();
                    if (user) logAiInteraction(user.id, 'Voice Assistant', 'voice', 'Session Started', 'Connected');

                    // Setup Input Streaming
                    const inputCtx = new AudioContextClass({ sampleRate: 16000 });
                    const source = inputCtx.createMediaStreamSource(stream);
                    const processor = inputCtx.createScriptProcessor(4096, 1, 1);

                    processor.onaudioprocess = (e) => {
                        const inputData = e.inputBuffer.getChannelData(0);
                        const pcmData = new Int16Array(inputData.length);
                        for (let i = 0; i < inputData.length; i++) {
                            // Convert float32 to int16
                            pcmData[i] = inputData[i] * 32768;
                        }

                        // Base64 encode using built-in btoa
                        let binary = '';
                        const bytes = new Uint8Array(pcmData.buffer);
                        const len = bytes.byteLength;
                        for (let i = 0; i < len; i++) {
                            binary += String.fromCharCode(bytes[i]);
                        }
                        const base64 = btoa(binary);

                        sessionPromise.then(session => {
                            session.sendRealtimeInput({
                                media: {
                                    mimeType: 'audio/pcm;rate=16000',
                                    data: base64
                                }
                            });
                        });
                    };

                    source.connect(processor);
                    processor.connect(inputCtx.destination);

                    // Store refs for cleanup
                    sourceNodeRef.current = source;
                    processorRef.current = processor;
                },
                onmessage: async (msg: LiveServerMessage) => {
                    // Log interaction if transcription is available (Mocking as it requires config)
                    if (msg.serverContent?.modelTurn?.parts) {
                        const user = getCurrentUser();
                        // If we had input transcription, we'd log it here.
                        // For now, we note audio response received
                        // if (user) logAiInteraction(user.id, 'Voice Assistant', 'voice', '[Audio Stream]', 'Audio Response Received');
                    }

                    // Handle audio output
                    const base64Audio = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
                    if (base64Audio && audioCtx && gainNodeRef.current) {
                        setIsSpeaking(true);

                        // Decode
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
                        const source = audioCtx.createBufferSource();
                        source.buffer = buffer;
                        source.connect(gainNodeRef.current); // Connect to gain instead of destination

                        // Schedule
                        // Ensure we don't schedule in the past
                        if (nextStartTimeRef.current < audioCtx.currentTime) {
                            nextStartTimeRef.current = audioCtx.currentTime;
                        }
                        source.start(nextStartTimeRef.current);
                        nextStartTimeRef.current += buffer.duration;

                        audioSourcesRef.current.add(source);
                        source.onended = () => {
                            audioSourcesRef.current.delete(source);
                            if (audioSourcesRef.current.size === 0) {
                                setIsSpeaking(false);
                            }
                        };
                    }

                    if (msg.serverContent?.interrupted) {
                        audioSourcesRef.current.forEach(s => s.stop());
                        audioSourcesRef.current.clear();
                        nextStartTimeRef.current = audioCtx.currentTime;
                        setIsSpeaking(false);
                    }
                },
                onclose: () => {
                    console.log("Session closed");
                    cleanup();
                },
                onerror: (e: Error) => {
                    console.error("Session error", e);
                    setStatus('error');
                    cleanup();
                }
            });

            sessionRef.current = sessionPromise;

        } catch (err) {
            console.error("Failed to start session", err);
            setStatus('error');
        }
    };

    const togglePause = async () => {
        if (!audioContextRef.current) return;

        if (audioContextRef.current.state === 'running') {
            await audioContextRef.current.suspend();
            setIsPaused(true);
        } else if (audioContextRef.current.state === 'suspended') {
            await audioContextRef.current.resume();
            setIsPaused(false);
        }
    };

    const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const v = parseFloat(e.target.value);
        setVolume(v);
        if (gainNodeRef.current) {
            gainNodeRef.current.gain.value = v;
        }
    };

    return (
        <div className="h-full flex flex-col items-center justify-center gap-8 bg-gradient-to-br from-slate-900 to-indigo-950 rounded-2xl p-6 text-white relative overflow-hidden">
            {/* Background Animation */}
            <div className={`absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,#4f46e5_0%,transparent_50%)] transition-opacity duration-1000 ${active ? 'opacity-30' : 'opacity-0'}`}></div>

            {/* Main Status Display */}
            <div className="relative z-10 flex flex-col items-center gap-6">
                <div className={`relative w-48 h-48 rounded-full flex items-center justify-center transition-all duration-500 ${isSpeaking ? 'scale-110 shadow-[0_0_60px_rgba(99,102,241,0.6)]' : 'scale-100 shadow-[0_0_30px_rgba(99,102,241,0.1)]'}`}>
                    {/* Visualizer Rings */}
                    <div className={`absolute inset-0 border-4 border-indigo-500/30 rounded-full ${active ? 'animate-ping duration-[3s]' : ''}`}></div>
                    <div className={`absolute inset-4 border-4 border-indigo-400/30 rounded-full ${active ? 'animate-ping duration-[3s] delay-700' : ''}`}></div>

                    {/* Center Icon */}
                    <div className={`w-32 h-32 rounded-full bg-indigo-600 flex items-center justify-center shadow-2xl relative overflow-hidden transition-colors duration-300 ${status === 'error' ? 'bg-red-600' : ''}`}>
                        {status === 'connecting' ? (
                            <Activity className="animate-pulse" size={48} />
                        ) : status === 'error' ? (
                            <XCircle size={48} />
                        ) : (
                            <Mic size={48} className={active ? 'text-white' : 'text-indigo-200'} />
                        )}

                        {/* Speaking Indicator Overlay */}
                        {isSpeaking && !isPaused && (
                            <div className="absolute inset-0 flex items-center justify-center gap-1 opacity-50">
                                <div className="w-1.5 h-6 bg-white rounded-full animate-bounce delay-0"></div>
                                <div className="w-1.5 h-10 bg-white rounded-full animate-bounce delay-100"></div>
                                <div className="w-1.5 h-6 bg-white rounded-full animate-bounce delay-200"></div>
                            </div>
                        )}
                    </div>
                </div>

                <div className="text-center space-y-2">
                    <h2 className="text-3xl font-bold tracking-tight">
                        {status === 'connected' ? (isPaused ? 'Paused' : (isSpeaking ? 'Speaking...' : 'Listening...')) :
                            status === 'connecting' ? 'Connecting...' :
                                status === 'error' ? 'Connection Failed' : 'Voice Tutor'}
                    </h2>
                    <p className="text-indigo-200 max-w-md mx-auto text-sm md:text-base">
                        {status === 'disconnected' ? "Tap the microphone to start a live study session." :
                            isPaused ? "Session paused. Tap play to resume." :
                                "Ask questions, practice languages, or quiz yourself."}
                    </p>
                </div>
            </div>

            {/* Controls */}
            <div className="relative z-10 w-full max-w-md">
                {!active ? (
                    <button
                        onClick={startSession}
                        className="w-full py-4 bg-white text-indigo-900 rounded-2xl font-bold text-lg hover:bg-indigo-50 hover:scale-[1.02] transition-all shadow-xl shadow-indigo-900/20 flex items-center justify-center gap-3"
                    >
                        <Mic size={24} />
                        Start Live Session
                    </button>
                ) : (
                    <div className="bg-white/10 backdrop-blur-md border border-white/10 rounded-2xl p-4 animate-in slide-in-from-bottom-4">
                        <div className="flex items-center justify-between gap-4">

                            {/* Play/Pause */}
                            <button
                                onClick={togglePause}
                                className="p-4 bg-white/20 hover:bg-white/30 rounded-xl transition-colors text-white"
                                title={isPaused ? "Resume" : "Pause"}
                            >
                                {isPaused ? <Play size={24} fill="currentColor" /> : <Pause size={24} fill="currentColor" />}
                            </button>

                            {/* Volume Control */}
                            <div className="flex-1 flex items-center gap-3 bg-black/20 rounded-xl px-4 py-2">
                                <button onClick={() => {
                                    const newVol = volume > 0 ? 0 : 1;
                                    setVolume(newVol);
                                    if (gainNodeRef.current) gainNodeRef.current.gain.value = newVol;
                                }} className="hover:text-indigo-300 transition-colors">
                                    {volume === 0 ? <VolumeX size={20} /> : <Volume2 size={20} />}
                                </button>
                                <input
                                    type="range"
                                    min="0"
                                    max="1.5"
                                    step="0.1"
                                    value={volume}
                                    onChange={handleVolumeChange}
                                    className="w-full h-1.5 bg-white/30 rounded-full appearance-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white cursor-pointer accent-indigo-500"
                                />
                            </div>

                            {/* End Session */}
                            <button
                                onClick={cleanup}
                                className="p-4 bg-red-500/80 hover:bg-red-600 rounded-xl transition-colors text-white shadow-lg shadow-red-900/20"
                                title="End Session"
                            >
                                <PhoneOff size={24} />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
