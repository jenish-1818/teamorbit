import mongoose from "mongoose";
import app, { config } from "../apps/server/src/app.js";

let connectionPromise;

async function connectToDatabase() {
  if (mongoose.connection.readyState === 1) return;
  if (!connectionPromise) {
    connectionPromise = mongoose.connect(config.mongoUri).catch((error) => {
      connectionPromise = undefined;
      throw error;
    });
  }
  await connectionPromise;
}

export default async function handler(req, res) {
  try {
    await connectToDatabase();
  } catch (error) {
    console.error("Vercel API database connection failed:", {
      name: error?.name,
      code: error?.code,
    });
    return res.status(503).json({ error: "Database unavailable. Check the production MongoDB configuration." });
  }

  return app(req, res);
}
