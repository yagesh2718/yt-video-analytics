const POSITIVE_SIGNALS = new Set([
    "good", "nice", "great", "amazing", "masterpiece", "awesome", "brilliant", 
    "excellent", "fantastic", "perfect", "helpful", "useful", "loved", "incredible", 
    "best", "beautiful", "wow", "thanks", "thank you", "tq", "ty", "appreciate", 
    "glad", "clear", "understood", "finally", "saved", "lifesaver",
    "goat", "goated", "w", "dub", "peak", "super", "op", "banger", "legend", 
    "based", "underrated", "gem", "mast", "ek number", "zabardast", "kadak", 
    "sir", "bhai", "bawal", "🔥", "❤️", "🐐", "💯", "👏", "🤩", "🙌", "🚀", "🌟", "✨"
]);

const NEGATIVE_SIGNALS = new Set([
    "bad", "terrible", "trash", "waste", "boring", "worst", "awful", "garbage", 
    "useless", "fake", "clickbait", "scam", "hate", "disappointed", "suck", 
    "sucks", "unhelpful", "lost", "confusing", "confused", "wrong", "incorrect",
    "l", "ratio", "mid", "yap", "yapping", "cap", "cringe", "clueless", "bro", 
    "womp", "bakwas", "bekar", "ghatiya", "faltu", "👎", "🤮", "🗑️", "🤡", "😡", "🤬", "💀"
]);

const UTILITY_SIGNALS = new Set([
    "error", "bug", "explain", "code", "why", "help", "question", 
    "problem", "issue", "fix", "solution", "alternative", "suggestion", 
    "typo", "mistake", "update", "link", "tutorial", "guide", "github", 
    "source", "repo", "download", "stuck", "logic", "syntax", "compile",
    "audio", "video", "volume", "mic", "resolution", "screen", "blur", "echo",
    "timestamp", "part 2", "next", "doubt", "review", "skip", "intro", "outro",
    "⏱️", "⏰", "🕒", "💡", "❓", "🛠️", "🔧", "🐛"
]);

export function calculateCommentScore(commentText, likes) {
    let score = 0;
    const lowerText = commentText.toLowerCase();
    let hasValuableWord = false;

    [...POSITIVE_SIGNALS, ...NEGATIVE_SIGNALS].forEach(word => {
        if (lowerText.includes(word)) {
            score += 40; 
            hasValuableWord = true;
        }
    });

    UTILITY_SIGNALS.forEach(word => {
        if (lowerText.includes(word)) {
            score += 60;
            hasValuableWord = true;
        }
    });

    const len = commentText.length;
    if (len < 15) {
        if (!hasValuableWord) score -= 100;
        else score += 20; 
    } else if (len >= 50 && len <= 400) {
        score += 30; 
    } else if (len > 800) {
        score -= 50; 
    }

    score += Math.log10(likes + 1) * 20;

    if (/\d{1,2}:\d{2}/.test(commentText)) {
        score += 100; 
    }

    return score;
}