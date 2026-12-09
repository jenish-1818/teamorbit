import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import User from "../models/User.js";

export function configurePassport(config) {
  const googleConfigured =
    Boolean(config.googleClientId) && Boolean(config.googleClientSecret);

  if (googleConfigured) {
    passport.use(
      new GoogleStrategy(
        {
          clientID: config.googleClientId,
          clientSecret: config.googleClientSecret,
          callbackURL: config.googleCallbackUrl,
          state: true,
          pkce: "S256",
        },
        async (_accessToken, _refreshToken, profile, done) => {
          try {
            const email = profile.emails?.[0]?.value;
            if (!email || profile._json.email_verified === false) {
              return done(new Error("Google did not provide a verified email address."));
            }

            let user = await User.findOne({ googleId: profile.id });
            if (!user) user = await User.findOne({ email: email.toLowerCase() });
            if (user?.googleId && user.googleId !== profile.id) {
              return done(new Error("This email is already linked to a different Google account."));
            }
            if (!user) user = new User({ email });

            user.googleId = profile.id;
            user.email = email.toLowerCase();
            user.name = profile.displayName || email;
            user.picture = profile.photos?.[0]?.value || "";
            await user.save();

            done(null, user);
          } catch (error) {
            done(error);
          }
        },
      ),
    );
  }

  passport.serializeUser((user, done) => done(null, user.id));
  passport.deserializeUser(async (id, done) => {
    try {
      done(null, await User.findById(id));
    } catch (error) {
      done(error);
    }
  });

  return { googleConfigured };
}

export default passport;
