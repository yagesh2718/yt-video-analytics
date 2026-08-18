import { useState, useRef, useEffect } from 'react';
import { videoApi } from '../api/apiClient';

export const useVideoAnalysis = () => {
  const [videoUrl, setVideoUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [progressMsg, setProgressMsg] = useState('');
  const [commentsData, setCommentsData] = useState(null);
  const [analyticsData, setAnalyticsData] = useState(null);
  
  const clientId = useRef(crypto.randomUUID());
  const ws = useRef(null);

  useEffect(() => {
    ws.current = new WebSocket('ws://localhost:5000');
    
    ws.current.onopen = () => {
      ws.current.send(JSON.stringify({ type: 'register', clientId: clientId.current }));
    };

    ws.current.onmessage = async (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'progress') setProgressMsg(data.status);
        if (data.type === 'error') {
            setError(data.payload || data.status);
            setLoading(false);
            setProgressMsg('');
        }
        if (data.type === 'comments_ready') {
            setCommentsData({ comments: data.payload }); 
            setProgressMsg('Triggering AI Analysis...');
            try {
                const analyticsResponse = await videoApi.analyzeVideo(videoUrl, clientId.current);
                setAnalyticsData(analyticsResponse.analytics);
            } catch (err) {
                setError(err.response?.data?.error || err.message);
            } finally {
                setLoading(false);
                setProgressMsg('');
            }
        }
      } catch (e) {
        console.error(e);
      }
    };

    return () => {
      if (ws.current) ws.current.close();
    };
  }, [videoUrl]); 

  const processVideo = async (urlToProcess, force = false) => {
    try {
      setLoading(true);
      setError('');
      setCommentsData(null);
      setAnalyticsData(null);
      setVideoUrl(urlToProcess);
      
      await videoApi.fetchComments(urlToProcess, force, clientId.current);
      
    } catch (err) {
      setError(err.response?.data?.error || err.message);
      setLoading(false);
    }
  };

  return { videoUrl, setVideoUrl, loading, error, progressMsg, commentsData, analyticsData, processVideo };
};
