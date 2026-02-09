import { tool } from "langchain";
import { z } from "zod";
import IP from "../../../models/ip.model.js";

/**
 * Tool to fetch structured patent details by ID.
 * This allows agents to dynamically explore claims, descriptions, and diagram summaries.
 */
export const getIpDetailsTool = tool(
    async ({ ipId }) => {
        try {
            const ip = await IP.findById(ipId);
            if (!ip) {
                return { error: `Patent with ID ${ipId} not found.` };
            }

            // Return only relevant structured data to save tokens and focus analysis
            return {
                id: ip._id,
                title: ip.title,
                ipc: ip.ipc,
                ingestion: {
                    structured: {
                        claims: (ip.ingestion?.structured?.claims || []).map(c => ({
                            claimNo: c.claimNo,
                            text: c.text,
                            dependsOn: c.dependsOn,
                            expandedText: c.expandedText
                        })),
                        diagrams: (ip.ingestion?.structured?.diagrams || []).map(d => ({
                            diagramId: d.diagramId,
                            type: d.type,
                            semanticSummary: d.semanticSummary
                        }))
                    }
                }
            };
        } catch (error) {
            console.error(`[TOOL ERROR] get_ip_details:`, error.message);
            return { error: "Failed to retrieve patent details." };
        }
    },
    {
        name: "get_ip_details",
        description: "Fetch structured details of a patent (claims, diagram summaries) using its ID.",
        schema: z.object({
            ipId: z.string().describe("The MongoDB ID of the IP/Patent document")
        })
    }
);
