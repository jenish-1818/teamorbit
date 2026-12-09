import mongoose from "mongoose";
import app, { config } from "./app.js";

try {
  await mongoose.connect(config.mongoUri);
  app.listen(config.port, "127.0.0.1", () => {
    console.log(`Internal API listening on http://127.0.0.1:${config.port}`);
  });
} catch (error) {
  console.error("Failed to connect to MongoDB:", error);
  process.exitCode = 1;
}
