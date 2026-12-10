import mongoose from "mongoose";
import process from "node:process";

const cache = globalThis.contactDatabase || (globalThis.contactDatabase = { promise: null });
const contactSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 80,
  },
  email: {
    type: String,
    trim: true,
    lowercase: true,
    maxlength: 254,
  },
  company: {
    type: String,
    trim: true,
    maxlength: 100,
  },
  phone: {
    type: String,
    trim: true,
    maxlength: 32,
  },
});

export const Contact =
  mongoose.models.contact || mongoose.model("contact", contactSchema);

export async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    const error = new Error("Set MONGODB_URI in the Vercel project environment variables.");
    error.code = "MONGODB_URI_MISSING";
    throw error;
  }

  if (mongoose.connection.readyState === 1) return;

  if (!cache.promise) {
    cache.promise = mongoose.connect(uri).catch((error) => {
      cache.promise = null;
      throw error;
    });
  }

  await cache.promise;
}

mongoose.connection.on("disconnected", () => {
  cache.promise = null;
});
