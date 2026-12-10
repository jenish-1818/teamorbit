import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { magicLink } from "better-auth/plugins";
import clientPromise from "@/lib/db/mongodb";
import { sendMagicLinkEmail } from "@/lib/mailer";

// Resolve the MongoClient to a Database instance for the adapter
const client = await clientPromise;
const db = client.db();

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
  secret: process.env.BETTER_AUTH_SECRET!,

  // Pass the Database instance to the adapter (omit client option to support standalone MongoDB without replica sets)
  database: mongodbAdapter(db),
  // Trusted origins for CSRF protection (add localhost ports)
  trustedOrigins: [
    "http://localhost:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:3001"
  ],
  // Disable CSRF check in development for easier testing
  advanced: { disableCSRFCheck: process.env.NODE_ENV === "development" },

  plugins: [
    magicLink({
      sendMagicLink: async ({ email, url }) => {
        await sendMagicLinkEmail({ to: email, url });
      },
      expiresIn: 60 * 10, // 10 minutes
    }),
  ],

  emailAndPassword: {
    enabled: false,
  },

  user: {
    additionalFields: {
      onboardingCompleted: {
        type: "boolean",
        defaultValue: false,
      },
      currentWorkspaceId: {
        type: "string",
        required: false,
      },
    },
  },

  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24, // 1 day
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5, // 5 minutes
    },
  },
});

export type Session = typeof auth.$Infer.Session;
export type User = typeof auth.$Infer.Session.user;
