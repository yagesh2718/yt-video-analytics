import React, { useState } from 'react';
import axios from 'axios';
import { 
  Tv, Sparkles, MessageSquare, Search, Flame, AlertCircle, 
  ThumbsUp, ThumbsDown, CheckCircle2, HelpCircle, Clock 
} from 'lucide-react';
import { useRef, useEffect } from 'react';

export default function App() {
  const [videoUrl, setVideoUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  const [commentsData, setCommentsData] = useState(null);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [activeTab, setActiveTab] = useState('analytics'); 
  
  const [chatQuestion, setChatQuestion] = useState('');
  const [chatHistory, setChatHistory] = useState([]);
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef(null);

  const handleFetchComments = async (force = false) => {
    setLoading(true);
    setError(null);
    try {
      const response = await axios.post('http://localhost:5000/api/fetch-comments', {
        videoUrl,
        forceRefresh: force
      });
      setCommentsData(response.data);
      await handleAnalyzeVideo();
    } catch (err) {
      setError(err.response?.data?.error || "Pipeline initialization failed.");
      setLoading(false);
    }
  };

  const handleAnalyzeVideo = async () => {
    try {
      const response = await axios.post('http://localhost:5000/api/analyze-video', { videoUrl });
      setAnalyticsData(response.data.analytics);
    } catch (err) {
      setError("AI Generation parameters failed to initialize.");
    } finally {
      setLoading(false);
    }
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!chatQuestion.trim()) return;

    const userMsg = chatQuestion;
    setChatHistory(prev => [...prev, { sender: 'user', text: userMsg }]);
    setChatQuestion('');
    setChatLoading(true);

    try {
      const response = await axios.post('http://localhost:5000/api/chat', {
        videoUrl,
        question: userMsg
      });
      setChatHistory(prev => [...prev, { sender: 'bot', text: response.data.answer }]);
    } catch (err) {
      setChatHistory(prev => [...prev, { sender: 'bot', text: "Vector processing timed out. Please retry." }]);
    } finally {
      setChatLoading(false);
    }
  };

  useEffect(() => {
  chatEndRef.current?.scrollIntoView({
    behavior: 'smooth'
  });
}, [chatHistory, chatLoading]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans antialiased">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-md sticky top-0 z-50 px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-red-600 p-2 rounded-xl text-white shadow-lg shadow-red-900/30">
              <Tv className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">YouTube Video Analyzer</h1>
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
              onClick={() => handleFetchComments(false)}
              disabled={loading || !videoUrl}
              className="bg-red-600 hover:bg-red-500 disabled:bg-slate-800 disabled:text-slate-600 px-5 py-2.5 rounded-xl text-sm font-semibold tracking-wide transition-colors cursor-pointer"
            >
              {loading ? "Processing..." : "Analyze Video"}
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {error && (
          <div className="mb-8 p-4 bg-red-950/40 border border-red-800/60 rounded-2xl flex items-start gap-3 text-red-400 text-sm">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div><span className="font-bold">Execution Error:</span> {error}</div>
          </div>
        )}

        {!commentsData && !loading && (
          <div className="text-center py-24 max-w-md mx-auto">
            <div className="w-16 h-16 bg-slate-900 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-slate-800">
              <Sparkles className="w-8 h-8 text-slate-400" />
            </div>
            <h2 className="text-lg font-semibold mb-2">No Video Payload Active</h2>
            <p className="text-sm text-slate-500 leading-relaxed">
              Paste a YouTube video link to see viewer feedback, summaries, and ask questions about the video.
            </p>
          </div>
        )}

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
                {/* <button 
                  onClick={() => setActiveTab('comments')}
                  className={`pb-3 text-sm font-medium tracking-wide border-b-2 transition-colors relative flex items-center gap-2 cursor-pointer ${activeTab === 'comments' ? 'border-red-500 text-white font-semibold' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
                >
                  <Flame className="w-4 h-4" /> Filtered Array ({commentsData?.metadata?.totalRetained})
                </button> */}
              </div>

              {/* Analytics Tab */}
              {activeTab === 'analytics' && (
                <div className="space-y-6">
                  {analyticsData ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="p-5 bg-slate-900 border border-slate-800/80 rounded-2xl">
                          <div className="text-xs text-slate-500 uppercase tracking-widest font-semibold mb-1">Sentiment</div>
                          <div className="text-3xl font-extrabold text-amber-400">{analyticsData.rating} <span className="text-lg text-slate-600">/ 5</span></div>
                        </div>
                        {/* <div className="p-5 bg-slate-900 border border-slate-800/80 rounded-2xl sm:col-span-2">
                          <div className="text-xs text-slate-500 uppercase tracking-widest font-semibold mb-1">Data Origin Layer</div>
                          <div className="text-sm font-medium text-emerald-400 mt-2 flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                            Parsed via {commentsData.source === 'database_cache' ? 'Supabase Cache Memory Store' : 'Live YouTube API Ingestion Gateway'}
                          </div>
                        </div> */}
                      </div>

                      <div className="p-6 bg-slate-900 border border-slate-800/80 rounded-2xl space-y-2">
                        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Summary</h3>
                        <p className="text-slate-300 text-sm leading-relaxed font-medium">{analyticsData.summary}</p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        <div className="p-6 bg-slate-900/50 border border-slate-850 rounded-2xl space-y-4">
                          <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm tracking-wider uppercase">
                            <ThumbsUp className="w-4 h-4" /> What Viewers Liked
                          </div>
                          <ul className="space-y-3 text-xs">
                            {analyticsData.pros?.map((p, idx) => (
                              <li key={idx} className="bg-slate-900 border border-slate-800/60 rounded-xl p-3">
                                <strong className="text-slate-200 block mb-0.5">{p.heading}</strong>
                                <span className="text-slate-400">{p.detail}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="p-6 bg-slate-900/50 border border-slate-850 rounded-2xl space-y-4">
                          <div className="flex items-center gap-2 text-rose-400 font-bold text-sm tracking-wider uppercase">
                            <ThumbsDown className="w-4 h-4" /> What Viewers Didn't Like
                          </div>
                          <ul className="space-y-3 text-xs">
                            {analyticsData.cons?.map((c, idx) => (
                              <li key={idx} className="bg-slate-900 border border-slate-800/60 rounded-xl p-3">
                                <strong className="text-slate-200 block mb-0.5">{c.heading}</strong>
                                <span className="text-slate-400">{c.detail}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="p-6 bg-slate-900 border border-slate-800/80 rounded-2xl space-y-4">
                        <div className="flex items-center gap-2 text-sky-400 font-bold text-sm tracking-wider uppercase">
                          <CheckCircle2 className="w-4 h-4" /> Bug Fixes & Suggestions
                        </div>
                        {analyticsData.corrections && analyticsData.corrections.length > 0 ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {analyticsData.corrections.map((corr, idx) => (
                              <div key={idx} className="p-3.5 bg-slate-950 border border-slate-850 rounded-xl text-xs">
                                <strong className="text-slate-200 block mb-1">{corr.heading}</strong>
                                <span className="text-slate-400">{corr.detail}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-xs text-slate-500 italic">No structural bugs flagged in payload.</div>
                        )}
                      </div>

                      <div className="p-6 bg-slate-900 border border-slate-800/80 rounded-2xl space-y-4">
                        <div className="flex items-center gap-2 text-purple-400 font-bold text-sm tracking-wider uppercase">
                          <Clock className="w-4 h-4" /> Extracted Timestamps
                        </div>
                        {analyticsData.whatsCovered && analyticsData.whatsCovered.length > 0 ? (
                          <div className="flex flex-wrap gap-3">
                            {analyticsData.whatsCovered.map((ts, idx) => (
                              <div key={idx} className="flex items-center gap-2.5 bg-slate-950 border border-slate-800 px-3 py-2 rounded-xl text-xs">
                                <span className="bg-purple-900/40 text-purple-400 font-mono font-bold px-2 py-0.5 rounded border border-purple-800/30">{ts.time}</span>
                                <span className="text-slate-400 font-medium">{ts.description}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-xs text-slate-500 italic">No timestamps mentioned by viewers.</div>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="bg-slate-900 border border-slate-800 p-12 rounded-2xl text-center text-sm text-slate-500 animate-pulse">
                      Compiling AI Insights Core Matrix... Please wait.
                    </div>
                  )}
                </div>
              )}

              {/* Raw Comments Tab */}
              {activeTab === 'comments' && (
                <div className="space-y-3 max-h-[750px] overflow-y-auto pr-2">
                  {commentsData.comments?.map((comment, index) => (
                    <div key={index} className="p-4 bg-slate-900 border border-slate-850 rounded-xl space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-400">{comment.author}</span>
                        <span className="text-[10px] font-mono text-slate-600">{new Date(comment.published_at).toLocaleDateString()}</span>
                      </div>
                      <p className="text-sm text-slate-300 font-medium leading-relaxed">{comment.comment_text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Right Sidebar: Chat */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl flex flex-col h-[650px] sticky top-28">
              <div className="p-4 border-b border-slate-800 bg-slate-900/50 rounded-t-2xl flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-red-500" />
                <div>
                  <h3 className="text-sm font-bold">Ask About This Video</h3>
                  <p className="text-[10px] text-slate-500">Ask questions based on viewer comments</p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
                {chatHistory.length === 0 && (
                  <div className="text-center py-20 text-slate-600 max-w-[200px] mx-auto space-y-2">
                    <HelpCircle className="w-8 h-8 text-slate-700 mx-auto" />
                    <p className="font-medium">Example:
What did viewers like most?
Were there any common complaints?
Is this video worth watching?</p>
                  </div>
                )}
                {chatHistory.map((msg, index) => (
                  <div key={index} className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}>
                    <div className={`p-3 rounded-xl max-w-[85%] leading-relaxed border ${msg.sender === 'user' ? 'bg-red-600 border-red-500 text-white font-medium rounded-tr-none' : 'bg-slate-950 border-slate-850 text-slate-300 rounded-tl-none'}`}>
                      {msg.text}
                    </div>
                  </div>
                ))}
                {chatLoading && (
                  <div className="text-slate-500 italic text-[11px] p-2">
                    Thinking...
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              <form onSubmit={handleSendChat} className="p-3 border-t border-slate-800 bg-slate-950/30 rounded-b-2xl flex gap-2">
                <input 
                  type="text"
                  placeholder="Ask a question..."
                  value={chatQuestion}
                  onChange={(e) => setChatQuestion(e.target.value)}
                  disabled={chatLoading}
                  className="flex-1 bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500 text-slate-300 disabled:opacity-50"
                />
                <button 
                  type="submit"
                  disabled={chatLoading || !chatQuestion.trim()}
                  className="bg-red-600 hover:bg-red-500 disabled:bg-slate-800 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Ask
                </button>
              </form>
            </div>

          </div>
        )}
      </main>
    </div>
  );
}