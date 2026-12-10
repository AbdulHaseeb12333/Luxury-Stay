const nodemailer = require('nodemailer');

const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
};

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

exports.sendOtpEmail = async ({ to, firstName, otp, purpose = 'verify' }) => {
  const transporter = createTransporter();

  const isReset = purpose === 'reset';
  const heading = isReset ? 'Password Reset Code' : 'Security Verification Code';
  const badgeText = isReset ? 'ACCOUNT RECOVERY' : 'IDENTITY VERIFICATION';
  const introText = isReset
    ? 'We received a request to reset your LuxuryStay account password. Enter the one-time verification code below to continue:'
    : 'Use the one-time verification code below to verify your email address and activate your LuxuryStay account:';
  const subjectLine = isReset
    ? `${otp} is your LuxuryStay Password Reset Code (Expires in 2 Mins)`
    : `${otp} is your LuxuryStay Verification Code (Expires in 2 Mins)`;

  const html = `
    <div style="margin:0;padding:0;background-color:#F8FAFC;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0B161E;">
      <table width="100%" cellpadding="0" cellspacing="0" style="padding:36px 16px;background-color:#F8FAFC;">
        <tr>
          <td align="center">
            <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;box-shadow:0 4px 20px rgba(11,22,30,0.05);">
              
              <!-- Top Gold & Teal Accent Bar -->
              <tr>
                <td style="height:4px;background:linear-gradient(90deg,#DCA442 0%,#0C907E 100%);font-size:0;line-height:0;">&nbsp;</td>
              </tr>

              <!-- Clean Editorial Header -->
              <tr>
                <td style="padding:28px 32px 22px;text-align:center;border-bottom:1px solid #F1F5F9;background-color:#FFFFFF;">
                  <div style="font-size:11px;letter-spacing:2.4px;color:#B48228;font-weight:800;text-transform:uppercase;margin-bottom:8px;">
                    &mdash; LUXURYSTAY HOSPITALITY &mdash;
                  </div>
                  <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:700;color:#0B161E;letter-spacing:0.4px;">
                    ${heading}
                  </h1>
                  <div style="display:inline-block;margin-top:10px;padding:4px 12px;border-radius:999px;background-color:#F0FDFA;border:1px solid #CCFBF1;color:#0C907E;font-size:10px;font-weight:800;letter-spacing:1.2px;">
                    ${badgeText}
                  </div>
                </td>
              </tr>

              <!-- Body Content -->
              <tr>
                <td style="padding:28px 32px;color:#334155;font-size:14.5px;line-height:1.65;">
                  <p style="margin:0 0 12px;color:#0B161E;font-size:15px;">
                    Assalam-o-Alaikum <strong>${firstName}</strong>,
                  </p>
                  <p style="margin:0 0 22px;color:#475569;">
                    ${introText}
                  </p>
                  
                  <!-- Clean Ivory & Gold OTP Box -->
                  <div style="background-color:#FDFBF6;border:1.5px dashed #DCA442;border-radius:14px;padding:20px 16px;text-align:center;margin:22px 0;">
                    <div style="font-size:10px;font-weight:800;letter-spacing:1.8px;text-transform:uppercase;color:#B48228;margin-bottom:8px;">
                      ONE-TIME PASSCODE
                    </div>
                    <span style="font-size:34px;font-weight:800;letter-spacing:10px;color:#0B161E;font-family:'Courier New',Consolas,monospace;display:inline-block;padding-left:10px;">
                      ${otp}
                    </span>
                  </div>

                  <!-- Expiry Pill Notice -->
                  <div style="background-color:#F0FDFA;border:1px solid #CCFBF1;border-radius:10px;padding:11px 14px;margin:18px 0 14px;font-size:13px;color:#0F766E;text-align:center;">
                    ⏳ This code is strictly valid for <strong>2 minutes</strong>.
                  </div>

                  <p style="margin:0;font-size:12.5px;color:#64748B;line-height:1.55;">
                    If you did not request this code, you can safely ignore this email. For your security, never share this passcode with anyone.
                  </p>
                </td>
              </tr>

              <!-- Clean Light Footer -->
              <tr>
                <td style="background-color:#F8FAFC;padding:16px 24px;text-align:center;font-size:11.5px;color:#64748B;border-top:1px solid #E2E8F0;">
                  <div style="font-weight:700;color:#0B161E;margin-bottom:3px;">LuxuryStay Hospitality</div>
                  © ${new Date().getFullYear()} LuxuryStay Hotel Management System • Automated Security Dispatch
                </td>
              </tr>

            </table>
          </td>
        </tr>
      </table>
    </div>
  `;

  await transporter.sendMail({
    from: `"LuxuryStay Security" <${process.env.SMTP_USER}>`,
    to,
    subject: subjectLine,
    html,
  });
};

