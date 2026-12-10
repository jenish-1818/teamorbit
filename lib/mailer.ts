import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.MAILTRAP_HOST || "smtp.mailtrap.io",
  port: Number(process.env.MAILTRAP_PORT) || 587,
  auth: {
    user: process.env.MAILTRAP_USER!,
    pass: process.env.MAILTRAP_PASS!,
  },
});

export async function sendMagicLinkEmail({
  to,
  url,
}: {
  to: string;
  url: string;
}) {
  await transporter.sendMail({
    from: process.env.MAILTRAP_FROM || '"TeamOrbit" <noreply@localhost>',
    to,
    subject: "Sign in to TeamOrbit",
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>Sign in to TeamOrbit</title>
        </head>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f8faf8; margin: 0; padding: 40px 20px;">
          <div style="max-width: 480px; margin: 0 auto; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.06);">
            <!-- Header -->
            <div style="background: linear-gradient(135deg, #4a7c59 0%, #2d5a3d 100%); padding: 36px 40px; text-align: center;">
              <div style="display: inline-flex; align-items: center; gap: 10px;">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
                <span style="color: white; font-size: 22px; font-weight: 700; letter-spacing: -0.5px;">TeamOrbit</span>
              </div>
            </div>
            <!-- Body -->
            <div style="padding: 40px;">
              <h1 style="margin: 0 0 12px; font-size: 24px; font-weight: 700; color: #1a1a1a;">Your magic link is ready ✨</h1>
              <p style="margin: 0 0 28px; font-size: 15px; color: #6b7280; line-height: 1.6;">
                Click the button below to sign in to TeamOrbit. This link will expire in 10 minutes and can only be used once.
              </p>
              <a href="${url}" style="display: inline-block; background: linear-gradient(135deg, #4a7c59 0%, #2d5a3d 100%); color: white; text-decoration: none; font-size: 15px; font-weight: 600; padding: 14px 32px; border-radius: 10px; letter-spacing: 0.3px;">
                Sign in to TeamOrbit →
              </a>
              <p style="margin: 28px 0 0; font-size: 13px; color: #9ca3af; line-height: 1.6;">
                If you didn't request this email, you can safely ignore it. Someone may have entered your email address by mistake.
              </p>
              <hr style="border: none; border-top: 1px solid #f3f4f6; margin: 28px 0;" />
              <p style="margin: 0; font-size: 12px; color: #d1d5db;">
                Or copy and paste this URL into your browser:<br />
                <span style="color: #4a7c59; word-break: break-all; font-size: 11px;">${url}</span>
              </p>
            </div>
          </div>
        </body>
      </html>
    `,
    text: `Sign in to TeamOrbit\n\nClick this link to sign in:\n${url}\n\nThis link will expire in 10 minutes.\n\nIf you didn't request this, you can safely ignore this email.`,
  });
}
