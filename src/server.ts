import dotenv from "dotenv";
import next from "next";
import nextBuild from "next/dist/build";
import path from "path";

dotenv.config({
  path: path.resolve(__dirname, "../.env"),
});

import express from "express";
import payload from "payload";
import { createGmailHttpsTransport } from "./payload/utilities/gmailTransport";


const app = express();
const PORT = process.env.PORT || 3000;

const start = async (): Promise<void> => {
  const hasGmailOAuth = Boolean(
    process.env.GMAIL_CLIENT_ID &&
      process.env.GMAIL_CLIENT_SECRET &&
      process.env.GMAIL_REFRESH_TOKEN
  );

  await payload.init({
    secret: process.env.PAYLOAD_SECRET || "",
    express: app,
    ...(hasGmailOAuth
      ? {
          email: {
            fromName: process.env.GMAIL_FROM_NAME || "ZU-VIL spletna stran",
            fromAddress: process.env.GMAIL_FROM || "gregor.kirbis@smallinvasion.com",
            transport: createGmailHttpsTransport(),
          },
        }
      : {}),
    onInit: () => {
      payload.logger.info(`Payload Admin URL: ${payload.getAdminURL()}`);
    },
  });

  if (process.env.NEXT_BUILD) {
    app.listen(PORT, async () => {
      payload.logger.info(`Next.js is now building...`);
      // @ts-expect-error
      await nextBuild(path.join(__dirname, "../"));
      process.exit();
    });

    return;
  }

  const nextApp = next({
    dev: process.env.NODE_ENV !== "production",
  });

  const nextHandler = nextApp.getRequestHandler();

  app.use((req, res) => nextHandler(req, res));

  nextApp.prepare().then(() => {
    payload.logger.info("Starting Next.js...");

    app.listen(PORT, async () => {
      payload.logger.info(`Next.js App URL: ${process.env.PAYLOAD_PUBLIC_SERVER_URL}`);
    });
  });
};

start();
