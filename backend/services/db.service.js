import { supabase } from '../config/supabase.config.js';

export const getVideoRecord = async (videoId) => {
    return await supabase.from('videos').select('fetched_at').eq('video_id', videoId).single();
};

export const getCachedComments = async (videoId) => {
    return await supabase.from('comments')
        .select('comment_id:id, author, text:comment_text, published_at')
        .eq('video_id', videoId);
};

export const clearVideoCache = async (videoId) => {
    await supabase.from('videos').upsert({ video_id: videoId, fetched_at: new Date().toISOString() });
    await supabase.from('comments').delete().eq('video_id', videoId);
    await supabase.from('video_analytics').delete().eq('video_id', videoId);
};

export const saveComments = async (payload) => {
    return await supabase.from('comments').insert(payload);
};

export const getCachedAnalytics = async (videoId) => {
    return await supabase.from('video_analytics').select('analytics').eq('video_id', videoId).single();
};

export const getCommentTexts = async (videoId) => {
    return await supabase.from('comments').select('comment_text').eq('video_id', videoId);
};

export const saveAnalytics = async (videoId, analytics) => {
    return await supabase.from('video_analytics').insert({ video_id: videoId, analytics });
};

export const matchComments = async (vectorString, videoId) => {
    return await supabase.rpc('match_comments', {
        query_embedding: vectorString,
        match_threshold: 0.15,
        match_count: 15,
        p_video_id: videoId
    });
};