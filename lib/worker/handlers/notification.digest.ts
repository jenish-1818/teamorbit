import {
  notificationPrefsCol,
  notificationsCol,
} from "@/lib/db/collections";
import { handleEmailSend } from "./email.send";

export async function handleNotificationDigest() {
  console.log("[Worker] Running notification digest scan...");

  const [pCol, nCol] = await Promise.all([
    notificationPrefsCol(),
    notificationsCol(),
  ]);

  // Find users who opted into daily digest
  const digestPrefs = await pCol.find({ dailyDigest: true }).toArray();
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  for (const pref of digestPrefs) {
    const unread = await nCol
      .find({
        recipientId: pref.userId,
        isRead: false,
        createdAt: { $gte: since },
      })
      .toArray();

    if (unread.length === 0) continue;

    const listHtml = unread
      .map((n) => `<li><strong>${n.title}</strong> - ${n.body || ""}</li>`)
      .join("");

    await handleEmailSend({
      to: pref.userId,
      subject: `TeamOrbit Daily Digest (${unread.length} updates)`,
      html: `
        <h2>Your TeamOrbit Daily Digest</h2>
        <p>Here are your unread notifications from the last 24 hours:</p>
        <ul>${listHtml}</ul>
      `,
      text: `You have ${unread.length} unread notifications on TeamOrbit.`,
    });
  }
}
