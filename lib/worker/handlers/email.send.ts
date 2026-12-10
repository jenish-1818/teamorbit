import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.MAILTRAP_HOST || "smtp.mailtrap.io",
  port: Number(process.env.MAILTRAP_PORT) || 587,
  auth: {
    user: process.env.MAILTRAP_USER,
    pass: process.env.MAILTRAP_PASS,
  },
});

export interface EmailJobData {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export async function handleEmailSend(data: EmailJobData) {
  try {
    await transporter.sendMail({
      from: process.env.MAILTRAP_FROM || '"TeamOrbit" <noreply@localhost>',
      to: data.to,
      subject: data.subject,
      html: data.html,
      text: data.text,
    });
    console.log(`[Worker] Email dispatched to ${data.to}: "${data.subject}"`);
  } catch (error) {
    console.error(`[Worker] Failed to send email to ${data.to}:`, error);
    throw error; // Let Agenda retry according to policy
  }
}
