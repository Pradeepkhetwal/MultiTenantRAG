import { Router } from "express";
import { pool } from "../../config/db.js";
import { generateEmbedding } from "../../rags/embedding.js";
import { generateAnswer } from "../../rags/grock.js";
import { isPromptInjection } from "../../rags/guardrails.js";
import { authenticateToken } from "../../middleware/auth.middleware.js";
const router = Router();

router.post(
  "/:tenantId/query",
  authenticateToken,
  async (req, res) => {
  try {
    const { tenantId } = req.params;
    const { question } = req.body;

    if (!question) {
      return res.status(400).json({
        error: "Question is required",
      });
    }

    if (isPromptInjection(question)) {
      return res.status(400).json({
        error: "Invalid question. Please try again.",
      });
    }

    // Generate embedding for user's question
    const questionEmbedding = await generateEmbedding(question);

    // Search only within current tenant's chunks
    const result = await pool.query(
      `
      SELECT
        content,
        document_id,
        embedding <=> $2::vector AS distance
      FROM document_chunks
      WHERE tenant_id = $1
      ORDER BY embedding <=> $2::vector
      LIMIT 5
      `,
      [
        tenantId,
        `[${questionEmbedding.join(",")}]`,
      ]
    );

  

    // No chunks found
    if (result.rows.length === 0) {
      return res.json({
        answer: "No relevant information found.",
        sources: [],
      });
    }

    const bestDistance = result.rows[0].distance;

if (bestDistance > 0.95) {
  return res.json({
    answer:
      "I could not find reliable information in the knowledge base.",
    sources: [],
  });
}

    // Build context from retrieved chunks
    const context = result.rows
      .map((row) => row.content)
      .join("\n\n");
    
    const answer = await generateAnswer(
  question,
  context
);

    // TEMPORARY RESPONSE
    // Later we'll replace this with Groq-generated answers
res.json({
  answer,
  sources: result.rows.map((row) => ({
    documentId: row.document_id,
  })),
});

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      error: "Failed to process query",
    });
  }
});

export default router;