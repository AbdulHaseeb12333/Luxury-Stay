const crypto = require('crypto');
const nodemailer = require('nodemailer');

const generateFeedbackToken = (bookingId) => {
  const secret = process.env.JWT_SECRET || 'luxurystay-feedback-secret';
  return crypto
    .createHmac('sha256', secret)
    .update(String(bookingId))
    .digest('hex')
    .slice(0, 24);
};

const sendWalkInFeedbackEmail = async ({
  toEmail,
  guestName,
  booking,
  hotelName = 'LuxuryStay Hospitality',
}) => {
  const smtpUser = process.env.SMTP_USER || process.env.EMAIL_USER;
  const smtpPass = process.env.SMTP_PASS || process.env.EMAIL_PASS;

  if (!smtpUser || !smtpPass) {
    throw new Error('SMTP_USER or SMTP_PASS is missing in server .env file');
  }

  const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
  const token = generateFeedbackToken(booking._id);
  const reviewUrl = `${frontendUrl}/rate-stay/${booking._id}?token=${token}`;

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });

  const suiteLabel = booking.room
    ? `${booking.room.type} — Suite #${booking.room.roomNumber}`
    : 'Luxury Suite';

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
      <div style="background: #0b1920; padding: 26px 28px; border-bottom: 3px solid #dca442; text-align: center;">
        <div style="font-size: 11px; letter-spacing: 2.5px; color: #dca442; text-transform: uppercase; font-weight: 700;">
          ${hotelName} • Guest Experience
        </div>
        <h1 style="margin: 8px 0 0; font-size: 22px; color: #ffffff; font-weight: 700;">
          How Was Your Stay With Us?
        </h1>
      </div>

      <div style="padding: 28px; color: #334155; line-height: 1.6; font-size: 14px;">
        <p style="margin-top: 0;">Dear <strong>${guestName}</strong>,</p>
        <p>
          Thank you for choosing <strong>${hotelName}</strong> for your recent stay in
          <strong>${suiteLabel}</strong> (Ref: <strong>${booking.bookingCode}</strong>).
        </p>
        <p>
          We would love to hear about your suite comfort, cleanliness, and hospitality. It takes less than 30 seconds:
        </p>

        <div style="text-align: center; margin: 28px 0;">
          <a href="${reviewUrl}"
             style="display: inline-block; background: #0f766e; color: #ffffff; text-decoration: none; padding: 13px 28px; border-radius: 999px; font-weight: 700; font-size: 14px; letter-spacing: 0.4px;">
            ★ Rate Your Stay Now
          </a>
        </div>

        <p style="font-size: 12px; color: #64748b; margin-bottom: 0;">
          This personal feedback link is valid for a one-time submission for your stay.
        </p>
      </div>
    </div>
  `;

  await transporter.sendMail({
    from: `"${hotelName}" <${smtpUser}>`,
    to: toEmail,
    subject: `Rate Your Recent Stay at ${hotelName} (${booking.bookingCode})`,
    html,
  });

  return { sentTo: toEmail, reviewUrl };
};

module.exports = { generateFeedbackToken, sendWalkInFeedbackEmail };