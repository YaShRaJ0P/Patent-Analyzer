import { providerStrategy } from "langchain";
import { ChatGroq } from "@langchain/groq";
import { z } from "zod";
import { getIpDetailsTool } from "./utils/aiTools.js";

/* =====================================================
   RATIONALE SCHEMA (STRUCTURED OUTPUT)
===================================================== */

export const RationaleSchema = z.object({
    similarityScore: z.number().min(0).max(1),
    isConflict: z.boolean(),
    rationale: z.string(),
    keySimilarities: z.array(z.string()),
    keyDifferences: z.array(z.string())
});

const model = new ChatGroq({
    apiKey: process.env.GROQ_API_KEY,
    modelName: "llama-3.3-70b-versatile",
    temperature: 0,
    responseFormat: providerStrategy(RationaleSchema),
    tools: [getIpDetailsTool],
});

/**
 * Generates technical rationale for a pairwise claim comparison.
 * Uses tools to fetch full patent context if needed.
 */
export async function generateRationale(sourceIpId, targetIpId, sourceText, targetText) {
    try {
        let currentMessages = [
            {
                role: "system",
                content: `
You are a patent analysis expert. Compare two claim snippets and provide a detailed technical rationale.
- High similarity (0.8+) implies near-identical technical implementation.
- Low similarity (<0.4) implies distinct technical fields or methods.

If you need more context (e.g., surrounding claims or diagrams), use 'get_ip_details' for 
Source ID: ${sourceIpId} or Target ID: ${targetIpId}.
`
            },
            {
                role: "user",
                content: `
SOURCE CLAIM Snippet:
${sourceText}

TARGET CLAIM Snippet:
${targetText}

Compare them and return structured rationale.
`
            }
        ];

        let response = await model.invoke(currentMessages);

        // Tool-calling loop
        if (response.tool_calls && response.tool_calls.length > 0) {
            const toolResults = [];
            for (const toolCall of response.tool_calls) {
                const output = await getIpDetailsTool.invoke(toolCall.args);
                toolResults.push({
                    role: "tool",
                    content: JSON.stringify(output),
                    tool_call_id: toolCall.id
                });
            }
            // Final structured response
            response = await model.invoke([...currentMessages, response, ...toolResults]);
        }

        return response.structuredResponse;
    } catch (error) {
        console.error("[RATIONALE FAILED]", error.message);
        return {
            similarityScore: 0,
            isConflict: false,
            rationale: "Rationale generation failed during agentic loop.",
            keySimilarities: [],
            keyDifferences: []
        };
    }
}
