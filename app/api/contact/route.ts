import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { MAX_ATTACHMENT_BYTES, isAllowedAttachment } from "@/lib/attachment";

export const runtime = "nodejs";

const MAX_MESSAGE = 8000;

function isValidEmail(s: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

export async function POST(req: NextRequest) {
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();

  if (!smtpUser || !smtpPass) {
    return NextResponse.json(
      {
        error:
          "Kontaktformular ist nicht konfiguriert. Bitte SMTP_USER und SMTP_PASS in Vercel hinterlegen.",
      },
      { status: 503 }
    );
  }

  let body: FormData;
  try {
    body = await req.formData();
  } catch {
    return NextResponse.json({ error: "Ungültige Anfrage." }, { status: 400 });
  }

  const field = (k: string) => {
    const v = body.get(k);
    return typeof v === "string" ? v.trim() : "";
  };
  const name = field("name").slice(0, 200);
  const email = field("email").slice(0, 320);
  const phone = field("phone").slice(0, 80);
  const subject = field("subject").slice(0, 200);
  const message = field("message");
  const upload = body.get("attachment");
  const file = upload instanceof File && upload.size > 0 ? upload : null;

  if (!name || !email || !message) {
    return NextResponse.json(
      { error: "Name, E-Mail und Nachricht sind erforderlich." },
      { status: 400 }
    );
  }
  if (!isValidEmail(email)) {
    return NextResponse.json(
      { error: "Ungültige E-Mail-Adresse." },
      { status: 400 }
    );
  }
  if (message.length > MAX_MESSAGE) {
    return NextResponse.json({ error: "Nachricht ist zu lang." }, { status: 400 });
  }
  if (file && file.size > MAX_ATTACHMENT_BYTES) {
    return NextResponse.json({ error: "Die Datei ist zu groß (max. 4 MB)." }, { status: 413 });
  }
  if (file && !isAllowedAttachment(file.name)) {
    return NextResponse.json({ error: "Dieser Dateityp wird nicht unterstützt." }, { status: 400 });
  }

  const textLines = [
    `Name: ${name}`,
    `E-Mail: ${email}`,
    phone ? `Telefon: ${phone}` : null,
    subject ? `Betreff: ${subject}` : null,
    "",
    "Nachricht:",
    message,
    file ? `\n\nAnhang: ${file.name}` : null,
  ].filter(Boolean) as string[];

  const transporter = nodemailer.createTransport({
    host: "securesmtp.t-online.de",
    port: 465,
    secure: true,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });

  try {
    await transporter.sendMail({
      from: `"Website Kontakt" <${smtpUser}>`,
      to: "sel.yil@t-online.de",
      replyTo: email,
      subject: subject ? `Kontakt: ${subject}` : `Kontakt: ${name}`,
      text: textLines.join("\n"),
      attachments: file
        ? [
            {
              filename: file.name.slice(0, 200),
              content: Buffer.from(await file.arrayBuffer()),
              contentType: file.type || undefined,
            },
          ]
        : undefined,
    });
  } catch (err) {
    console.error("SMTP error:", err);
    return NextResponse.json(
      { error: "E-Mail konnte nicht gesendet werden. Bitte später erneut versuchen." },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true });
}
