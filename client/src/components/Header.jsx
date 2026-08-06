import React from 'react';
import { Tv, Search } from 'lucide-react';

export default function Header({ videoUrl, setVideoUrl, onAnalyze, loading, progressMsg }) {
  return (
    <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-md sticky top-0 z-50 px-6 py-4">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="bg-red-600 p-2 rounded-xl text-white shadow-lg shadow-red-900/30">
            <Tv className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
              YouTube Video Analyzer
            </h1>
            <p className="text-xs text-slate-500">Understand what viewers think about any video</p>
          </div>
        </div>
        
        <div className="flex w-full sm:w-auto max-w-xl flex-1 items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input 
              type="text"
              placeholder="Paste YouTube Link (watch?v=...)"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-red-500 transition-colors placeholder:text-slate-600 text-slate-200"
            />
          </div>
          <button 
            onClick={() => onAnalyze(videoUrl)}
            disabled={loading || !videoUrl}
            className="bg-red-600 hover:bg-red-500 disabled:bg-slate-800 disabled:text-slate-600 px-5 py-2.5 rounded-xl text-sm font-semibold tracking-wide transition-colors cursor-pointer min-w-[200px]"
          >
            {loading ? (progressMsg || "Processing...") : "Analyze Video"}
          </button>
        </div>
      </div>
    </header>
  );
}