import React from 'react';
import { Sparkles } from 'lucide-react';

export default function EmptyState() {
  return (
    <div className="text-center py-24 max-w-md mx-auto">
      <div className="w-16 h-16 bg-slate-900 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-slate-800">
        <Sparkles className="w-8 h-8 text-slate-400" />
      </div>
      <h2 className="text-lg font-semibold mb-2">No Video Payload Active</h2>
      <p className="text-sm text-slate-500 leading-relaxed">
        Paste a YouTube video link to see viewer feedback, summaries, and ask questions about the video.
      </p>
    </div>
  );
}