import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import connectDB from "./src/config/db.js";
import contactRoutes from "./src/routes/contact.routes.js";

dotenv.config();

const app = express();
app.use(express.json());
app.use(cors());
connectDB();
app.use("/api/contacts", contactRoutes);
const PORT = process.env.PORT ?? 3000;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
