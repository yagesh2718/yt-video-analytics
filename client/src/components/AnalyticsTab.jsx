import React from 'react';
import { ThumbsUp, ThumbsDown, CheckCircle2, Clock, Download } from 'lucide-react';
import { jsPDF } from 'jspdf';

export default function AnalyticsTab({ analyticsData }) {
  if (!analyticsData) {
    return (
      <div className="bg-slate-900 border border-slate-800 p-12 rounded-2xl text-center text-sm text-slate-500 animate-pulse">
        Compiling AI Insights Core Matrix... Please wait.
      </div>
    );
  }

  const exportPDF = () => {
    const doc = new jsPDF();
    const margin = 20;
    let yPos = 20;

    doc.setFontSize(22);
    doc.setTextColor(220, 38, 38);
    doc.text("YouTube Video AI Analysis", margin, yPos);
    yPos += 15;

    doc.setFontSize(16);
    doc.setTextColor(0, 0, 0);
    doc.text(`Sentiment Score: ${analyticsData.rating} / 5`, margin, yPos);
    yPos += 10;
    
    doc.setFontSize(12);
    const summaryLines = doc.splitTextToSize(analyticsData.summary || '', 170);
    doc.text(summaryLines, margin, yPos);
    yPos += (summaryLines.length * 7) + 10;

    const addSection = (title, items, isTimestamp = false) => {
      if (!items || items.length === 0) return;
      if (yPos > 270) { doc.addPage(); yPos = 20; }
      
      doc.setFontSize(14);
      doc.setFont(undefined, 'bold');
      doc.text(title, margin, yPos);
      yPos += 8;
      
      doc.setFontSize(11);
      doc.setFont(undefined, 'normal');
      items.forEach(item => {
        if (yPos > 280) { doc.addPage(); yPos = 20; }
        let text = isTimestamp ? `[${item.time}] ${item.description}` : `${item.heading}: ${item.detail}`;
        const lines = doc.splitTextToSize(text, 170);
        doc.text(lines, margin, yPos);
        yPos += lines.length * 6 + 2;
      });
      yPos += 5;
    };

    addSection("What Viewers Liked", analyticsData.pros);
    addSection("What Viewers Didn't Like", analyticsData.cons);
    addSection("Bug Fixes & Suggestions", analyticsData.corrections);
    addSection("Extracted Timestamps", analyticsData.whatsCovered, true);

    doc.save("YouTube_Analysis_Report.pdf");
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start sm:items-center flex-col sm:flex-row gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-sm">
          <div className="p-5 bg-slate-900 border border-slate-800/80 rounded-2xl">
            <div className="text-xs text-slate-500 uppercase tracking-widest font-semibold mb-1">Sentiment</div>
            <div className="text-3xl font-extrabold text-amber-400">
              {analyticsData.rating} <span className="text-lg text-slate-600">/ 5</span>
            </div>
          </div>
        </div>
        
        <button onClick={exportPDF} className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 px-5 py-3 rounded-xl text-sm font-semibold transition-colors">
          <Download className="w-4 h-4" /> Export Report (PDF)
        </button>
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
        {analyticsData.corrections?.length > 0 ? (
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
        {analyticsData.whatsCovered?.length > 0 ? (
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
    </div>
  );
}