import React from 'react';
import { AlertCircle } from 'lucide-react';

export default function ErrorAlert({ error }) {
  if (!error) return null;
  
  return (
    <div className="mb-8 p-4 bg-red-950/40 border border-red-800/60 rounded-2xl flex items-start gap-3 text-red-400 text-sm">
      <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
      <div><span className="font-bold">Execution Error:</span> {error}</div>
    </div>
  );
}