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

export const fetchVideoDetails = async (videoId) => {
    const response = await axios.get('https://www.googleapis.com/youtube/v3/videos', {
        params: {
            part: 'snippet',
            id: videoId,
            key: process.env.YOUTUBE_API_KEY
        }
    });
    return response.data.items && response.data.items.length > 0 ? response.data.items[0] : null;
};