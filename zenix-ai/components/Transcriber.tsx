
import React, { useState, useRef } from 'react';
import { Mic, Upload, FileAudio, Loader2, FileText, CheckCircle2 } from 'lucide-react';
import { transcribeAudioFile } from '../services/gemini';

export const Transcriber: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [transcription, setTranscription] = useState('');
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      // Basic validation
      if (selectedFile.type.startsWith('audio/')) {
        setFile(selectedFile);
        setTranscription('');
      } else {
        alert("Please select a valid audio file.");
      }
    }
  };

  const handleTranscribe = async () => {
    if (!file) return;
    setLoading(true);
    try {
      const result = await transcribeAudioFile(file);
      setTranscription(result || "No speech detected.");
    } catch (error) {
      console.error(error);
      setTranscription("Error transcribing file. The file might be too large or the format unsupported.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full flex flex-col gap-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-orange-600 to-amber-600 p-6 rounded-2xl text-white shadow-md border border-orange-500/30">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <Mic className="text-orange-100" />
          AI Transcriber
        </h2>
        <p className="text-orange-100 mt-1 text-sm opacity-90">
          Upload lectures, voice notes, or study sessions to get instant text notes.
        </p>
      </div>

      <div className="flex-1 flex flex-col lg:flex-row gap-6 overflow-hidden">
        {/* Upload Section */}
        <div className="w-full lg:w-1/3 flex flex-col gap-4">
          <div 
            className={`flex-1 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center p-8 transition-all ${
              file ? 'border-orange-500/50 bg-orange-900/10' : 'border-slate-700 bg-slate-900 hover:bg-slate-800'
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="audio/*"
              className="hidden"
            />
            
            {!file ? (
              <>
                <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center shadow-sm mb-4">
                  <Upload className="text-slate-400" size={24} />
                </div>
                <h3 className="font-semibold text-slate-300">Upload Audio</h3>
                <p className="text-slate-500 text-xs mt-2 text-center">MP3, WAV, AAC supported</p>
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-6 px-6 py-2 bg-slate-800 text-white rounded-lg text-sm font-medium hover:bg-slate-700 transition-colors border border-slate-700"
                >
                  Select File
                </button>
              </>
            ) : (
              <>
                 <div className="w-16 h-16 bg-orange-900/30 rounded-full flex items-center justify-center shadow-sm mb-4">
                  <FileAudio className="text-orange-500" size={28} />
                </div>
                <h3 className="font-semibold text-slate-200 break-all text-center px-4">{file.name}</h3>
                <p className="text-slate-500 text-xs mt-1">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                
                <div className="flex gap-2 mt-6">
                  <button 
                    onClick={() => { setFile(null); setTranscription(''); }}
                    className="px-4 py-2 text-slate-500 hover:text-red-400 text-sm font-medium transition-colors"
                  >
                    Remove
                  </button>
                  <button 
                    onClick={handleTranscribe}
                    disabled={loading}
                    className="px-6 py-2 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700 disabled:opacity-50 transition-colors flex items-center gap-2"
                  >
                    {loading ? <Loader2 className="animate-spin" size={16} /> : 'Transcribe'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Result Section */}
        <div className="flex-1 bg-slate-900 rounded-2xl shadow-sm border border-slate-800 flex flex-col overflow-hidden">
          <div className="p-4 border-b border-slate-800 flex items-center justify-between">
            <h3 className="font-semibold text-slate-300 flex items-center gap-2">
              <FileText size={18} className="text-slate-500" />
              Transcript
            </h3>
            {transcription && (
               <span className="text-xs text-green-400 bg-green-900/20 px-2 py-1 rounded-full flex items-center gap-1 border border-green-500/20">
                 <CheckCircle2 size={12} /> Completed
               </span>
            )}
          </div>
          <div className="flex-1 p-6 overflow-y-auto bg-slate-950">
            {transcription ? (
              <p className="text-slate-300 leading-relaxed whitespace-pre-wrap">{transcription}</p>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-600 text-sm">
                {loading ? 'Processing audio...' : 'Transcription will appear here'}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
