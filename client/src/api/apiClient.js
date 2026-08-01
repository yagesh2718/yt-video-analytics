import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:5000/api',
});

export const videoApi = {
  fetchComments: async (videoUrl, forceRefresh = false) => {
    const response = await api.post('/fetch-comments', { videoUrl, forceRefresh });
    return response.data;
  },
  
  analyzeVideo: async (videoUrl) => {
    const response = await api.post('/analyze-video', { videoUrl });
    return response.data;
  },
  
  sendChatQuery: async (videoUrl, question) => {
    const response = await api.post('/chat', { videoUrl, question });
    return response.data;
  }
};