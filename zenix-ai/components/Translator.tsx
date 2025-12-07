
import React, { useState, useEffect, useRef } from 'react';
import { Languages, ArrowRightLeft, Copy, Check, Search, ChevronDown, Mic, MicOff, Loader2 } from 'lucide-react';
import { translateText, translateAudio } from '../services/gemini';

const LANGUAGES = [
  "Auto Detect",
  "Afrikaans", "Albanian", "Amharic", "Arabic", "Armenian", "Azerbaijani", "Basque", "Belarusian", "Bengali", 
  "Bosnian", "Bulgarian", "Catalan", "Cebuano", "Chichewa", "Chinese (Simplified)", "Chinese (Traditional)", 
  "Corsican", "Croatian", "Czech", "Danish", "Dutch", "English", "Esperanto", "Estonian", "Filipino", "Finnish", 
  "French", "Frisian", "Galician", "Georgian", "German", "Greek", "Gujarati", "Haitian Creole", "Hausa", 
  "Hawaiian", "Hebrew", "Hindi", "Hmong", "Hungarian", "Icelandic", "Igbo", "Indonesian", "Irish", "Italian", 
  "Japanese", "Javanese", "Kannada", "Kazakh", "Khmer", "Kinyarwanda", "Korean", "Kurdish (Kurmanji)", "Kyrgyz", 
  "Lao", "Latin", "Latvian", "Lithuanian", "Luxembourgish", "Macedonian", "Malagasy", "Malay", "Malayalam", 
  "Maltese", "Maori", "Marathi", "Mongolian", "Myanmar (Burmese)", "Nepali", "Norwegian", "Odia (Oriya)", 
  "Pashto", "Persian", "Polish", "Portuguese", "Punjabi", "Romanian", "Russian", "Samoan", "Scots Gaelic", 
  "Serbian", "Sesotho", "Shona", "Sindhi", "Sinhala", "Slovak", "Slovenian", "Somali", "Spanish", "Sundanese", 
  "Swahili", "Swedish", "Tajik", "Tamil", "Tatar", "Telugu", "Thai", "Turkish", "Turkmen", "Ukrainian", "Urdu", 
  "Uyghur", "Uzbek", "Vietnamese", "Welsh", "Xhosa", "Yiddish", "Yoruba", "Zulu"
];

// Target list excludes "Auto Detect"
const TARGET_LANGUAGES = LANGUAGES.filter(l => l !== 'Auto Detect');

