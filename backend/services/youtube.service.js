import axios from 'axios';

export const fetchYoutubeComments = async (videoId) => {
    const response = await axios.get('https://www.googleapis.com/youtube/v3/commentThreads', {
        params: {
            part: 'snippet,replies', 
            videoId: videoId,
            maxResults: 100,
            textFormat: 'plainText',
            key: process.env.YOUTUBE_API_KEY
        }
    });
    return response.data.items;
};