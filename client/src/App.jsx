import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import Header from './components/Header';
import ErrorAlert from './components/ErrorAlert';
import EmptyState from './components/EmptyState';
import AnalyticsTab from './components/AnalyticsTab';
import ChatSidebar from './components/ChatSidebar';
import { useVideoAnalysis } from './hooks/useVideoAnalysis';

export default function App() {
  const {
    videoUrl,
    setVideoUrl,
    loading,
    progressMsg,
    error,
    commentsData,
    analyticsData,
    processVideo
  } = useVideoAnalysis();
  
  const [activeTab, setActiveTab] = useState('analytics');

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans antialiased">
      <Header 
        videoUrl={videoUrl}
        setVideoUrl={setVideoUrl}
        onAnalyze={processVideo}
        loading={loading}
        progressMsg={progressMsg}
      />

      <main className="max-w-7xl mx-auto px-6 py-8">
        <ErrorAlert error={error} />

        {!commentsData && !loading && <EmptyState />}

        {commentsData && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            {/* Left/Center Panel */}
            <div className="lg:col-span-2 space-y-6">
              <div className="flex border-b border-slate-800 gap-6">
                <button 
                  onClick={() => setActiveTab('analytics')}
                  className={`pb-3 text-sm font-medium tracking-wide border-b-2 transition-colors relative flex items-center gap-2 cursor-pointer ${activeTab === 'analytics' ? 'border-red-500 text-white font-semibold' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
                >
                  <Sparkles className="w-4 h-4" /> AI Analytics Summary
                </button>
              </div>

              {activeTab === 'analytics' && (
                <AnalyticsTab analyticsData={analyticsData} />
              )}
            </div>

            {/* Right Sidebar: Chat */}
            <ChatSidebar videoUrl={videoUrl} />
          </div>
        )}
      </main>
    </div>
  );
}