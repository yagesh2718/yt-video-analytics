import { useState, useEffect, useRef } from 'react';
import { videoApi } from '../api/apiClient';

export function useVideoAnalysis() {
  const [videoUrl, setVideoUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [progressMsg, setProgressMsg] = useState('');
  const [error, setError] = useState(null);
  const [commentsData, setCommentsData] = useState(null);
  const [analyticsData, setAnalyticsData] = useState(null);
  
  const clientId = useRef(crypto.randomUUID());
  const ws = useRef(null);

  useEffect(() => {
    ws.current = new WebSocket('ws://localhost:5000');
    
    ws.current.onopen = () => {
      ws.current.send(JSON.stringify({ type: 'register', clientId: clientId.current }));
    };

    ws.current.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'progress') {
          setProgressMsg(data.status);
        }
      } catch (e) {}
    };

    return () => {
      if (ws.current) ws.current.close();
    };
  }, []);

  const processVideo = async (urlToProcess, force = false) => {
    if (!urlToProcess) return;
    
    setLoading(true);
    setProgressMsg('Connecting to pipeline...');
    setError(null);
    
    try {
      const commentsResponse = await videoApi.fetchComments(urlToProcess, force, clientId.current);
      setCommentsData(commentsResponse);
      
      const analyticsResponse = await videoApi.analyzeVideo(urlToProcess, clientId.current);
      setAnalyticsData(analyticsResponse.analytics);
    } catch (err) {
      setError(err.response?.data?.error || err.message || "Pipeline initialization failed.");
    } finally {
      setLoading(false);
      setProgressMsg('');
    }
  };

  return {
    videoUrl,
    setVideoUrl,
    loading,
    progressMsg,
    error,
    commentsData,
    analyticsData,
    processVideo
  };
}