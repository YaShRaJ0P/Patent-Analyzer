import { providerStrategy } from "langchain";
import { ChatGroq } from "@langchain/groq";
import { z } from "zod";
import { getIpDetailsTool } from "./utils/aiTools.js";

/* =====================================================
   STRUCTURED ADVISORY OUTPUT
   (Matches SimilaritySnapshot Schema)
===================================================== */

export const AdvisoryAnalysisSchema = z.object({
    suggestedConflict: z.boolean(),
    confidence: z.number().min(0).max(1),
    claimAnalysis: z.array(
        z.object({
            targetClaim: z.number(),
            sourceClaims: z.array(z.number()),
            matchType: z.enum(["SINGLE", "COMBINED"]),
            rationale: z.string()
        })
    ),
    diagramSupport: z.object({
        used: z.boolean(),
        explanation: z.string().optional()
    }),
    reasoning: z.string()
});

const model = new ChatGroq({
    apiKey: process.env.GROQ_API_KEY,
    modelName: "llama-3.3-70b-versatile",
    temperature: 0,
    responseFormat: providerStrategy(AdvisoryAnalysisSchema),
    tools: [getIpDetailsTool]
});

/**
 * Main Agentic Comparison Function
 * Uses tools to fetch patent details on-demand.
 */
export async function runAgenticComparison(targetIpId, candidateIpId) {
    try {
        let currentMessages = [
            {
                role: "system",
                content: `
You are an expert Patent Examiner AI support agent.
Your goal is to analyze the similarity between a TARGET patent and a potential CANDIDATE conflict.

AVAILABLE TOOLS:
- 'get_ip_details': Use this to fetch claims, dependencies, and diagram summaries for both patents.

STRICT RULES:
1. ALWAYS fetch details for BOTH patents (ID: ${targetIpId} and ID: ${candidateIpId}) before performing analysis.
2. Focus on CLAIM-TO-CLAIM anticipation.
3. A claim is anticipated only if ALL its essential technical elements exist in the candidate.
4. If diagrams provide support for your conclusion, mention them in 'diagramSupport'.
5. Confidence > 0.7 should only be used if there is substantial evidence of anticipation.
`
            },
            {
                role: "user",
                content: "Execute analysis."
            }
        ];

        let response = await model.invoke(currentMessages);

        // Simple 1-step tool loop for Target & Candidate fetching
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

            // Invoke model again with tool results to get final analysis
            response = await model.invoke([...currentMessages, response, ...toolResults]);
        }

        const advisory = response.structuredResponse;

        // Post-validation (Anti-Hallucination)
        // We might need to fetch target claims separately to validate numbers if the model hallucinates them.
        // But the structuredResponse is our primary goal.

        return advisory;

    } catch (error) {
        console.error("[AGENTIC ANALYSIS FAILED]", error.message);
        return {
            suggestedConflict: false,
            confidence: 0,
            claimAnalysis: [],
            diagramSupport: { used: false },
            reasoning: "Advisory analysis failed or agentic loop was interrupted."
        };
    }
}
