import dotenv from "dotenv";
import express from "express";
import session from "express-session";
import MongoStore from "connect-mongo";
import mongoose from "mongoose";
import { fileURLToPath } from "node:url";
import passport, { configurePassport } from "./config/passport.js";
import authRoutes from "./routes/auth.js";
import workspaceRoutes from "./routes/workspace.js";

dotenv.config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)) });

const isProduction =
  process.env.NODE_ENV === "production" ||
  process.env.VERCEL_ENV === "production" ||
  process.env.VERCEL_ENV === "preview";
const isVercel = Boolean(process.env.VERCEL);
const vercelUrl = process.env.VERCEL_URL;
const frontendUrl = process.env.FRONTEND_URL || (vercelUrl ? `https://${vercelUrl}` : "https://localhost:5173");
export const config = {
  port: Number(process.env.PORT || 3001),
  mongoUri: process.env.MONGODB_URI || (isVercel || isProduction ? "" : "mongodb://127.0.0.1:27017/teamorbit"),
  sessionSecret: process.env.SESSION_SECRET,
  googleClientId: process.env.GOOGLE_CLIENT_ID,
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET,
  googleCallbackUrl:
    process.env.GOOGLE_CALLBACK_URL || new URL("/auth/google/callback", frontendUrl).toString(),
  frontendUrl,
  isProduction,
};

if (isVercel || config.isProduction) {
  if (!config.mongoUri) {
    throw new Error("MONGODB_URI must be set to a reachable MongoDB database in production.");
  }
  let mongoHostname;
  try {
    mongoHostname = new URL(config.mongoUri).hostname.replace(/^\[|\]$/g, "").toLowerCase();
  } catch {
    throw new Error("MONGODB_URI must be a valid MongoDB connection string in production.");
  }
  if (
    mongoHostname === "localhost" ||
    mongoHostname.endsWith(".localhost") ||
    mongoHostname === "::1" ||
    /^127(?:\.\d{1,3}){3}$/.test(mongoHostname)
  ) {
    throw new Error("MONGODB_URI must use a hosted database in production; localhost is not reachable from Vercel.");
  }
}
if (!config.sessionSecret || config.sessionSecret.length < 32) {
  throw new Error("SESSION_SECRET must be set to a random value of at least 32 characters.");
}

const { googleConfigured } = configurePassport(config);
const app = express();
app.locals.googleConfigured = googleConfigured;
app.locals.frontendUrl = config.frontendUrl;

if (config.isProduction) {
  app.set("trust proxy", 1);
}

app.use(
  session({
    name: "teamorbit.sid",
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({ mongoUrl: config.mongoUri }),
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: config.isProduction,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    },
  }),
);
const defaultJsonParser = express.json({ limit: "100kb" });
const taskCreateJsonParser = express.json({ limit: "10mb" });
app.use((req, res, next) => {
  if (req.method === "POST" && /^\/api\/projects\/[^/]+\/tasks\/?$/.test(req.path)) {
    return taskCreateJsonParser(req, res, next);
  }
  return defaultJsonParser(req, res, next);
});
app.use(passport.initialize());
app.use(passport.session());

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
  });
});

app.use("/api/auth", authRoutes);
app.use("/api", workspaceRoutes);

app.get(["/auth/google", "/api/auth/google"], (req, res, next) => {
  const inviteToken = typeof req.query.invite === "string" ? req.query.invite : "";
  if (/^[\w-]{43}$/.test(inviteToken)) {
    res.cookie("teamorbit.invite", inviteToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: config.isProduction,
      maxAge: 10 * 60 * 1000,
      path: "/",
    });
  }
  if (!googleConfigured) {
    return res.status(503).send("Google sign-in is not configured. Set the Google credentials in .env.");
  }
  passport.authenticate("google", { scope: ["profile", "email"] })(req, res, next);
});

app.get(
  ["/auth/google/callback", "/api/auth/google/callback"],
  (req, res, next) => {
    if (!googleConfigured) {
      return res.redirect(`${config.frontendUrl}/?auth=not-configured`);
    }
    passport.authenticate("google", {
      failureRedirect: `${config.frontendUrl}/?auth=failed`,
    })(req, res, next);
  },
  (req, res) => {
    const redirectUrl = new URL("/", config.frontendUrl);
    redirectUrl.searchParams.set("auth", "success");
    const inviteCookie = req.headers.cookie
      ?.split(";")
      .map((cookie) => cookie.trim())
      .find((cookie) => cookie.startsWith("teamorbit.invite="));
    const inviteToken = inviteCookie ? inviteCookie.slice("teamorbit.invite=".length) : "";
    if (/^[\w-]{43}$/.test(inviteToken)) redirectUrl.searchParams.set("invite", inviteToken);
    res.clearCookie("teamorbit.invite", { httpOnly: true, sameSite: "lax", secure: config.isProduction, path: "/" });
    res.redirect(redirectUrl.toString());
  },
);

app.post(["/auth/logout", "/api/auth/logout"], (req, res, next) => {
  req.logout((logoutError) => {
    if (logoutError) return next(logoutError);
    req.session.destroy((sessionError) => {
      if (sessionError) return next(sessionError);
      res.clearCookie("teamorbit.sid");
      res.status(204).end();
    });
  });
});

app.use((error, _req, res, next) => {
  console.error("Request failed:", error);
  if (res.headersSent) return next(error);
  if (error?.type === "entity.too.large") return res.status(413).json({ error: "The request is too large." });
  res.status(500).json({ error: "The request could not be completed." });
});

export default app;
