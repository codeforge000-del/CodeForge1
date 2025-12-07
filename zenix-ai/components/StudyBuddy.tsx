import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Bot,
  Loader2,
  BookOpen,
  Paperclip,
  X,
  FileText,
  ExternalLink,
  Trash2,
  Mic,
  Square,
  Volume2,
  StopCircle,
  ImagePlus,
  UploadCloud,
  Plus,
  Menu,
} from 'lucide-react';
import {
  chatWithTutor,
  fileToGenerativePart,
  generateAiImage,
} from '../services/gemini';
import { ChatMessage, Attachment, StudySession } from '../types';
import { logAiInteraction } from '../services/aiLogService';
import { getCurrentUser } from '../services/authService';
import {
  createNewSession,
  deleteSession,
  getSessionMessages,
  getUserSessions,
  saveSessionMessages,
} from '../services/study/SessionService';
import MarkdownRenderer from './MarkdownRenderer';
import TypingEffect from './TypingEffect';

const ASPECT_RATIOS = ['1:1', '3:4', '4:3', '9:16', '16:9'] as const;

const StudyBuddy: React.FC = () => {
  const user = getCurrentUser();

  // Session State
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Chat State
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  // Image Generation State
  const [showImgGen, setShowImgGen] = useState(false);
  const [imgPrompt, setImgPrompt] = useState('');
  const [aspectRatio, setAspectRatio] =
    useState<(typeof ASPECT_RATIOS)[number]>('1:1');
  const [genLoading, setGenLoading] = useState(false);

  // Voice Recording State
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // TTS State
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // -------- Session Management --------
  useEffect(() => {
    if (!user) return;

    const userSessions = getUserSessions(user.id);
    setSessions(userSessions);

    if (userSessions.length > 0) {
      selectSession(userSessions[0].id);
    } else {
      handleNewChat();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const selectSession = (sessionId: string) => {
    setCurrentSessionId(sessionId);
    const msgs = getSessionMessages(sessionId);
    setMessages(msgs);
    setSidebarOpen(false);
    setTimeout(scrollToBottom, 100);
  };

  const handleNewChat = () => {
    if (!user) return;
    const newSession = createNewSession(user.id);
    setSessions((prev) => [newSession, ...prev]);
    selectSession(newSession.id);
  };

  const handleDeleteSession = (
    e: React.MouseEvent,
    sessionId: string
  ): void => {
    e.stopPropagation();
    if (!user) return;
    if (!confirm('Delete this chat history?')) return;

    const updated = deleteSession(user.id, sessionId);
    setSessions(updated);

    if (currentSessionId === sessionId) {
      if (updated.length > 0) {
        selectSession(updated[0].id);
      } else {
        handleNewChat();
      }
    }
  };

  // -------- Scroll Logic --------
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // -------- File Handling & Drag/Drop --------
  const processFiles = (files: FileList) => {
    const supportedTypes = [
      'image/',
      'audio/',
      'video/',
      'application/pdf',
      'text/plain',
    ];

    const newFiles = Array.from(files).filter((file) =>
      supportedTypes.some(
        (type) => file.type.startsWith(type) || file.type === type
      )
    );

    if (newFiles.length > 0) {
      setSelectedFiles((prev) => [...prev, ...newFiles]);
    } else if (files.length > 0) {
      alert(
        'Unsupported file type. Please upload Images, Audio, Video, PDF, or Text files.'
      );
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      processFiles(e.target.files);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFiles(e.dataTransfer.files);
    }
  };

  // -------- Image Generation --------
  const handleGenerateImage = async () => {
    if (!imgPrompt.trim()) return;
    setGenLoading(true);

    try {
      const b64Image = await generateAiImage(imgPrompt, aspectRatio);
      if (b64Image) {
        const botMsg: ChatMessage = {
          id: Date.now().toString(),
          role: 'model',
          text: `Generated image for: "${imgPrompt}" (${aspectRatio})`,
          attachments: [
            {
              name: 'generated.png',
              mimeType: 'image/png',
              data: b64Image.split(',')[1],
            },
          ],
          timestamp: Date.now(),
        };

        const newMsgs = [...messages, botMsg];
        setMessages(newMsgs);

        if (user && currentSessionId) {
          saveSessionMessages(user.id, currentSessionId, newMsgs);
        }

        if (user) {
          logAiInteraction(
            user.id,
            'Study Buddy',
            'text',
            `Generate image: ${imgPrompt}`,
            'Image generated'
          );
        }

        setShowImgGen(false);
        setImgPrompt('');
      } else {
        alert('Failed to generate image.');
      }
    } catch (e) {
      console.error(e);
      alert('Error generating image.');
    } finally {
      setGenLoading(false);
    }
  };

  // -------- Voice Recording --------
  const toggleRecording = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const file = new File([blob], 'voice_note.webm', {
          type: 'audio/webm',
        });
        setSelectedFiles((prev) => [...prev, file]);
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (e) {
      alert('Microphone access required.');
    }
  };

  // -------- TTS --------
  const handleSpeak = (text: string, id: string) => {
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  };

  // -------- Send Message / Chat --------
  const handleSend = async () => {
    if (
      (!input.trim() && selectedFiles.length === 0) ||
      loading ||
      !user ||
      !currentSessionId
    )
      return;

    setLoading(true);

    try {
      const attachments: Attachment[] = await Promise.all(
        selectedFiles.map((file) => fileToGenerativePart(file))
      );

      const userMsg: ChatMessage = {
        id: Date.now().toString(),
        role: 'user',
        text: input,
        attachments,
        timestamp: Date.now(),
      };

      const updatedMessages = [...messages, userMsg];
      setMessages(updatedMessages);
      setInput('');
      setSelectedFiles([]);
      scrollToBottom();

      let newTitle: string | undefined = undefined;
      if (messages.length <= 1 && input) {
        newTitle = input.slice(0, 30) + (input.length > 30 ? '...' : '');
      }

      saveSessionMessages(user.id, currentSessionId, updatedMessages, newTitle);
      setSessions(getUserSessions(user.id));

      const { text: responseText, sources } = await chatWithTutor(
        updatedMessages,
        userMsg.text,
        attachments
      );

      const botMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: responseText || "I've analyzed that for you.",
        sources,
        timestamp: Date.now(),
      };

      const finalMessages = [...updatedMessages, botMsg];
      setMessages(finalMessages);
      saveSessionMessages(user.id, currentSessionId, finalMessages);
      setSessions(getUserSessions(user.id));

      logAiInteraction(
        user.id,
        'Study Buddy',
        'text',
        userMsg.text || 'Attachment sent',
        responseText || 'Response received'
      );
    } catch (error) {
      console.error(error);
      const errorMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: 'Sorry, I had trouble processing that request.',
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
      scrollToBottom();
    }
  };

  // latest bot message (for TypingEffect)
  const lastBotMessageId = [...messages]
    .reverse()
    .find((m) => m.role === 'model')?.id;

  return (
    <div
      className="flex h-full bg-white dark:bg-slate-900 rounded-3xl shadow-sm dark:shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden relative transition-colors duration-300"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Drag Overlay */}
      {isDragging && (
        <div className="absolute inset-0 z-50 bg-indigo-500/20 backdrop-blur-sm border-4 border-indigo-500 border-dashed rounded-3xl flex flex-col items-center justify-center text-indigo-600 dark:text-white animate-in fade-in duration-200 pointer-events-none">
          <UploadCloud size={64} className="mb-4 animate-bounce" />
          <h3 className="text-2xl font-bold">Drop files to analyze</h3>
        </div>
      )}

      {/* Sidebar - Sessions */}
      <div
        className={`absolute md:relative z-20 h-full w-72 bg-slate-50 dark:bg-slate-950 border-r border-slate-200 dark:border-slate-800 transform transition-transform duration-300 ${
          sidebarOpen
            ? 'translate-x-0'
            : '-translate-x-full md:translate-x-0'
        } flex flex-col`}
      >
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="font-bold text-slate-700 dark:text-slate-200">
            Conversations
          </h3>
          <button
            onClick={() => setSidebarOpen(false)}
            className="md:hidden p-1 text-slate-500"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-3">
          <button
            onClick={handleNewChat}
            className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 rounded-xl font-medium transition-colors shadow-sm"
          >
            <Plus size={18} /> New Chat
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {sessions.map((session) => (
            <div
              key={session.id}
              onClick={() => selectSession(session.id)}
              className={`group flex flex-col gap-1 p-3 rounded-xl cursor-pointer transition-all border ${
                currentSessionId === session.id
                  ? 'bg-white dark:bg-slate-900 border-indigo-200 dark:border-indigo-900 shadow-sm'
                  : 'border-transparent hover:bg-slate-200/50 dark:hover:bg-slate-900/50'
              }`}
            >
              <div className="flex justify-between items-start">
                <span
                  className={`text-sm font-semibold truncate ${
                    currentSessionId === session.id
                      ? 'text-indigo-600 dark:text-indigo-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {session.title || 'New Chat'}
                </span>
                <button
                  onClick={(e) => handleDeleteSession(e, session.id)}
                  className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition-opacity p-0.5"
                >
                  <Trash2 size={14} />
                </button>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-500 truncate">
                {session.lastMessagePreview}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col h-full w-full relative">
        {/* Header */}
        <div className="flex-none bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between z-10">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="md:hidden p-2 -ml-2 text-slate-500"
            >
              <Menu size={20} />
            </button>
            <div className="bg-gradient-to-tr from-indigo-500 to-purple-500 p-2 rounded-xl text-white shadow-lg shadow-indigo-500/20">
              <Bot size={24} />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 dark:text-white text-lg leading-tight">
                Study Tutor
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Zenix Powered AI
              </p>
            </div>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6 bg-slate-50 dark:bg-slate-900 scrollbar-hide min-h-0">
          {messages.map((msg) => {
            const isLastBot =
              msg.role === 'model' && msg.id === lastBotMessageId;

            return (
              <div
                key={msg.id}
                className={`flex items-end gap-3 ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                } animate-fade-in-up`}
              >
                {msg.role === 'model' && (
                  <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900/50 border border-indigo-200 dark:border-indigo-500/30 flex items-center justify-center flex-shrink-0 text-indigo-600 dark:text-indigo-400 mb-1">
                    <Bot size={16} />
                  </div>
                )}

                <div
                  className={`flex flex-col gap-2 max-w-[90%] sm:max-w-[85%] ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  {/* Attachments */}
                  {msg.attachments && msg.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-1 justify-end">
                      {msg.attachments.map((att, idx) => (
                        <div
                          key={idx}
                          className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm max-w-[200px]"
                        >
                          {att.mimeType.startsWith('image/') && att.data ? (
                            <img
                              src={`data:${att.mimeType};base64,${att.data}`}
                              className="w-full h-24 object-cover"
                              alt="attachment"
                            />
                          ) : (
                            <div className="p-3 flex items-center gap-2 text-slate-700 dark:text-slate-300">
                              <FileText
                                size={16}
                                className="text-slate-400"
                              />
                              <span className="text-xs truncate font-medium">
                                {att.name || 'File'}
                              </span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Message bubble */}
                  {msg.text && (
                    <div
                      className={`relative group text-[14px] sm:text-[15px] leading-relaxed shadow-sm rounded-2xl px-4 sm:px-5 py-3 ${
                        msg.role === 'user'
                          ? 'bg-indigo-600 text-white rounded-br-sm'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-bl-sm pr-10'
                      }`}
                    >
                      {/* Content: TypingEffect only for newest bot message */}
                      {msg.role === 'model' && isLastBot ? (
                        <TypingEffect
                          text={msg.text}
                          className="text-inherit break-words whitespace-pre-wrap"
                        />
                      ) : (
                        <MarkdownRenderer
                          content={msg.text}
                          className="text-inherit break-words whitespace-pre-wrap"
                        />
                      )}

                      {/* TTS button – inside bubble, top-right, fully visible */}
                      {msg.role === 'model' && (
                        <button
                          onClick={() => handleSpeak(msg.text, msg.id)}
                          className="absolute right-2 top-2 p-1.5 rounded-full text-slate-400 dark:text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100/70 dark:hover:bg-slate-700/60 transition-colors"
                          aria-label="Read message aloud"
                        >
                          {speakingId === msg.id ? (
                            <StopCircle
                              size={18}
                              className="animate-pulse text-indigo-500"
                            />
                          ) : (
                            <Volume2 size={18} />
                          )}
                        </button>
                      )}

                      {/* Sources */}
                      {msg.sources && msg.sources.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700/50">
                          <p className="text-[10px] font-bold opacity-60 mb-2 uppercase flex items-center gap-1">
                            <BookOpen size={10} /> Sources
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {msg.sources.slice(0, 3).map((source, idx) => (
                              <a
                                key={idx}
                                href={source.uri}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-indigo-50 dark:bg-indigo-900/30 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-xs text-indigo-700 dark:text-indigo-300 font-medium border border-indigo-200 dark:border-indigo-500/20"
                              >
                                <ExternalLink size={10} />
                                <span className="truncate max-w-[100px] sm:max-w-[150px]">
                                  {source.title}
                                </span>
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {loading && (
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900/50 flex items-center justify-center flex-shrink-0">
                <Bot
                  size={16}
                  className="text-indigo-600 dark:text-indigo-400"
                />
              </div>
              <div className="bg-white dark:bg-slate-800 px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center gap-2">
                <Loader2
                  className="animate-spin text-indigo-600 dark:text-indigo-400"
                  size={16}
                />
                <span className="text-sm text-slate-500 dark:text-slate-400 font-medium">
                  Analyzing...
                </span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="flex-none bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 p-3 sm:p-4 z-20 transition-colors duration-300">
          {/* Image generator popup */}
          {showImgGen && (
            <div className="absolute bottom-20 left-4 right-4 bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-4 animate-in slide-in-from-bottom-4 z-30">
              <div className="flex justify-between items-center mb-3">
                <h3 className="font-bold text-slate-900 dark:text-slate-200 flex items-center gap-2">
                  <ImagePlus
                    size={18}
                    className="text-purple-500 dark:text-purple-400"
                  />{' '}
                  Generate Image
                </h3>
                <button onClick={() => setShowImgGen(false)}>
                  <X size={18} className="text-slate-400" />
                </button>
              </div>
              <div className="flex flex-col sm:flex-row gap-2 mb-3">
                <input
                  value={imgPrompt}
                  onChange={(e) => setImgPrompt(e.target.value)}
                  placeholder="Describe the image you want..."
                  className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm focus:border-purple-500 outline-none text-slate-900 dark:text-white placeholder-slate-500"
                />
                <select
                  value={aspectRatio}
                  onChange={(e) =>
                    setAspectRatio(
                      e.target.value as (typeof ASPECT_RATIOS)[number]
                    )
                  }
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm outline-none text-slate-700 dark:text-slate-300 w-full sm:w-auto"
                >
                  {ASPECT_RATIOS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <button
                onClick={handleGenerateImage}
                disabled={genLoading || !imgPrompt.trim()}
                className="w-full bg-purple-600 text-white rounded-xl py-2 text-sm font-bold hover:bg-purple-700 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {genLoading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  'Generate'
                )}
              </button>
            </div>
          )}

          {/* Selected files preview */}
          {selectedFiles.length > 0 && (
            <div className="flex gap-2 mb-3 overflow-x-auto pb-2">
              {selectedFiles.map((file, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 p-2 bg-indigo-50 dark:bg-indigo-900/30 border border-indigo-200 dark:border-indigo-500/30 rounded-lg flex-shrink-0 animate-in fade-in zoom-in"
                >
                  <span className="text-xs font-medium text-indigo-700 dark:text-indigo-300 truncate max-w-[120px]">
                    {file.name}
                  </span>
                  <button
                    onClick={() =>
                      setSelectedFiles((prev) =>
                        prev.filter((_, i) => i !== idx)
                      )
                    }
                  >
                    <X
                      size={14}
                      className="text-indigo-500 dark:text-indigo-400"
                    />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Main input row */}
          <div className="flex items-end gap-2 bg-slate-50 dark:bg-slate-950 p-2 rounded-[24px] border border-slate-200 dark:border-slate-800 focus-within:border-indigo-500/50 focus-within:ring-4 focus-within:ring-indigo-500/10 transition-all">
            <div className="flex gap-1 shrink-0 items-end">
              {/* Mic */}
              <button
                onClick={toggleRecording}
                className={`p-2 sm:p-3 rounded-full transition-all flex items-center justify-center ${
                  isRecording
                    ? 'bg-red-500 text-white animate-pulse'
                    : 'text-slate-400 hover:text-red-500 dark:hover:text-red-400'
                }`}
              >
                {isRecording ? (
                  <Square size={20} fill="currentColor" />
                ) : (
                  <Mic size={20} />
                )}
              </button>

              {/* Image Gen trigger */}
              <button
                onClick={() => setShowImgGen(!showImgGen)}
                className={`hidden sm:flex items-center justify-center p-3 rounded-full transition-all ${
                  showImgGen
                    ? 'bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400'
                    : 'text-slate-400 hover:text-purple-600 dark:hover:text-purple-400'
                }`}
                title="Generate Image"
              >
                <ImagePlus size={20} />
              </button>

              {/* File upload */}
              <input
                type="file"
                multiple
                className="hidden"
                ref={fileInputRef}
                onChange={handleFileSelect}
                accept="image/*,audio/*,video/*,application/pdf,text/plain"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center p-2 sm:p-3 rounded-full text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"
                title="Upload File"
              >
                <Paperclip size={20} />
              </button>
            </div>

            {/* Textarea */}
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={isRecording ? 'Listening...' : 'Message AI Tutor...'}
              className="flex-1 max-h-32 min-h-[44px] py-3 px-2 bg-transparent border-none focus:ring-0 outline-none text-[15px] resize-none text-slate-900 dark:text-slate-200 placeholder-slate-500"
              rows={1}
            />

            {/* Send */}
            <button
              onClick={handleSend}
              disabled={loading || (!input.trim() && selectedFiles.length === 0)}
              className="p-3 rounded-full bg-indigo-600 text-white hover:bg-indigo-700 shadow-md disabled:opacity-50 disabled:shadow-none shrink-0 flex items-center justify-center"
            >
              {loading ? (
                <Loader2 size={20} className="animate-spin" />
              ) : (
                <Send size={20} />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudyBuddy;