// Reusable Searchable Dropdown Component
const LanguageSelector = ({ 
  label, 
  value, 
  onChange, 
  languages 
}: { 
  label: string; 
  value: string; 
  onChange: (val: string) => void; 
  languages: string[] 
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [wrapperRef]);

  const filtered = languages.filter(l => l.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="flex flex-col gap-1 relative flex-1 min-w-[200px]" ref={wrapperRef}>
      <label className="text-sm font-semibold text-slate-400">{label}</label>
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="w-full text-left text-sm border border-slate-700 rounded-lg px-3 py-2 outline-none focus:border-violet-500 bg-slate-900 text-white flex items-center justify-between hover:border-violet-400 transition-colors"
      >
        <span className="truncate">{value}</span>
        <ChevronDown size={14} className="opacity-50" />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 w-full mt-1 bg-slate-900 border border-slate-700 rounded-lg shadow-xl z-50 max-h-60 flex flex-col animate-in fade-in zoom-in-95 duration-100">
          <div className="p-2 border-b border-slate-800 sticky top-0 bg-slate-900 rounded-t-lg z-10">
             <div className="flex items-center gap-2 bg-slate-800 rounded-md px-2 py-1 border border-slate-700">
                <Search size={14} className="text-slate-400"/>
                <input 
                  autoFocus
                  className="bg-transparent outline-none text-sm w-full py-1 text-white placeholder-slate-500"
                  placeholder="Search language..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
             </div>
          </div>
          <div className="overflow-y-auto flex-1 p-1">
            {filtered.map(lang => (
              <button
                key={lang}
                onClick={() => {
                  onChange(lang);
                  setIsOpen(false);
                  setSearch('');
                }}
                className={`w-full text-left px-3 py-2 text-sm rounded-md transition-colors ${lang === value ? 'text-violet-400 font-medium bg-violet-900/20' : 'text-slate-300 hover:bg-slate-800'}`}
              >
                {lang}
              </button>
            ))}
            {filtered.length === 0 && (
              <div className="p-3 text-xs text-slate-500 text-center">No languages found</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const Translator: React.FC = () => {
  const [text, setText] = useState('');
  const [sourceLang, setSourceLang] = useState('Auto Detect');
  const [targetLang, setTargetLang] = useState('Spanish');
  const [output, setOutput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  // Audio state
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const handleTranslate = async () => {
    if (!text.trim()) return;
    setLoading(true);
    try {
      const result = await translateText(text, sourceLang, targetLang);
      setOutput(result);
    } catch (error) {
      console.error(error);
      setOutput("Error translating text.");
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = () => {
    if (!output) return;
    navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const swapLanguages = () => {
    if (sourceLang === 'Auto Detect') return;
    const temp = sourceLang;
    setSourceLang(targetLang);
    setTargetLang(temp);
    setText(output);
    setOutput('');
  };

  const toggleRecording = async () => {
    if (isRecording) {
      // Stop
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
    } else {
      // Start
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mediaRecorder = new MediaRecorder(stream);
        mediaRecorderRef.current = mediaRecorder;
        audioChunksRef.current = [];

        mediaRecorder.ondataavailable = (event) => {
          audioChunksRef.current.push(event.data);
        };

        mediaRecorder.onstop = async () => {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          stream.getTracks().forEach(track => track.stop());

          // Convert to base64
          const reader = new FileReader();
          reader.readAsDataURL(audioBlob);
          reader.onloadend = async () => {
            const base64data = (reader.result as string).split(',')[1];
            setLoading(true);
            try {
              const result = await translateAudio(base64data, targetLang);
              setOutput(result || "Could not translate audio.");
            } catch (err) {
              console.error(err);
              setOutput("Error processing audio translation.");
            } finally {
              setLoading(false);
            }
          };
        };

        mediaRecorder.start();
        setIsRecording(true);
      } catch (err) {
        console.error("Mic access denied", err);
        alert("Microphone access denied.");
      }
    }
  };

  return (
    <div className="h-full flex flex-col bg-slate-900 rounded-2xl shadow-sm border border-slate-800 overflow-hidden">
      <div className="p-6 border-b border-slate-800 flex items-center justify-between bg-violet-950/20">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-violet-600 text-white rounded-lg">
            <Languages size={24} />
          </div>
          <div>
            <h2 className="font-bold text-lg text-white">Universal Translator</h2>
            <p className="text-slate-400 text-xs">Text & Audio Translation</p>
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col md:flex-row p-6 gap-6 overflow-hidden">
        {/* Input Side */}
        <div className="flex-1 flex flex-col gap-3">
          <div className="flex items-center justify-between">
             <LanguageSelector 
               label="From" 
               value={sourceLang} 
               onChange={setSourceLang} 
               languages={LANGUAGES} 
             />
             <button
               onClick={toggleRecording}
               className={`p-2 rounded-full transition-all ${isRecording ? 'bg-red-500 text-white animate-pulse' : 'bg-slate-800 text-slate-500 hover:bg-violet-900/30 hover:text-violet-400'}`}
               title="Record Audio to Translate"
               disabled={loading}
             >
                {isRecording ? <MicOff size={20}/> : <Mic size={20}/>}
             </button>
          </div>
          <div className="relative flex-1">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={isRecording ? "Listening..." : "Type text here..."}
              className="w-full h-full p-4 bg-slate-950 border border-slate-800 text-white rounded-xl resize-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 outline-none transition-all placeholder-slate-600"
              disabled={isRecording}
            />
            {isRecording && (
               <div className="absolute top-4 right-4 flex items-center gap-2 text-red-500 text-xs font-bold animate-pulse">
                  <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                  Recording...
               </div>
            )}
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-row md:flex-col items-center justify-center gap-4">
          <button
             onClick={swapLanguages}
             disabled={sourceLang === 'Auto Detect'}
             className="p-2 bg-slate-800 rounded-full text-slate-400 hover:text-violet-400 hover:bg-violet-900/20 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
             title="Swap Languages"
          >
            <ArrowRightLeft size={20} className="md:rotate-90" />
          </button>
          <button
            onClick={handleTranslate}
            disabled={loading || !text.trim()}
            className="bg-violet-600 text-white px-6 py-2 rounded-full font-medium shadow-md hover:bg-violet-700 hover:shadow-lg disabled:opacity-50 disabled:shadow-none transition-all flex items-center gap-2"
          >
            {loading ? <Loader2 className="animate-spin" size={16} /> : 'Translate'}
          </button>
        </div>

        {/* Output Side */}
        <div className="flex-1 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <LanguageSelector 
               label="To" 
               value={targetLang} 
               onChange={setTargetLang} 
               languages={TARGET_LANGUAGES} 
             />
          </div>
          <div className="flex-1 relative">
            <textarea
              readOnly
              value={output}
              placeholder="Translation will appear here..."
              className="w-full h-full p-4 bg-violet-900/10 border border-violet-900/20 text-slate-200 rounded-xl resize-none outline-none placeholder-slate-600"
            />
            {output && (
              <button
                onClick={copyToClipboard}
                className="absolute top-2 right-2 p-2 bg-slate-900/80 backdrop-blur-sm rounded-lg hover:bg-slate-800 text-slate-400 hover:text-violet-400 transition-colors shadow-sm"
                title="Copy to clipboard"
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
