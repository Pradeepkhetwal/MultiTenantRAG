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

const router = Router();

const upload = multer({
  dest: "uploads/",
});

router.post(
  "/:tenantId/documents",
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

export default router;