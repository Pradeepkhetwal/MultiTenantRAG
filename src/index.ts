import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import tenantRoutes from "../src/api/routes/tenant.routes.js";
import documentRoutes from "../src/api/routes/document.routes.js";
import queryRoutes from "../src/api/routes/query.routes.js";
import authRoutes from "./api/routes/auth.routes.js";
dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());
app.use("/tenant", tenantRoutes);
app.use("/tenant", documentRoutes);
app.use("/tenant", queryRoutes);
app.use("/auth", authRoutes);
const PORT = process.env.PORT || 3000;
app.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
  });
});
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});