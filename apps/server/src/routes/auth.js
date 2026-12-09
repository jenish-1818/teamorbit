import { createHash, randomBytes } from "node:crypto";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import nodemailer from "nodemailer";
import User from "../models/User.js";

const router = Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({ error: "Too many sign-in attempts. Please try again later." });
  },
});

const mailReady = Boolean(
  process.env.SMTP_HOST &&
    process.env.SMTP_FROM &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASSWORD,
);
const mailer = mailReady
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
    })
  : null;

const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    picture: user.picture || "",
  };
}

function login(req, user) {
  return new Promise((resolve, reject) => {
    req.login(user, (error) => (error ? reject(error) : resolve()));
  });
}

router.get("/me", (req, res) => {
  res.json({
    user: req.user ? publicUser(req.user) : null,
    googleConfigured: req.app.locals.googleConfigured,
    passwordResetConfigured: mailReady,
  });
});

router.post(
  "/signup",
  authLimiter,
  asyncRoute(async (req, res) => {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";

    if (!name || name.length > 80 || !emailPattern.test(email)) {
      return res.status(400).json({ error: "Enter a valid name and email address." });
    }
    if (password.length < 8 || password.length > 72) {
      return res.status(400).json({ error: "Password must be between 8 and 72 characters." });
    }

    const existing = await User.exists({ email });
    if (existing) return res.status(409).json({ error: "An account with that email already exists." });

    const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 12) });
    await login(req, user);
    res.status(201).json({ user: publicUser(user) });
  }),
);

router.post(
  "/login",
  authLimiter,
  asyncRoute(async (req, res) => {
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";
    const user = await User.findOne({ email }).select("+passwordHash");

    if (!user?.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: "Email or password is incorrect." });
    }

    await login(req, user);
    res.json({ user: publicUser(user) });
  }),
);

router.post(
  "/password-reset",
  authLimiter,
  asyncRoute(async (req, res) => {
    if (!mailer) {
      return res.status(503).json({ error: "Password reset email is not configured. Add SMTP settings to .env." });
    }
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    if (!emailPattern.test(email)) return res.status(400).json({ error: "Enter a valid email address." });

    const user = await User.findOne({ email });
    if (user) {
      const token = randomBytes(32).toString("hex");
      user.passwordResetTokenHash = createHash("sha256").update(token).digest("hex");
      user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();

      const resetUrl = new URL("/", process.env.FRONTEND_URL || "http://localhost:5173");
      resetUrl.searchParams.set("reset", token);
      await mailer.sendMail({
        from: process.env.SMTP_FROM,
        to: user.email,
        subject: "Reset your TeamOrbit password",
        text: `Use this link within one hour to reset your password: ${resetUrl}`,
      });
    }

    res.json({ message: "If an account exists for that email, a reset link has been sent." });
  }),
);

router.post(
  "/password-reset/confirm",
  authLimiter,
  asyncRoute(async (req, res) => {
    const token = typeof req.body.token === "string" ? req.body.token : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";
    if (!token || password.length < 8 || password.length > 72) {
      return res.status(400).json({ error: "Enter a valid reset link and a password between 8 and 72 characters." });
    }

    const tokenHash = createHash("sha256").update(token).digest("hex");
    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpires: { $gt: new Date() },
    });
    if (!user) return res.status(400).json({ error: "This password reset link is invalid or expired." });

    user.passwordHash = await bcrypt.hash(password, 12);
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpires = undefined;
    await user.save();
    res.json({ message: "Password updated. You can now sign in." });
  }),
);

export default router;
