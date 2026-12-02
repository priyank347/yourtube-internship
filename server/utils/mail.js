import nodemailer from "nodemailer";

export const sendMail = async ({ to, subject, text }) => {
  if (process.env.BREVO_API_KEY) {
    const r = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": process.env.BREVO_API_KEY,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        sender: { name: "YourTube", email: process.env.MAIL_USER },
        to: [{ email: to }],
        subject,
        textContent: text,
      }),
    });
    if (!r.ok) throw new Error("Brevo error " + r.status + " " + (await r.text()));
    return;
  }
  const mailer = nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASS },
  });
  await mailer.sendMail({
    from: `"YourTube" <${process.env.MAIL_USER}>`,
    to,
    subject,
    text,
  });
};