// 1. Auto-confirmation email sent to guest when they submit an inquiry
exports.sendInquiryConfirmationEmail = async ({ to, fullName, suite, inquiry }) => {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) return;
  const transporter = createTransporter();

  const safeName = escapeHtml(fullName);
  const safeSuite = escapeHtml(suite);
  const safeInquiry = escapeHtml(inquiry).replace(/\n/g, '<br/>');

  const html = `
    <div style="margin:0;padding:0;background-color:#F8FAFC;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0B161E;">
      <table width="100%" cellpadding="0" cellspacing="0" style="padding:36px 16px;background-color:#F8FAFC;">
        <tr>
          <td align="center">
            <table width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;">
              <tr>
                <td style="height:4px;background:linear-gradient(90deg,#DCA442 0%,#0C907E 100%);font-size:0;line-height:0;">&nbsp;</td>
              </tr>
              <tr>
                <td style="padding:28px 32px 20px;text-align:center;border-bottom:1px solid #F1F5F9;">
                  <div style="font-size:11px;letter-spacing:2.4px;color:#B48228;font-weight:800;text-transform:uppercase;margin-bottom:8px;">
                    &mdash; LUXURYSTAY CONCIERGE DESK &mdash;
                  </div>
                  <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:23px;color:#0B161E;">
                    We Have Received Your Inquiry
                  </h1>
                  <div style="display:inline-block;margin-top:10px;padding:4px 12px;border-radius:999px;background-color:#F0FDFA;border:1px solid #CCFBF1;color:#0C907E;font-size:10px;font-weight:800;letter-spacing:1.2px;">
                    SUITE: ${safeSuite.toUpperCase()}
                  </div>
                </td>
              </tr>
              <tr>
                <td style="padding:26px 32px;font-size:14.5px;line-height:1.65;color:#334155;">
                  <p style="margin:0 0 12px;color:#0B161E;">Assalam-o-Alaikum <strong>${safeName}</strong>,</p>
                  <p style="margin:0 0 18px;color:#475569;">
                    Thank you for contacting <strong>LuxuryStay Hospitality</strong>. Our reservations &amp; concierge desk has logged your inquiry and will respond to you shortly.
                  </p>
                  <div style="background-color:#FDFBF6;border:1px solid #E5DFD2;border-left:4px solid #DCA442;border-radius:10px;padding:14px 16px;margin:18px 0;">
                    <div style="font-size:10px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:#B48228;margin-bottom:6px;">
                      YOUR MESSAGE (${safeSuite})
                    </div>
                    <div style="font-size:13.5px;color:#1E293B;line-height:1.55;">${safeInquiry}</div>
                  </div>
                  <p style="margin:0;font-size:12.5px;color:#64748B;">
                    For urgent assistance, call our 24/7 Front Desk at <strong>+92 (21) 111-LUXURY-STAY</strong>.
                  </p>
                </td>
              </tr>
              <tr>
                <td style="background-color:#F8FAFC;padding:16px 24px;text-align:center;font-size:11.5px;color:#64748B;border-top:1px solid #E2E8F0;">
                  <div style="font-weight:700;color:#0B161E;margin-bottom:3px;">LuxuryStay Hospitality • Clifton Marina, Karachi</div>
                  © ${new Date().getFullYear()} LuxuryStay Hotel Management System
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </div>
  `;

  await transporter.sendMail({
    from: `"LuxuryStay Concierge" <${process.env.SMTP_USER}>`,
    to,
    subject: `Inquiry Received — ${suite} | LuxuryStay Hospitality`,
    html,
  });
};

