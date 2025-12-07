import React, { useState, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { Search, Globe, ExternalLink, Loader2, Paperclip, X, FileText } from 'lucide-react';
import { fileToGenerativePart } from '../services/gemini';
import { performCategorizedWebSearch } from '../services/searchService'; // Updated import
import { SearchResult, Attachment } from '../types';

export const WebSearch: React.FC = () => {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [searchType, setSearchType] = useState<'general' | 'news' | 'research' | 'github' | 'docs'>('general');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = (Array.from(e.target.files) as File[]).filter(file =>
        file.type.startsWith('image/') ||
        file.type === 'application/pdf' ||
        file.type === 'text/plain'
      );

      if (newFiles.length !== e.target.files.length) {
        alert("Some files were skipped. Only PDF, Images, and Text files are supported.");
      }

      setSelectedFiles(prev => [...prev, ...newFiles]);
    }
  };

  const removeFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!query.trim() && selectedFiles.length === 0) return;

    setLoading(true);
    setResult(null);

    try {
      const attachments: Attachment[] = await Promise.all(
        selectedFiles.map(file => fileToGenerativePart(file))
      );

      // Use the enhanced categorized search
      const data = await performCategorizedWebSearch(query, attachments);
      setResult(data);
    } catch (error) {
      console.error(error);
      setResult({ text: "Failed to search. Please try again.", sources: [] });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full gap-6">
      {/* Search Header & Input */}
      <div className="bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-800">
        <h2 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
          <Globe className="text-blue-400" />
          Smart Web Search
        </h2>
        <p className="text-slate-400 text-sm mb-6">
          Powered by Exa and Google Search. Upload documents or ask complex questions to get grounded answers.
        </p>

        <form onSubmit={handleSearch} className="relative flex flex-col gap-3">
          {/* Search Type Selector */}
          <div className="flex flex-wrap gap-2">
            {(['general', 'news', 'research', 'github', 'docs'] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setSearchType(type)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                  searchType === type
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {type.charAt(0).toUpperCase() + type.slice(1)}
              </button>
            ))}
          </div>

          {/* File Previews */}
          {selectedFiles.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
              {selectedFiles.map((file, idx) => (
                <div key={idx} className="flex items-center gap-2 p-2 bg-blue-900/20 border border-blue-500/20 rounded-lg flex-shrink-0">
                  {file.type.startsWith('image/') ? (
                    <img src={URL.createObjectURL(file)} alt="preview" className="w-8 h-8 object-cover rounded" />
                  ) : (
                    <div className="w-8 h-8 bg-slate-800 rounded flex items-center justify-center text-blue-400">
                      <FileText size={16} />
                    </div>
                  )}
                  <span className="text-xs font-medium text-blue-300 truncate max-w-[120px]">{file.name}</span>
                  <button
                    type="button"
                    onClick={() => removeFile(idx)}
                    className="p-1 hover:bg-blue-900/50 rounded-full text-blue-400 transition-colors"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="relative">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${searchType} or 'Analyze this file'...`}
              className="w-full pl-12 pr-24 py-4 bg-slate-950 border border-slate-700 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all text-white placeholder-slate-500"
            />
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={20} />

            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-2">
              <input
                type="file"
                multiple
                accept="image/*,application/pdf,.txt"
                className="hidden"
                ref={fileInputRef}
                onChange={handleFileSelect}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-2 text-slate-400 hover:text-blue-400 hover:bg-slate-800 rounded-lg transition-colors"
                title="Attach file"
              >
                <Paperclip size={20} />
              </button>
              <button
                type="submit"
                disabled={loading || (!query.trim() && selectedFiles.length === 0)}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {loading ? <Loader2 className="animate-spin" size={18} /> : 'Search'}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Results Area */}
      {result && (
        <div className="flex-1 bg-slate-900 rounded-2xl shadow-sm border border-slate-800 overflow-hidden flex flex-col">
          <div className="p-6 overflow-y-auto custom-scrollbar">
            <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">AI Summary</h3>
            <div className="prose prose-invert max-w-none text-slate-300 leading-relaxed whitespace-pre-line">
              <ReactMarkdown>{result.text}</ReactMarkdown>
            </div>

            {result.sources.length > 0 && (
              <div className="mt-8 pt-6 border-t border-slate-800">
                <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">Sources</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {result.sources.map((source, idx) => (
                    <a
                      key={idx}
                      href={source.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 p-3 rounded-lg border border-slate-700 hover:border-blue-500 hover:bg-slate-800 transition-all group"
                    >
                      <div className="p-2 bg-slate-800 text-slate-500 rounded-md group-hover:bg-blue-900/30 group-hover:text-blue-400">
                        <ExternalLink size={16} />
                      </div>
                      <span className="text-sm font-medium text-slate-300 truncate group-hover:text-blue-300">
                        {source.title}
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {!result && !loading && (
        <div className="flex-1 flex flex-col items-center justify-center text-slate-600 p-8 border-2 border-dashed border-slate-800 rounded-2xl">
          <Search size={48} className="mb-4 opacity-20" />
          <p>Upload files or enter a query to start.</p>
        </div>
      )}
    </div>
  );
};