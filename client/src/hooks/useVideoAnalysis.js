import { useState } from 'react';
import { videoApi } from '../api/apiClient';

export function useVideoAnalysis() {
  const [videoUrl, setVideoUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [commentsData, setCommentsData] = useState(null);
  const [analyticsData, setAnalyticsData] = useState(null);

  const processVideo = async (urlToProcess, force = false) => {
    if (!urlToProcess) return;
    
    setLoading(true);
    setError(null);
    
    try {
      // Step 1: Fetch and embed comments
      const commentsResponse = await videoApi.fetchComments(urlToProcess, force);
      setCommentsData(commentsResponse);
      
      // Step 2: Trigger AI Analysis
      const analyticsResponse = await videoApi.analyzeVideo(urlToProcess);
      setAnalyticsData(analyticsResponse.analytics);
    } catch (err) {
      setError(err.response?.data?.error || err.message || "Pipeline initialization failed.");
    } finally {
      setLoading(false);
    }
  };

  return {
    videoUrl,
    setVideoUrl,
    loading,
    error,
    commentsData,
    analyticsData,
    processVideo
  };
}