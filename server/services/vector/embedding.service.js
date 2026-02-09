import { OpenRouter } from '@openrouter/sdk';
import config from "../../utils/config.js";

const openRouter = new OpenRouter({
    apiKey: config.OPENROUTER_API_KEY,
});

const MODEL = 'openai/text-embedding-3-small';

/**
 * Minimal, patent-safe normalization
 */
function normalize(text) {
    return text
        .replace(/\r/g, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

export async function generateEmbedding(text) {
    if (!text) return null;

    const cleanText = normalize(text);

    try {
        const response = await openRouter.embeddings.generate({
            model: MODEL,
            input: cleanText,
        });

        if (!response?.data?.[0]?.embedding) {
            console.error('[EMBEDDING ERROR] Unexpected response structure:', JSON.stringify(response));
            return null;
        }

        return response.data[0].embedding;
    } catch (error) {
        console.error('[EMBEDDING FAILED] OpenRouter Error:', error.message);
        return null;
    }
}

export async function generateBatchEmbeddings(texts) {
    if (!texts || texts.length === 0) return [];

    const cleanTexts = texts.map(normalize);

    try {
        const response = await openRouter.embeddings.generate({
            model: MODEL,
            input: cleanTexts,
        });

        if (!response?.data) {
            console.error('[EMBEDDING ERROR] Unexpected batch response structure:', JSON.stringify(response));
            return [];
        }

        return response.data.map(item => item.embedding);
    } catch (error) {
        console.error('[EMBEDDING FAILED] OpenRouter Batch Error:', error.message);
        return [];
    }
}
