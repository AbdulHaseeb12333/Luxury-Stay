const nodemailer = require('nodemailer');
const { buildInvoicePdfBuffer } = require('./invoicePdfGenerator');

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const formatDate = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—';

const formatMoney = (currency, val) =>
  `${currency} ${Number(val || 0).toLocaleString('en-US')}`;

const createTransporter = () => {
  const user = (process.env.SMTP_USER || process.env.EMAIL_USER || '').trim();
  const pass = (process.env.SMTP_PASS || process.env.EMAIL_PASS || '').replace(/\s+/g, '');

  if (!user || !pass) {
    throw new Error(
      'SMTP_USER ya SMTP_PASS server/.env mein missing hai (16-letter Gmail App Password lagayein).'
    );
  }

  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT) || 587;

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    tls: {
      rejectUnauthorized: false,
    },
  });
};

const getPaymentBadgeStyle = (paymentStatus = 'Pending', bookingStatus = '') => {
  if (bookingStatus === 'Cancelled') {
    return {
      label: 'Cancelled',
      bg: '#FEF2F2',
      color: '#B91C1C',
      border: '#FECACA',
      dot: '#DC2626',
    };
  }
  if (paymentStatus === 'Paid') {
    return {
      label: 'Paid in Full',
      bg: '#ECFDF5',
      color: '#047857',
      border: '#A7F3D0',
      dot: '#10B981',
    };
  }
  if (paymentStatus === 'Partial') {
    return {
      label: 'Partial Advance',
      bg: '#FFFBEB',
      color: '#B45309',
      border: '#FDE68A',
      dot: '#D97706',
    };
  }
  return {
    label: 'Payment Pending',
    bg: '#FEF2F2',
    color: '#B91C1C',
    border: '#FECACA',
    dot: '#EF4444',
  };
};

