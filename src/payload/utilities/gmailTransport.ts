import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";

function toBase64Url(buf: Buffer): string {
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function getGmailAccessToken(): Promise<string> {
  const clientId = process.env.GMAIL_CLIENT_ID;
  const clientSecret = process.env.GMAIL_CLIENT_SECRET;
  const refreshToken = process.env.GMAIL_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error(
      "Missing GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, or GMAIL_REFRESH_TOKEN"
    );
  }

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });

  const data = (await res.json()) as any;
  if (!res.ok || !data.access_token) {
    throw new Error(
      `Failed to refresh Gmail access token: ${data.error_description || data.error || res.status}`
    );
  }

  return data.access_token;
}

export function createGmailHttpsTransport(): Transporter {
  return nodemailer.createTransport({
    name: "GmailHttpsApi",
    version: "1.0.0",
    send(mail, callback) {
      mail.message.build(async (err, messageBuffer) => {
        if (err) {
          return callback(err, null as any);
        }

        try {
          const accessToken = await getGmailAccessToken();
          const sendRes = await fetch(
            "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${accessToken}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                raw: toBase64Url(messageBuffer),
              }),
            }
          );

          if (!sendRes.ok) {
            const errBody = await sendRes.text();
            throw new Error(`Gmail API error (${sendRes.status}): ${errBody}`);
          }

          const result = (await sendRes.json()) as any;
          callback(null, {
            envelope: mail.message.getEnvelope(),
            messageId: result?.id || mail.message.messageId(),
          } as any);
        } catch (sendErr: any) {
          callback(sendErr, null as any);
        }
      });
    },
  });
}
