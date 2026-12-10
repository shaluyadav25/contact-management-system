import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import connectDB from "./src/config/db.js";
import contactRoutes from "./src/routes/contact.routes.js";

dotenv.config();

const app = express();
app.use(express.json());
app.use(cors());
app.use("/api/contacts", contactRoutes);
const PORT = process.env.PORT ?? 3000;

connectDB()
  .then(() => {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server is running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Failed to start server:", error.message);
    process.exitCode = 1;
  });