const buildSimpleTableEmailHtml = ({
  hotelInfo,
  invoiceNumber,
  issueDate,
  booking,
  guest,
  financials,
}) => {
  const currency = hotelInfo.currency || 'PKR';
  const hotelName = hotelInfo.hotelName || 'LuxuryStay Hospitality';
  const guestName = escapeHtml(
    `${guest.firstName || 'Valued'} ${guest.lastName || 'Guest'}`.trim()
  );

  const {
    roomCharges,
    keyFine,
    servicesList,
    appliedTaxPercent,
    subtotal,
    taxAmount,
    discountAmount,
    grandTotal,
    alreadyPaid,
    remainingBalance,
  } = financials;

  const cleanServices = (Array.isArray(servicesList) ? servicesList : []).filter(
    (s) => String(s.category || '').toLowerCase() !== 'airport transfer'
  );
  const servicesTotal = cleanServices.reduce((sum, s) => sum + (Number(s.total) || 0), 0);
  const computedSubtotal =
    subtotal !== undefined ? Number(subtotal) : roomCharges + servicesTotal + keyFine;

  const payBadge = getPaymentBadgeStyle(booking.paymentStatus, booking.status);

  const paymentBadgeHtml = `
    <span style="display:inline-block;padding:3px 10px;border-radius:999px;background:${payBadge.bg};color:${payBadge.color};border:1px solid ${payBadge.border};font-size:11.5px;font-weight:700;letter-spacing:0.3px;">
      <span style="color:${payBadge.dot};font-size:10px;">&#9679;</span>&nbsp;${payBadge.label}
    </span>
  `;

  let idx = 1;
  const rows = [
    {
      no: String(idx++).padStart(2, '0'),
      title: `Room Accommodation — ${booking.room?.type || 'Luxury Suite'} (Suite #${
        booking.room?.roomNumber || '—'
      })`,
      sub: `Stay: ${formatDate(booking.checkInDate)} to ${formatDate(booking.checkOutDate)}`,
      qty: `${booking.nights || 1} ${booking.nights === 1 ? 'Night' : 'Nights'}`,
      rate: formatMoney(currency, booking.pricePerNight || 0),
      amount: formatMoney(currency, roomCharges),
      isPenalty: false,
    },
  ];

  cleanServices.forEach((srv) => {
    rows.push({
      no: String(idx++).padStart(2, '0'),
      title: srv.category || 'Additional Service',
      sub: srv.description || '',
      qty: `${srv.quantity || 1} ×`,
      rate: formatMoney(currency, srv.unitPrice || 0),
      amount: formatMoney(currency, srv.total || 0),
      isPenalty: false,
    });
  });

  if (keyFine > 0) {
    rows.push({
      no: String(idx++).padStart(2, '0'),
      title: 'Lost Room Key Replacement Fine',
      sub: `Key reissued ${booking.roomKey?.reissueCount || 4} times (beyond complimentary limit)`,
      qty: '1 Fine',
      rate: formatMoney(currency, keyFine),
      amount: formatMoney(currency, keyFine),
      isPenalty: true,
    });
  }

  const itemRowsHtml = rows
    .map((r, i) => {
      const rowBg = r.isPenalty ? '#FFF5F5' : i % 2 === 1 ? '#FAFBFD' : '#FFFFFF';
      const titleColor = r.isPenalty ? '#B91C1C' : '#0B1920';
      return `
        <tr style="background:${rowBg};">
          <td style="padding:10px 8px;border:1px solid #E2E8F0;text-align:center;color:#64748B;font-weight:700;font-size:12px;">${r.no}</td>
          <td style="padding:10px 12px;border:1px solid #E2E8F0;">
            <div style="font-size:13px;font-weight:700;color:${titleColor};">${escapeHtml(r.title)}</div>
            ${
              r.sub
                ? `<div style="font-size:11.5px;color:#64748B;margin-top:2px;">${escapeHtml(r.sub)}</div>`
                : ''
            }
          </td>
          <td style="padding:10px 8px;border:1px solid #E2E8F0;text-align:center;color:#334155;font-size:12.5px;white-space:nowrap;">${escapeHtml(r.qty)}</td>
          <td style="padding:10px 12px;border:1px solid #E2E8F0;text-align:right;color:#334155;font-size:12.5px;white-space:nowrap;">${escapeHtml(r.rate)}</td>
          <td style="padding:10px 12px;border:1px solid #E2E8F0;text-align:right;font-weight:700;color:${titleColor};font-size:13px;white-space:nowrap;">${escapeHtml(r.amount)}</td>
        </tr>
      `;
    })
    .join('');

  const balanceSettled = Number(remainingBalance || 0) === 0;

  return `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Tax Invoice ${escapeHtml(invoiceNumber)} — ${escapeHtml(hotelName)}</title>
  </head>
  <body style="margin:0;padding:22px 16px;background-color:#FFFFFF;font-family:'Segoe UI',Arial,Helvetica,sans-serif;font-size:13.5px;color:#0F172A;line-height:1.55;">
    <div style="max-width:760px;margin:0 auto;">

      <!-- TOP GOLD ACCENT LINE -->
      <div style="height:3px;background-color:#DCA442;margin-bottom:14px;"></div>

      <!-- CLEAN EXECUTIVE LETTERHEAD -->
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;border-bottom:1.5px solid #0B1920;margin-bottom:18px;">
        <tr>
          <td width="64%" style="padding-bottom:14px;vertical-align:top;">
            <div style="font-family:Georgia,'Times New Roman',serif;font-size:21px;font-weight:700;letter-spacing:0.8px;color:#0B1920;">
              ${escapeHtml(hotelName).toUpperCase()}
            </div>
            <div style="font-size:10.5px;font-weight:700;letter-spacing:1.8px;text-transform:uppercase;color:#B48228;margin-top:3px;">
              ${escapeHtml(hotelInfo.tagline || 'Five-Star Urban Sanctuary')}
            </div>
            <div style="font-size:12px;color:#475569;margin-top:6px;">
              ${escapeHtml(hotelInfo.address || '')} &nbsp;|&nbsp; ${escapeHtml(hotelInfo.contactPhone || '')} &nbsp;|&nbsp; NTN: <strong>${escapeHtml(hotelInfo.ntnNumber || 'NTN-4829104-7')}</strong>
            </div>
          </td>
          <td width="36%" style="padding-bottom:14px;vertical-align:top;text-align:right;">
            <div style="font-size:11px;font-weight:800;letter-spacing:1.6px;text-transform:uppercase;color:#64748B;">
              Official Tax Invoice
            </div>
            <div style="font-size:16px;font-weight:800;color:#0B1920;margin-top:3px;">
              ${escapeHtml(invoiceNumber)}
            </div>
            <div style="margin-top:7px;">
              ${paymentBadgeHtml}
            </div>
          </td>
        </tr>
      </table>

      <!-- GREETING -->
      <p style="margin:0 0 8px;font-size:14px;color:#0B1920;">
        Dear <strong>${guestName}</strong>,
      </p>
      <p style="margin:0 0 18px;font-size:13.5px;color:#334155;">
        Thank you for staying with <strong style="color:#0B1920;">${escapeHtml(hotelName)}</strong>.
        Below is your complete check-out invoice summary, and your official printable PDF invoice
        (<strong style="color:#0F766E;">${escapeHtml(invoiceNumber)}_LuxuryStay.pdf</strong>) is attached to this email for your records.
      </p>

      <!-- TABLE 1: GUEST & RESERVATION SUMMARY -->
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin-bottom:20px;font-size:13px;">
        <tr>
          <td width="20%" style="padding:9px 12px;border:1px solid #CBD5E1;background-color:#F8FAFC;font-weight:700;color:#334155;">Invoice No</td>
          <td width="30%" style="padding:9px 12px;border:1px solid #CBD5E1;color:#0B1920;font-weight:700;">${escapeHtml(invoiceNumber)}</td>
          <td width="20%" style="padding:9px 12px;border:1px solid #CBD5E1;background-color:#F8FAFC;font-weight:700;color:#334155;">Date Issued</td>
          <td width="30%" style="padding:9px 12px;border:1px solid #CBD5E1;color:#0F172A;">${escapeHtml(issueDate)}</td>
        </tr>
        <tr>
          <td style="padding:9px 12px;border:1px solid #CBD5E1;background-color:#F8FAFC;font-weight:700;color:#334155;">Guest Name</td>
          <td style="padding:9px 12px;border:1px solid #CBD5E1;color:#0B1920;font-weight:600;">${guestName}</td>
          <td style="padding:9px 12px;border:1px solid #CBD5E1;background-color:#F8FAFC;font-weight:700;color:#334155;">Booking Ref</td>
          <td style="padding:9px 12px;border:1px solid #CBD5E1;color:#0F172A;font-weight:600;">${escapeHtml(booking.bookingCode || '—')}</td>
        </tr>
        <tr>
          <td style="padding:9px 12px;border:1px solid #CBD5E1;background-color:#F8FAFC;font-weight:700;color:#334155;">Suite</td>
          <td style="padding:9px 12px;border:1px solid #CBD5E1;color:#0F172A;">${escapeHtml(booking.room?.type || 'Suite')} — <strong>#${escapeHtml(booking.room?.roomNumber || '—')}</strong> (Floor ${escapeHtml(booking.room?.floor || 1)})</td>
          <td style="padding:9px 12px;border:1px solid #CBD5E1;background-color:#F8FAFC;font-weight:700;color:#334155;">Stay Dates</td>
          <td style="padding:9px 12px;border:1px solid #CBD5E1;color:#0F172A;">${formatDate(booking.checkInDate)} to ${formatDate(booking.checkOutDate)}</td>
        </tr>
        <tr>
          <td style="padding:9px 12px;border:1px solid #CBD5E1;background-color:#F8FAFC;font-weight:700;color:#334155;">Contact</td>
          <td style="padding:9px 12px;border:1px solid #CBD5E1;color:#0F172A;">${escapeHtml(guest.contact || '—')}</td>
          <td style="padding:9px 12px;border:1px solid #CBD5E1;background-color:#F8FAFC;font-weight:700;color:#334155;">Payment Status</td>
          <td style="padding:7px 12px;border:1px solid #CBD5E1;">${paymentBadgeHtml}</td>
        </tr>
      </table>

      <!-- TABLE 2: ITEMIZED BILLING & FINANCIAL TOTALS -->
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin-bottom:20px;font-size:13px;">
        <thead>
          <tr style="background-color:#0B1920;">
            <th width="7%" style="padding:11px 8px;border:1px solid #0B1920;border-bottom:2px solid #DCA442;text-align:center;font-size:11px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:#F3D48C;">#</th>
            <th width="49%" style="padding:11px 12px;border:1px solid #0B1920;border-bottom:2px solid #DCA442;text-align:left;font-size:11px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:#F3D48C;">Description</th>
            <th width="12%" style="padding:11px 8px;border:1px solid #0B1920;border-bottom:2px solid #DCA442;text-align:center;font-size:11px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:#F3D48C;">Qty</th>
            <th width="16%" style="padding:11px 12px;border:1px solid #0B1920;border-bottom:2px solid #DCA442;text-align:right;font-size:11px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:#F3D48C;">Unit Rate</th>
            <th width="16%" style="padding:11px 12px;border:1px solid #0B1920;border-bottom:2px solid #DCA442;text-align:right;font-size:11px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:#F3D48C;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${itemRowsHtml}

          <!-- Subtotal -->
          <tr style="background-color:#F8FAFC;">
            <td colspan="4" style="padding:9px 12px;border:1px solid #CBD5E1;text-align:right;font-weight:600;color:#334155;">Subtotal</td>
            <td style="padding:9px 12px;border:1px solid #CBD5E1;text-align:right;font-weight:700;color:#0B1920;white-space:nowrap;">${formatMoney(currency, computedSubtotal)}</td>
          </tr>

          <!-- Hotel GST -->
          <tr>
            <td colspan="4" style="padding:9px 12px;border:1px solid #CBD5E1;text-align:right;color:#475569;">Hotel GST (${appliedTaxPercent}%)</td>
            <td style="padding:9px 12px;border:1px solid #CBD5E1;text-align:right;font-weight:600;color:#0F172A;white-space:nowrap;">+ ${formatMoney(currency, taxAmount)}</td>
          </tr>

          ${
            discountAmount > 0
              ? `<tr>
                  <td colspan="4" style="padding:9px 12px;border:1px solid #CBD5E1;text-align:right;color:#047857;font-weight:600;">Courtesy Discount</td>
                  <td style="padding:9px 12px;border:1px solid #CBD5E1;text-align:right;color:#047857;font-weight:700;white-space:nowrap;">- ${formatMoney(currency, discountAmount)}</td>
                </tr>`
              : ''
          }

          <!-- Grand Total -->
          <tr style="background-color:#0B1920;">
            <td colspan="4" style="padding:12px;border:1px solid #0B1920;text-align:right;font-weight:700;font-size:14px;letter-spacing:0.5px;color:#FFFFFF;">GRAND TOTAL</td>
            <td style="padding:12px;border:1px solid #0B1920;text-align:right;font-weight:800;font-size:15.5px;color:#F3D48C;white-space:nowrap;">${formatMoney(currency, grandTotal)}</td>
          </tr>

          <!-- Amount Paid -->
          <tr>
            <td colspan="4" style="padding:9px 12px;border:1px solid #CBD5E1;text-align:right;color:#334155;font-weight:600;">Amount Paid (${escapeHtml(booking.paymentStatus)})</td>
            <td style="padding:9px 12px;border:1px solid #CBD5E1;text-align:right;color:#0F766E;font-weight:700;white-space:nowrap;">${formatMoney(currency, alreadyPaid)}</td>
          </tr>

          <!-- Balance Due -->
          <tr style="background-color:${balanceSettled ? '#ECFDF5' : '#FEF2F2'};">
            <td colspan="4" style="padding:10px 12px;border:1px solid #CBD5E1;text-align:right;font-weight:800;color:${balanceSettled ? '#047857' : '#B91C1C'};">
              ${balanceSettled ? 'Balance Due (Settled)' : 'Remaining Balance Due'}
            </td>
            <td style="padding:10px 12px;border:1px solid #CBD5E1;text-align:right;font-weight:800;font-size:14px;color:${balanceSettled ? '#047857' : '#B91C1C'};white-space:nowrap;">
              ${formatMoney(currency, remainingBalance)}
            </td>
          </tr>
        </tbody>
      </table>

      <!-- CLEAN FOOTER -->
      <div style="border-top:1px solid #E2E8F0;padding-top:14px;font-size:12px;color:#64748B;line-height:1.6;">
        We look forward to welcoming you again at <strong style="color:#0B1920;">${escapeHtml(hotelName)}</strong>.<br/>
        Front Desk &amp; 24/7 Concierge: <strong style="color:#0F766E;">${escapeHtml(hotelInfo.contactPhone || '')}</strong> &nbsp;|&nbsp; <strong style="color:#0F766E;">${escapeHtml(hotelInfo.contactEmail || '')}</strong><br/>
        <span style="font-size:11px;color:#94A3B8;">This is an official computer-generated tax invoice and requires no physical signature.</span>
      </div>

    </div>
  </body>
  </html>
  `;
};

