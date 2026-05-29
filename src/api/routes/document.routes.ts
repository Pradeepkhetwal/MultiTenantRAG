import { Router } from "express";
import multer from "multer";
import fs from "fs";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { PDFParse } = require("pdf-parse");
import { chunkText } from "../../rags/chunker.js";
import { generateEmbedding } from "../../rags/embedding.js";
import { pool } from "../../config/db.js";
import { v4 as uuidv4 } from "uuid";
import { authenticateToken } from "../../middleware/auth.middleware.js";

const router = Router();

const upload = multer({
  dest: "uploads/",
});

router.post(
  "/:tenantId/documents",  authenticateToken,
  upload.single("file"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          error: "File is required",
        });
      }

      // Read uploaded PDF
      const fileBuffer = fs.readFileSync(req.file.path);

      // Extract PDF text
      const parser = new PDFParse({ data: fileBuffer });
      await parser.load();
      const pdfData = await parser.getText();

      const extractedText = pdfData.text ?? pdfData;

      // CREATE DOCUMENT RECORD HERE
      const documentId = uuidv4();

      await pool.query(
        `
        INSERT INTO documents (id, tenant_id, filename)
        VALUES ($1, $2, $3)
        `,
        [
          documentId,
          req.params.tenantId,
          req.file.originalname,
        ]
      );

      // Chunk text
      const chunks = chunkText(extractedText);

      // Generate embeddings + store chunks
      for (const chunk of chunks) {
        const embedding = await generateEmbedding(chunk);

        await pool.query(
          `
          INSERT INTO document_chunks
          (id, tenant_id, document_id, content, embedding)
          VALUES ($1, $2, $3, $4, $5)
          `,
          [
            uuidv4(),
            req.params.tenantId,
            documentId,
            chunk,
            JSON.stringify(embedding),
          ]
        );
      }

      res.json({
        message: "Document processed successfully",
        totalChunks: chunks.length,
      });

    } catch (error) {
      console.error(error);

      res.status(500).json({
        error: "Failed to process document",
      });
    }
  }
);


router.get("/:tenantId/documents",  authenticateToken, async (req, res) => {
  try {
    const { tenantId } = req.params;

    const result = await pool.query(
      `
      SELECT *
      FROM documents
      WHERE tenant_id = $1
      `,
      [tenantId]
    );

    res.json(result.rows);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      error: "Failed to fetch documents",
    });
  }
});


router.delete(
  "/:tenantId/documents/:documentId",
  authenticateToken,
  async (req, res) => {
    try {
      const { tenantId, documentId } = req.params;

      await pool.query(
        `
        DELETE FROM document_chunks
        WHERE tenant_id = $1
        AND document_id = $2
        `,
        [tenantId, documentId]
      );

      const result = await pool.query(
        `
        DELETE FROM documents
        WHERE tenant_id = $1
        AND id = $2
        RETURNING *
        `,
        [tenantId, documentId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          error: "Document not found",
        });
      }

      res.json({
        message: "Document deleted successfully",
      });
    } catch (error) {
      console.error(error);

      res.status(500).json({
        error: "Failed to delete document",
      });
    }
  }
);



export default router;