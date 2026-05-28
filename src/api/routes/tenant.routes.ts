import { Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { pool } from "../../config/db.js";

const router = Router();

router.post("/", async (req, res) => {
  try {
    const { name } = req.body;

    if (!name) {
      return res.status(400).json({
        error: "Tenant name is required",
      });
    }

    const tenantId = uuidv4();

    await pool.query(
      `
      INSERT INTO tenants (id, name)
      VALUES ($1, $2)
      `,
      [tenantId, name]
    );

    res.status(201).json({
      id: tenantId,
      name,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      error: "Failed to create tenant",
    });
  }
});


router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `
      SELECT *
      FROM tenants
      WHERE id = $1
      `,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: "Tenant not found",
      });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      error: "Failed to fetch tenant",
    });
  }
});

export default router;