const sendInvoiceEmail = async ({
  toEmail,
  hotelInfo,
  invoiceNumber,
  issueDate,
  booking,
  guest,
  financials,
}) => {
  const transporter = createTransporter();
  const fromAddress = (process.env.SMTP_USER || process.env.EMAIL_USER || '').trim();
  const currency = hotelInfo.currency || 'PKR';
  const hotelName = hotelInfo.hotelName || 'LuxuryStay Hospitality';
  const guestName = `${guest.firstName || 'Valued'} ${guest.lastName || 'Guest'}`.trim();

  // 1. Clean Executive Table HTML Email Body
  const html = buildSimpleTableEmailHtml({
    hotelInfo,
    invoiceNumber,
    issueDate,
    booking,
    guest,
    financials,
  });

  // 2. Plain-Text Fallback
  const text = [
    `${hotelName} — Official Tax Invoice ${invoiceNumber}`,
    `Dear ${guestName},`,
    '',
    `Thank you for staying with ${hotelName}. Your official PDF invoice (${invoiceNumber}_LuxuryStay.pdf) is attached.`,
    '',
    `Booking Ref: ${booking.bookingCode}`,
    `Suite: ${booking.room?.type || 'Suite'} — #${booking.room?.roomNumber || '-'}`,
    `Stay: ${formatDate(booking.checkInDate)} to ${formatDate(booking.checkOutDate)} (${booking.nights || 1} Night(s))`,
    `Payment Status: ${booking.paymentStatus}`,
    `Grand Total (Incl. ${financials.appliedTaxPercent}% GST): ${formatMoney(currency, financials.grandTotal)}`,
    `Amount Paid: ${formatMoney(currency, financials.alreadyPaid)}`,
    `Balance Due: ${formatMoney(currency, financials.remainingBalance)}`,
    '',
    `Regards,`,
    `${hotelName} — Front Desk & Concierge`,
  ].join('\n');

  // 3. Original Luxury A4 PDF Attachment (Untouched)
  const pdfBuffer = await buildInvoicePdfBuffer({
    hotelInfo,
    invoiceNumber,
    issueDate,
    booking,
    guest,
    financials,
  });

  const info = await transporter.sendMail({
    from: `"${hotelName}" <${fromAddress}>`,
    replyTo: fromAddress,
    to: String(toEmail).trim(),
    subject: `Tax Invoice ${invoiceNumber} — ${hotelName}`,
    text,
    html,
    attachments: [
      {
        filename: `${invoiceNumber}_LuxuryStay.pdf`,
        content: pdfBuffer,
        contentType: 'application/pdf',
        contentDisposition: 'attachment',
      },
    ],
  });

  console.log(
    `✅ [INVOICE EMAIL SENT] Invoice: ${invoiceNumber} | To: ${toEmail} | Response: ${info.response}`
  );

  return info;
};

module.exports = { sendInvoiceEmail };