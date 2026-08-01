import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, HelpCircle } from 'lucide-react';
import { videoApi } from '../api/apiClient';

export default function ChatSidebar({ videoUrl }) {
  const [chatQuestion, setChatQuestion] = useState('');
  const [chatHistory, setChatHistory] = useState([]);
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, chatLoading]);

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!chatQuestion.trim()) return;

    const userMsg = chatQuestion;
    setChatHistory(prev => [...prev, { sender: 'user', text: userMsg }]);
    setChatQuestion('');
    setChatLoading(true);

    try {
      const response = await videoApi.sendChatQuery(videoUrl, userMsg);
      setChatHistory(prev => [...prev, { sender: 'bot', text: response.answer }]);
    } catch (err) {
      setChatHistory(prev => [...prev, { sender: 'bot', text: "Vector processing timed out. Please retry." }]);
    } finally {
      setChatLoading(false);
    }
  };

  return (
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
            <p className="font-medium">
              Example:<br/>
              What did viewers like most?<br/>
              Were there any common complaints?<br/>
              Is this video worth watching?
            </p>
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
          <div className="text-slate-500 italic text-[11px] p-2">Thinking...</div>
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
  );
}