// 2. Alert email sent to hotel inbox when a new inquiry arrives
exports.sendInquiryAdminAlertEmail = async ({ fullName, phone, email, suite, inquiry }) => {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) return;
  const transporter = createTransporter();

  const safeName = escapeHtml(fullName);
  const safePhone = escapeHtml(phone);
  const safeEmail = escapeHtml(email);
  const safeSuite = escapeHtml(suite);
  const safeInquiry = escapeHtml(inquiry).replace(/\n/g, '<br/>');

  const html = `
    <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #E2E8F0;border-radius:14px;overflow:hidden;">
      <div style="height:4px;background:linear-gradient(90deg,#0C907E 0%,#DCA442 100%);"></div>
      <div style="padding:22px 26px;background:#FFFFFF;">
        <div style="font-size:11px;font-weight:800;letter-spacing:1.6px;color:#0C907E;text-transform:uppercase;">New Website Inquiry</div>
        <h2 style="margin:6px 0 16px;color:#0B161E;font-size:20px;">Suite Inquiry: ${safeSuite}</h2>
        <p style="margin:4px 0;font-size:14px;"><strong>Guest Name:</strong> ${safeName}</p>
        <p style="margin:4px 0;font-size:14px;"><strong>Phone:</strong> ${safePhone}</p>
        <p style="margin:4px 0;font-size:14px;"><strong>Email:</strong> ${safeEmail}</p>
        <div style="margin-top:14px;padding:12px 14px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;font-size:14px;color:#1E293B;">
          ${safeInquiry}
        </div>
        <p style="margin:16px 0 0;font-size:12.5px;color:#64748B;">
          Reply directly from your <strong>Admin Dashboard → Guest Inquiries</strong> panel.
        </p>
      </div>
    </div>
  `;

  await transporter.sendMail({
    from: `"LuxuryStay Website" <${process.env.SMTP_USER}>`,
    to: process.env.SMTP_USER,
    replyTo: email,
    subject: `New Guest Inquiry (${suite}) from ${fullName}`,
    html,
  });
};

// 3. Official concierge reply sent from Admin Dashboard to Guest
exports.sendInquiryReplyEmail = async ({
  to,
  fullName,
  suite,
  originalInquiry,
  replyMessage,
  staffName = 'LuxuryStay Concierge Team',
}) => {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    throw new Error('SMTP email credentials are not configured on the server.');
  }

  const transporter = createTransporter();

  const safeName = escapeHtml(fullName);
  const safeSuite = escapeHtml(suite);
  const safeOriginal = escapeHtml(originalInquiry).replace(/\n/g, '<br/>');
  const safeReply = escapeHtml(replyMessage).replace(/\n/g, '<br/>');
  const safeStaff = escapeHtml(staffName);

  const html = `
    <div style="margin:0;padding:0;background-color:#F8FAFC;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0B161E;">
      <table width="100%" cellpadding="0" cellspacing="0" style="padding:36px 16px;background-color:#F8FAFC;">
        <tr>
          <td align="center">
            <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;">
              <tr>
                <td style="height:4px;background:linear-gradient(90deg,#0C907E 0%,#DCA442 100%);font-size:0;line-height:0;">&nbsp;</td>
              </tr>
              <tr>
                <td style="padding:26px 32px 18px;text-align:center;border-bottom:1px solid #F1F5F9;">
                  <div style="font-size:11px;letter-spacing:2.4px;color:#B48228;font-weight:800;text-transform:uppercase;margin-bottom:6px;">
                    &mdash; LUXURYSTAY HOSPITALITY &mdash;
                  </div>
                  <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:22px;color:#0B161E;">
                    Response to Your ${safeSuite} Inquiry
                  </h1>
                </td>
              </tr>
              <tr>
                <td style="padding:26px 32px;font-size:14.5px;line-height:1.65;color:#334155;">
                  <p style="margin:0 0 14px;color:#0B161E;">Dear <strong>${safeName}</strong>,</p>
                  <div style="background-color:#F0FDFA;border:1px solid #CCFBF1;border-left:4px solid #0C907E;border-radius:10px;padding:16px 18px;margin:0 0 20px;color:#0F172A;font-size:14.5px;line-height:1.65;">
                    ${safeReply}
                  </div>
                  <div style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px 14px;margin-bottom:18px;">
                    <div style="font-size:10px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#64748B;margin-bottom:5px;">
                      YOUR ORIGINAL INQUIRY
                    </div>
                    <div style="font-size:12.5px;color:#64748B;line-height:1.5;">${safeOriginal}</div>
                  </div>
                  <p style="margin:0;font-size:13.5px;color:#475569;">
                    Warm regards,<br/>
                    <strong style="color:#0B161E;">${safeStaff}</strong><br/>
                    <span style="font-size:12px;color:#64748B;">LuxuryStay Flagship Hotel • Block 2 Clifton, Karachi</span>
                  </p>
                </td>
              </tr>
              <tr>
                <td style="background-color:#F8FAFC;padding:14px 24px;text-align:center;font-size:11.5px;color:#64748B;border-top:1px solid #E2E8F0;">
                  © ${new Date().getFullYear()} LuxuryStay Hotel Management System • +92 (21) 111-LUXURY-STAY
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </div>
  `;

  await transporter.sendMail({
    from: `"LuxuryStay Concierge" <${process.env.SMTP_USER}>`,
    to,
    subject: `Re: Your ${suite} Inquiry — LuxuryStay Hospitality`,
    html,
  });
};