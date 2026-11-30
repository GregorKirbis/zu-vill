import { NextRequest, NextResponse } from "next/server";

function toBase64Url(input: string): string {
  return Buffer.from(input, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function encodeHeader(value: string): string {
  return `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

function escapeHtml(value: string): string {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function getGmailAccessToken(): Promise<string> {
  const clientId = process.env.GMAIL_CLIENT_ID;
  const clientSecret = process.env.GMAIL_CLIENT_SECRET;
  const refreshToken = process.env.GMAIL_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error(
      "Missing GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, or GMAIL_REFRESH_TOKEN in environment"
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

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(
      `Failed to refresh Gmail access token: ${data.error_description || data.error || res.status}`
    );
  }

  return data.access_token;
}

export async function POST(request: NextRequest) {
  try {
    const { input } = await request.json();

    if (!input) {
      return NextResponse.json({ message: "Invalid input data" }, { status: 400 });
    }

    const accessToken = await getGmailAccessToken();

    const fromName = process.env.GMAIL_FROM_NAME || "ZU-VIL spletna stran";
    const fromEmail = process.env.GMAIL_FROM || "gregor.kirbis@smallinvasion.com";
    const toEmails =
      process.env.GMAIL_TO || "marko@zu-vil.si, info@zu-vil.si";
    const subject = "Povpraševanje preko spletne strani";

    const firstName = escapeHtml(input.firstName);
    const lastName = escapeHtml(input.lastName);
    const phone = escapeHtml(input.phone);
    const email = escapeHtml(input.email);
    const message = escapeHtml(input.message).replace(/\n/g, "<br>");
    const productLink = escapeHtml(input.productLink);

    const htmlBody = `
      <p>Podatki:</p>
      <ul>
        <li><strong>Ime:</strong> ${firstName}</li>
        <li><strong>Priimek:</strong> ${lastName}</li>
        <li><strong>Telefon:</strong> ${phone}</li>
        <li><strong>Email:</strong> ${email}</li>
        <li><strong>Sporočilo:</strong> ${message}</li>
        ${productLink ? `<li><strong>Stran / Viličar:</strong> <a href="${productLink}">${productLink}</a></li>` : ""}
      </ul>
      <p>Lep pozdrav,<br>Zu-vil spletna stran.</p>
    `.trim();

    const headers = [
      `From: ${encodeHeader(fromName)} <${fromEmail}>`,
      `To: ${toEmails}`,
      ...(input.email ? [`Reply-To: ${String(input.email).replace(/[\r\n]/g, "")}`] : []),
      `Subject: ${encodeHeader(subject)}`,
      "MIME-Version: 1.0",
      'Content-Type: text/html; charset="UTF-8"',
      "Content-Transfer-Encoding: base64",
    ];

    const mimeMessage = `${headers.join("\r\n")}\r\n\r\n${Buffer.from(htmlBody, "utf8").toString("base64")}`;

    const sendRes = await fetch(
      "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          raw: toBase64Url(mimeMessage),
        }),
      }
    );

    if (!sendRes.ok) {
      const errBody = await sendRes.text();
      throw new Error(`Gmail API error (${sendRes.status}): ${errBody}`);
    }

    return NextResponse.json({ message: "Email sent successfully" }, { status: 200 });
  } catch (error: any) {
    console.error("Error sending email:", error);
    return NextResponse.json(
      { message: "Error sending email", error: error?.message || "Unknown error" },
      { status: 500 }
    );
  }
}
