import { z } from "zod";
import { providerStrategy, HumanMessage } from "langchain";
import { ChatGroq } from "@langchain/groq";

/* ----------------------------- */
/* Structured Vision Schema */
/* ----------------------------- */

const DiagramVisionSchema = z.object({
    type: z.enum([
        "flowchart",
        "block_diagram",
        "mechanical",
        "architecture",
        "unknown"
    ]),
    semanticSummary: z.string(),
    components: z.array(z.string()).default([]),
    connections: z.array(z.string()).default([]),
    labels: z.array(z.string()).default([]),
    confidence: z.number().min(0).max(1)
});

const model = new ChatGroq({
    apiKey: process.env.GROQ_API_KEY,
    modelName: "llama-3.2-11b-vision-preview", // Vision model
    temperature: 0,
    responseFormat: providerStrategy(DiagramVisionSchema),
});


/**
 * Analyze a patent diagram image (BUFFER INPUT ONLY)
 * Aligned with patentIngest.consumer.js
 */
export async function analyzeDiagram(imageBuffer) {
    try {
        const base64Image = imageBuffer.toString("base64");

        const result = await model.invoke([
            new HumanMessage({
                content: [
                    {
                        type: "text",
                        text: `
You are analyzing a patent diagram image.
Populate all fields: type (choose best fit), semanticSummary, components (list of main hardware/software parts), connections (how they relate), labels (visible text in diagram), and confidence.
Be technical and factual.
`
                    },
                    {
                        type: "image_url",
                        image_url: {
                            url: `data:image/png;base64,${base64Image}`
                        }
                    }
                ]
            })
        ]);

        return result.structuredResponse;

    } catch (error) {
        console.error("[DIAGRAM ANALYSIS FAILED]", error.message);
        return {
            type: "unknown",
            semanticSummary: "Diagram analysis failed or model timed out.",
            components: [],
            connections: [],
            labels: [],
            confidence: 0
        };
    }
}
