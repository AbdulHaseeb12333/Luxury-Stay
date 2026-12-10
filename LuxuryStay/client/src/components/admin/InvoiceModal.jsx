import React, { useEffect, useState } from 'react';
import {
  X,
  Printer,
  Crown,
  Calendar,
  Building2,
  User,
  Phone,
  Mail,
  CreditCard,
  ShieldCheck,
  FileText,
  KeyRound,
} from 'lucide-react';
import api from '../../services/api';
import styles from './InvoiceModal.module.css';

const DEFAULT_HOTEL_IDENTITY = {
  hotelName: 'LuxuryStay Hospitality',
  tagline: 'Five-Star Urban Sanctuary',
  contactPhone: '+92 21 3568 9000',
  contactEmail: 'concierge@luxurystay.pk',
  address: 'Shahrah-e-Faisal, Karachi, Pakistan',
  currency: 'PKR',
  ntnNumber: 'NTN-4829104-7',
};

const DEFAULT_HOTEL_TAX_PERCENT = 15;
const DEFAULT_MIN_ADVANCE_PERCENT = 50;

const formatDate = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—';

const escapeHtml = (val = '') =>
  String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const InvoiceModal = ({ booking, guestOverride = null, onClose }) => {
  const [hotelInfo, setHotelInfo] = useState(DEFAULT_HOTEL_IDENTITY);
  const [settingsTaxPercent, setSettingsTaxPercent] = useState(DEFAULT_HOTEL_TAX_PERCENT);
  const [settingsMinAdvancePercent, setSettingsMinAdvancePercent] = useState(
    DEFAULT_MIN_ADVANCE_PERCENT
  );

  useEffect(() => {
    let active = true;
    api
      .get('/settings')
      .then((res) => {
        if (!active) return;
        const s = res.data?.settings;
        if (s?.hotelIdentity) {
          setHotelInfo({
            hotelName: s.hotelIdentity.hotelName || DEFAULT_HOTEL_IDENTITY.hotelName,
            tagline: s.hotelIdentity.tagline || DEFAULT_HOTEL_IDENTITY.tagline,
            contactPhone: s.hotelIdentity.contactPhone || DEFAULT_HOTEL_IDENTITY.contactPhone,
            contactEmail: s.hotelIdentity.contactEmail || DEFAULT_HOTEL_IDENTITY.contactEmail,
            address: s.hotelIdentity.address || DEFAULT_HOTEL_IDENTITY.address,
            currency: s.hotelIdentity.currency || DEFAULT_HOTEL_IDENTITY.currency,
            ntnNumber: s.hotelIdentity.ntnNumber || DEFAULT_HOTEL_IDENTITY.ntnNumber,
          });
        }
        if (s?.taxPercent !== undefined && s?.taxPercent !== null) {
          setSettingsTaxPercent(Number(s.taxPercent));
        }
        if (
          s?.policies?.minAdvancePercent !== undefined &&
          s?.policies?.minAdvancePercent !== null
        ) {
          setSettingsMinAdvancePercent(Number(s.policies.minAdvancePercent));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (!booking) return null;

  const currency = hotelInfo.currency || 'PKR';

  const guestObj =
    guestOverride ||
    (typeof booking.guest === 'object' && booking.guest !== null ? booking.guest : {});
  const guestName = `${guestObj.firstName || 'Valued'} ${guestObj.lastName || 'Guest'}`.trim();
  const guestContact = guestObj.contact || '—';
  const guestEmail = guestObj.email || '—';
  const guestCnic = guestObj.cnic || 'On File';

  const roomCharges = Number(booking.totalAmount || 0);
  const keyFine = Number(booking.roomKey?.replacementFee || 0);
  const servicesList = (Array.isArray(booking.serviceCharges) ? booking.serviceCharges : []).filter(
    (item) => String(item.category || '').toLowerCase() !== 'airport transfer'
  );
  const servicesTotal = servicesList.reduce((sum, item) => sum + (Number(item.total) || 0), 0);

  const appliedTaxPercent =
    booking.taxPercent !== undefined &&
    booking.taxPercent !== null &&
    Number(booking.taxPercent) > 0
      ? Number(booking.taxPercent)
      : settingsTaxPercent;

  const subtotal = roomCharges + keyFine + servicesTotal;
  const taxAmount = Math.round((subtotal * appliedTaxPercent) / 100);
  const discountAmount = Math.max(0, Number(booking.discountAmount || 0));
  const grandTotal = Math.max(0, subtotal + taxAmount - discountAmount);

  const initialRoomBillWithTax = roomCharges + Math.round((roomCharges * appliedTaxPercent) / 100);
  const verifiedPaid = Math.max(0, Number(booking.verifiedPaidAmount || 0));

  const alreadyPaid =
    booking.paymentStatus === 'Paid'
      ? grandTotal
      : verifiedPaid > 0
      ? Math.min(grandTotal, verifiedPaid)
      : booking.paymentStatus === 'Partial'
      ? Math.round((initialRoomBillWithTax * settingsMinAdvancePercent) / 100)
      : 0;

  const remainingBalance = Math.max(0, grandTotal - alreadyPaid);

  const approvedProofs = (Array.isArray(booking.paymentProofs) ? booking.paymentProofs : []).filter(
    (p) => p.status === 'Approved'
  );

  const invoiceNumber = `INV-${String(booking.bookingCode || '0000').replace(/^LS-?/i, '')}`;
  const issueDate = formatDate(booking.updatedAt || booking.createdAt || new Date());

  const paymentStamp =
    booking.status === 'Cancelled'
      ? { label: 'CANCELLED', cls: styles.stampDanger, bg: '#fef2f2', fg: '#b91c1c', bd: '#fca5a5' }
      : booking.paymentStatus === 'Paid'
      ? { label: 'PAID IN FULL', cls: styles.stampPaid, bg: '#ecfdf5', fg: '#047857', bd: '#34d399' }
      : booking.paymentStatus === 'Partial'
      ? { label: 'PARTIAL ADVANCE', cls: styles.stampPartial, bg: '#fdf8ee', fg: '#9a6919', bd: '#dca442' }
      : { label: 'PAYMENT PENDING', cls: styles.stampPending, bg: '#f1f5f9', fg: '#475569', bd: '#cbd5e1' };

  const handlePrintInvoice = () => {
    let idx = 1;
    const rowsHtml = [];

    rowsHtml.push(`
      <tr>
        <td class="idx">${String(idx++).padStart(2, '0')}</td>
        <td>
          <div class="item-title">
            Room Accommodation — ${escapeHtml(booking.room?.type || 'Luxury Suite')}
            <span class="pill pill-room">Suite #${escapeHtml(booking.room?.roomNumber || '—')}</span>
          </div>
          <div class="item-sub">Stay: ${formatDate(booking.checkInDate)} to ${formatDate(booking.checkOutDate)}</div>
        </td>
        <td class="qty">${booking.nights || 1} ${booking.nights === 1 ? 'Night' : 'Nights'}</td>
        <td class="right">${currency} ${Number(booking.pricePerNight || 0).toLocaleString()}</td>
        <td class="right bold">${currency} ${roomCharges.toLocaleString()}</td>
      </tr>
    `);

    servicesList.forEach((item) => {
      rowsHtml.push(`
        <tr>
          <td class="idx">${String(idx++).padStart(2, '0')}</td>
          <td>
            <div class="item-title">
              ${escapeHtml(item.category)}
              <span class="pill pill-service">Service</span>
            </div>
            <div class="item-sub">${escapeHtml(item.description)}</div>
          </td>
          <td class="qty">${item.quantity || 1} &times;</td>
          <td class="right">${currency} ${Number(item.unitPrice || 0).toLocaleString()}</td>
          <td class="right bold">${currency} ${Number(item.total || 0).toLocaleString()}</td>
        </tr>
      `);
    });

    if (keyFine > 0) {
      rowsHtml.push(`
        <tr class="penalty-row">
          <td class="idx">${String(idx++).padStart(2, '0')}</td>
          <td>
            <div class="item-title penalty-text">
              Lost Room Key Replacement Fine
              <span class="pill pill-penalty">Penalty</span>
            </div>
            <div class="item-sub">Key reissued ${booking.roomKey?.reissueCount || 4} times (after 3 complimentary reissues)</div>
          </td>
          <td class="qty penalty-text">Fine</td>
          <td class="right">${currency} ${keyFine.toLocaleString()}</td>
          <td class="right bold penalty-text">${currency} ${keyFine.toLocaleString()}</td>
        </tr>
      `);
    }

    const approvedProofsHtml =
      approvedProofs.length > 0
        ? `
          <div class="req-note">
            <strong>Verified Online Transfers:</strong>
            ${approvedProofs
              .map(
                (p) =>
                  `<div>&bull; ${escapeHtml(p.paymentMethod)}${
                    p.bankName ? ` (${escapeHtml(p.bankName)})` : ''
                  }: ${currency} ${Number(p.approvedAmount || p.claimedAmount || 0).toLocaleString()}${
                    p.transactionId ? ` &bull; TID: ${escapeHtml(p.transactionId)}` : ''
                  }</div>`
              )
              .join('')}
          </div>
        `
        : '';

    const printHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8" />
        <title>${escapeHtml(invoiceNumber)} — ${escapeHtml(hotelInfo.hotelName)}</title>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
        <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800&family=Outfit:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
        <style>
          @page { size: A4; margin: 10mm; }
          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body {
            margin: 0;
            padding: 0;
            font-family: 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            color: #0f172a;
            background: #ffffff;
          }
          .sheet {
            width: 100%;
            border: 1px solid #e2e8f0;
            border-radius: 12px;
            overflow: hidden;
            background: #ffffff;
          }
          .gold-bar {
            height: 5px;
            background: linear-gradient(90deg, #0b1920 0%, #dca442 50%, #169894 100%);
          }
          .header {
            background: linear-gradient(135deg, #08151d 0%, #0e2531 60%, #0d3a3c 100%);
            color: #ffffff;
            padding: 22px 26px;
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 20px;
            border-bottom: 3px solid #dca442;
          }
          .hotel-name {
            font-family: 'Cinzel', Georgia, serif;
            font-size: 20px;
            font-weight: 700;
            letter-spacing: 0.8px;
            margin: 0;
            color: #ffffff;
          }
          .tagline {
            font-size: 10px;
            letter-spacing: 2px;
            text-transform: uppercase;
            color: #dca442;
            font-weight: 700;
            margin-top: 3px;
            display: block;
          }
          .hotel-meta {
            margin-top: 10px;
            font-size: 11px;
            color: rgba(255, 255, 255, 0.8);
            line-height: 1.55;
          }
          .hotel-meta strong { color: #f3d48c; }
          .inv-right { text-align: right; }
          .inv-title {
            font-family: 'Cinzel', Georgia, serif;
            font-size: 22px;
            font-weight: 800;
            letter-spacing: 2px;
            color: #ffffff;
          }
          .inv-num {
            font-size: 13px;
            font-weight: 700;
            color: #dca442;
            margin-top: 3px;
            white-space: nowrap;
          }
          .inv-date {
            font-size: 11px;
            color: rgba(255, 255, 255, 0.75);
            margin: 3px 0 9px;
          }
          .stamp {
            display: inline-block;
            padding: 4px 12px;
            border-radius: 999px;
            font-size: 10px;
            font-weight: 800;
            letter-spacing: 1px;
            text-transform: uppercase;
            white-space: nowrap;
            background: ${paymentStamp.bg};
            color: ${paymentStamp.fg};
            border: 1.5px solid ${paymentStamp.bd};
          }
          .body { padding: 20px 26px 24px; }
          .ref-strip {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 10px;
            padding: 11px 14px;
            border-radius: 10px;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            margin-bottom: 16px;
          }
          .ref-strip span {
            display: block;
            font-size: 9px;
            font-weight: 700;
            letter-spacing: 1px;
            text-transform: uppercase;
            color: #64748b;
          }
          .ref-strip strong {
            display: block;
            font-size: 12px;
            font-weight: 700;
            color: #0b1920;
            margin-top: 2px;
          }
          .meta-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 14px;
            margin-bottom: 18px;
          }
          .meta-box {
            padding: 12px 14px;
            border-radius: 10px;
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-top: 3px solid #169894;
          }
          .meta-box.gold-top { border-top-color: #dca442; }
          .meta-label {
            font-size: 9.5px;
            font-weight: 800;
            letter-spacing: 1.1px;
            text-transform: uppercase;
            color: #0f766e;
            margin-bottom: 5px;
          }
          .meta-primary {
            font-size: 14px;
            font-weight: 700;
            color: #0b1920;
            margin-bottom: 4px;
          }
          .meta-line {
            font-size: 11.5px;
            color: #475569;
            line-height: 1.55;
          }
          .table-wrap {
            border: 1px solid #cbd5e1;
            border-radius: 10px;
            overflow: hidden;
            margin-bottom: 18px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            font-size: 12px;
          }
          thead { background: #0b1920; }
          th {
            padding: 10px 12px;
            text-align: left;
            font-size: 10px;
            font-weight: 700;
            letter-spacing: 1px;
            text-transform: uppercase;
            color: #f3d48c;
          }
          td {
            padding: 10px 12px;
            border-bottom: 1px solid #eef2f6;
            vertical-align: top;
            color: #334155;
            font-variant-numeric: tabular-nums;
          }
          tbody tr:nth-child(even) { background: #fafcfd; }
          tbody tr:last-child td { border-bottom: none; }
          .penalty-row { background: #fffafa !important; }
          .idx { font-weight: 700; color: #94a3b8; width: 34px; }
          .item-title { font-weight: 700; color: #0b1920; }
          .item-sub { font-size: 10.5px; color: #64748b; margin-top: 2px; }
          .qty { font-weight: 600; white-space: nowrap; }
          .right { text-align: right; white-space: nowrap; }
          .bold { font-weight: 700; color: #0b1920; }
          .penalty-text { color: #b91c1c !important; }
          .pill {
            display: inline-block;
            font-size: 8.5px;
            font-weight: 700;
            letter-spacing: 0.5px;
            text-transform: uppercase;
            padding: 1px 6px;
            border-radius: 999px;
            margin-left: 6px;
            vertical-align: middle;
          }
          .pill-room { background: #fdf8ee; color: #8a6420; border: 1px solid #e5c685; }
          .pill-service { background: #f0fdfa; color: #0f766e; border: 1px solid #99f6e4; }
          .pill-penalty { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; }
          .summary-grid {
            display: grid;
            grid-template-columns: 1.05fr 1fr;
            gap: 16px;
            align-items: stretch;
            margin-bottom: 18px;
          }
          .notes-box {
            padding: 14px 16px;
            border-radius: 12px;
            background: #fdf9f0;
            border: 1px solid #ebd19a;
          }
          .notes-title {
            font-size: 10px;
            font-weight: 800;
            letter-spacing: 1px;
            text-transform: uppercase;
            color: #8a6420;
            margin-bottom: 7px;
          }
          .notes-list {
            margin: 0;
            padding-left: 15px;
            font-size: 11px;
            color: #475569;
            line-height: 1.6;
          }
          .req-note {
            margin-top: 8px;
            padding-top: 7px;
            border-top: 1px dashed #e2c07a;
            font-size: 11px;
            color: #0b1920;
            line-height: 1.5;
          }
          .dark-totals-box {
            background: linear-gradient(145deg, #07131a 0%, #0c1f29 100%);
            border: 1px solid rgba(220, 164, 66, 0.35);
            border-radius: 12px;
            padding: 16px 18px;
            color: #e2e8f0;
          }
          .dk-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 12px;
            padding: 4px 0;
            color: #e2e8f0;
            font-variant-numeric: tabular-nums;
          }
          .dk-row.fine { color: #fca5a5; font-weight: 600; }
          .dk-row.discount { color: #6ee7b7; font-weight: 600; }
          .dk-divider {
            height: 1px;
            background: rgba(255, 255, 255, 0.14);
            margin: 9px 0;
          }
          .dk-grand {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 3px 0 6px;
          }
          .dk-grand-label {
            font-size: 14px;
            font-weight: 700;
            color: #ffffff;
          }
          .dk-grand-val {
            font-size: 18px;
            font-weight: 800;
            color: #dca442;
            font-variant-numeric: tabular-nums;
          }
          .dk-paid {
            display: flex;
            justify-content: space-between;
            font-size: 11.5px;
            color: #94a3b8;
            padding: 3px 0;
          }
          .dk-balance {
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 13px;
            font-weight: 700;
            padding-top: 5px;
            color: ${remainingBalance === 0 ? '#10b981' : '#f87171'};
          }
          .footer {
            padding-top: 14px;
            border-top: 1.5px solid #e2e8f0;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            font-size: 11px;
            color: #64748b;
          }
          .footer strong { color: #0b1920; }
          .sign-box { text-align: center; min-width: 145px; }
          .sign-line { border-bottom: 1px solid #94a3b8; height: 22px; margin-bottom: 4px; }
        </style>
      </head>
      <body>
        <div class="sheet">
          <div class="gold-bar"></div>
          <div class="header">
            <div>
              <h1 class="hotel-name">${escapeHtml(hotelInfo.hotelName)}</h1>
              <span class="tagline">${escapeHtml(hotelInfo.tagline)}</span>
              <div class="hotel-meta">
                <div>${escapeHtml(hotelInfo.address)}</div>
                <div>${escapeHtml(hotelInfo.contactPhone)} &bull; ${escapeHtml(hotelInfo.contactEmail)}</div>
                <div>Tax / NTN Registration: <strong>${escapeHtml(hotelInfo.ntnNumber)}</strong></div>
              </div>
            </div>
            <div class="inv-right">
              <div class="inv-title">TAX INVOICE</div>
              <div class="inv-num">${escapeHtml(invoiceNumber)}</div>
              <div class="inv-date">Date Issued: ${escapeHtml(issueDate)}</div>
              <span class="stamp">${paymentStamp.label}</span>
            </div>
          </div>

          <div class="body">
            <div class="ref-strip">
              <div><span>Booking Ref</span><strong>${escapeHtml(booking.bookingCode)}</strong></div>
              <div><span>Suite Assigned</span><strong>#${escapeHtml(booking.room?.roomNumber || '—')} (${escapeHtml(booking.room?.type || 'Suite')})</strong></div>
              <div><span>Stay Duration</span><strong>${booking.nights || 1} ${booking.nights === 1 ? 'Night' : 'Nights'}</strong></div>
              <div><span>Stay Status</span><strong>${escapeHtml(booking.status)}</strong></div>
            </div>

            <div class="meta-grid">
              <div class="meta-box gold-top">
                <div class="meta-label">Billed To (Guest Information)</div>
                <div class="meta-primary">${escapeHtml(guestName)}</div>
                <div class="meta-line">Phone: ${escapeHtml(guestContact)}</div>
                <div class="meta-line">Email: ${escapeHtml(guestEmail)}</div>
                <div class="meta-line">CNIC / ID: ${escapeHtml(guestCnic)}</div>
              </div>
              <div class="meta-box">
                <div class="meta-label">Accommodation &amp; Schedule</div>
                <div class="meta-primary">${escapeHtml(booking.room ? `${booking.room.type} — Suite #${booking.room.roomNumber}` : 'Luxury Suite')}</div>
                <div class="meta-line">Check-In: <strong>${formatDate(booking.checkInDate)}</strong> (2:00 PM)</div>
                <div class="meta-line">Check-Out: <strong>${formatDate(booking.checkOutDate)}</strong> (12:00 PM)</div>
                <div class="meta-line">Floor ${escapeHtml(booking.room?.floor || 1)} &bull; ${escapeHtml(booking.room?.bedType || 'King Bed')} &bull; ${booking.adults || 1} Adult${booking.adults > 1 ? 's' : ''}${booking.children > 0 ? `, ${booking.children} Child` : ''}</div>
              </div>
            </div>

            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Description &amp; Category</th>
                    <th>Qty / Stay</th>
                    <th class="right">Unit Rate</th>
                    <th class="right">Total (${currency})</th>
                  </tr>
                </thead>
                <tbody>
                  ${rowsHtml.join('')}
                </tbody>
              </table>
            </div>

            <div class="summary-grid">
              <div class="notes-box">
                <div class="notes-title">Terms, Tax &amp; Billing Policy</div>
                <ul class="notes-list">
                  <li>Standard Check-In: 2:00 PM &bull; Check-Out: 12:00 PM.</li>
                  <li>Hotel GST (${appliedTaxPercent}%) is applied as per hospitality tax regulations.</li>
                  <li>All room services and key replacement charges are settled prior to check-out.</li>
                </ul>
                ${approvedProofsHtml}
                ${
                  booking.specialNotes
                    ? `<div class="req-note"><strong>Guest Request:</strong> ${escapeHtml(booking.specialNotes)}</div>`
                    : ''
                }
              </div>

              <div class="dark-totals-box">
                <div class="dk-row"><span>Room Charges (${booking.nights || 1}n):</span><span>${currency} ${roomCharges.toLocaleString()}</span></div>
                <div class="dk-row"><span>Additional Services (${servicesList.length}):</span><span>${currency} ${servicesTotal.toLocaleString()}</span></div>
                ${
                  keyFine > 0
                    ? `<div class="dk-row fine"><span>Key Replacement Fee:</span><span>${currency} ${keyFine.toLocaleString()}</span></div>`
                    : ''
                }
                <div class="dk-row"><span>Hotel GST (${appliedTaxPercent}% Auto):</span><span>+ ${currency} ${taxAmount.toLocaleString()}</span></div>
                ${
                  discountAmount > 0
                    ? `<div class="dk-row discount"><span>Courtesy Discount:</span><span>- ${currency} ${discountAmount.toLocaleString()}</span></div>`
                    : ''
                }
                <div class="dk-divider"></div>
                <div class="dk-grand">
                  <span class="dk-grand-label">Grand Total:</span>
                  <span class="dk-grand-val">${currency} ${grandTotal.toLocaleString()}</span>
                </div>
                <div class="dk-paid">
                  <span>Verified Paid (${escapeHtml(booking.paymentStatus)}):</span>
                  <span>${currency} ${alreadyPaid.toLocaleString()}</span>
                </div>
                <div class="dk-balance">
                  <span>Remaining Balance Due:</span>
                  <span>${currency} ${remainingBalance.toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div class="footer">
              <div>
                <strong>Thank you for staying with ${escapeHtml(hotelInfo.hotelName)}.</strong>
                <div>This is an official computer-generated tax invoice and requires no signature.</div>
              </div>
              <div class="sign-box">
                <div class="sign-line"></div>
                <span>Authorized Front Desk</span>
              </div>
            </div>
          </div>
        </div>
      </body>
      </html>
    `;

    const existingFrame = document.getElementById('ls-invoice-print-frame');
    if (existingFrame) existingFrame.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'ls-invoice-print-frame';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentWindow.document;
    frameDoc.open();
    frameDoc.write(printHtml);
    frameDoc.close();

    let printed = false;
    const triggerPrint = () => {
      if (printed) return;
      printed = true;
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    };

    iframe.onload = () => setTimeout(triggerPrint, 300);
    setTimeout(triggerPrint, 700);
  };

  let rowCounter = 1;

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div className={styles.modalShell} onClick={(e) => e.stopPropagation()}>
        {/* TOP TOOLBAR */}
        <div className={styles.toolbar}>
          <div className={styles.toolbarLeft}>
            <span className={styles.toolbarBadge}>
              <FileText size={15} />
            </span>
            <div>
              <div className={styles.toolbarTitle}>Official Tax Invoice</div>
              <div className={styles.toolbarSub}>{invoiceNumber} • LuxuryStay Folio</div>
            </div>
          </div>

          <div className={styles.toolbarActions}>
            <button
              type="button"
              className={styles.printBtn}
              onClick={handlePrintInvoice}
            >
              <Printer size={15} />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              className={styles.closeBtn}
              onClick={onClose}
              aria-label="Close Invoice"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* 5-STAR EXECUTIVE INVOICE PREVIEW SHEET */}
        <div className={styles.invoiceSheet}>
          <div className={styles.goldTopStrip} />

          <div className={styles.executiveHeader}>
            <div className={styles.headerGlow} />

            <div className={styles.brandBlock}>
              <div className={styles.brandRow}>
                <div className={styles.crownBox}>
                  <Crown size={22} />
                </div>
                <div>
                  <h2 className={styles.hotelName}>{hotelInfo.hotelName}</h2>
                  <span className={styles.hotelTagline}>{hotelInfo.tagline}</span>
                </div>
              </div>
              <div className={styles.hotelMeta}>
                <span>{hotelInfo.address}</span>
                <span>
                  {hotelInfo.contactPhone} • {hotelInfo.contactEmail}
                </span>
                <span>
                  Tax / NTN Registration: <strong>{hotelInfo.ntnNumber}</strong>
                </span>
              </div>
            </div>

            <div className={styles.invoiceTitleBlock}>
              <div className={styles.invoiceTitle}>TAX INVOICE</div>
              <div className={styles.invoiceNum}>{invoiceNumber}</div>
              <div className={styles.invoiceDate}>Date Issued: {issueDate}</div>
              <span className={`${styles.statusStamp} ${paymentStamp.cls}`}>
                {paymentStamp.label}
              </span>
            </div>
          </div>

          <div className={styles.sheetBody}>
            <div className={styles.folioMetaStrip}>
              <div>
                <span>Booking Code</span>
                <strong>{booking.bookingCode}</strong>
              </div>
              <div>
                <span>Suite Assigned</span>
                <strong>
                  #{booking.room?.roomNumber || '—'} ({booking.room?.type || 'Suite'})
                </strong>
              </div>
              <div>
                <span>Stay Duration</span>
                <strong>
                  {booking.nights || 1} {booking.nights === 1 ? 'Night' : 'Nights'}
                </strong>
              </div>
              <div>
                <span>Stay Status</span>
                <strong>{booking.status}</strong>
              </div>
            </div>

            <div className={styles.metaGrid}>
              <div className={styles.metaBox}>
                <div className={styles.metaTitle}>
                  <User size={13} /> Billed To (Guest Information)
                </div>
                <div className={styles.metaPrimary}>{guestName}</div>
                <div className={styles.metaLine}>
                  <Phone size={12} /> {guestContact}
                </div>
                <div className={styles.metaLine}>
                  <Mail size={12} /> {guestEmail}
                </div>
                <div className={styles.metaLine}>
                  <CreditCard size={12} /> CNIC / ID: {guestCnic}
                </div>
              </div>

              <div className={styles.metaBox}>
                <div className={styles.metaTitle}>
                  <Building2 size={13} /> Accommodation &amp; Schedule
                </div>
                <div className={styles.metaPrimary}>
                  {booking.room
                    ? `${booking.room.type} — Suite #${booking.room.roomNumber}`
                    : 'Luxury Suite'}
                </div>
                <div className={styles.metaLine}>
                  <Calendar size={12} /> Check-In:{' '}
                  <strong>{formatDate(booking.checkInDate)}</strong> (2:00 PM)
                </div>
                <div className={styles.metaLine}>
                  <Calendar size={12} /> Check-Out:{' '}
                  <strong>{formatDate(booking.checkOutDate)}</strong> (12:00 PM)
                </div>
                <div className={styles.metaLine}>
                  <ShieldCheck size={12} /> Floor {booking.room?.floor || 1} •{' '}
                  {booking.room?.bedType || 'King Bed'} • {booking.adults || 1} Adult
                  {booking.adults > 1 ? 's' : ''}
                  {booking.children > 0 ? `, ${booking.children} Child` : ''}
                </div>
              </div>
            </div>

            <div className={styles.tableWrap}>
              <table className={styles.itemsTable}>
                <thead>
                  <tr>
                    <th style={{ width: '42px' }}>#</th>
                    <th>Description &amp; Category</th>
                    <th>Qty / Stay</th>
                    <th className={styles.rightAlign}>Unit Rate</th>
                    <th className={styles.rightAlign}>Total ({currency})</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className={styles.idxCell}>{String(rowCounter++).padStart(2, '0')}</td>
                    <td>
                      <div className={styles.itemHeaderLine}>
                        <span className={styles.itemTitle}>
                          Room Accommodation — {booking.room?.type || 'Luxury Suite'}
                        </span>
                        <span className={styles.catPillRoom}>
                          Suite #{booking.room?.roomNumber || '—'}
                        </span>
                      </div>
                      <div className={styles.itemSub}>
                        Stay: {formatDate(booking.checkInDate)} to{' '}
                        {formatDate(booking.checkOutDate)}
                      </div>
                    </td>
                    <td className={styles.qtyCell}>
                      {booking.nights || 1} {booking.nights === 1 ? 'Night' : 'Nights'}
                    </td>
                    <td className={styles.rightAlign}>
                      {currency} {Number(booking.pricePerNight || 0).toLocaleString()}
                    </td>
                    <td className={`${styles.rightAlign} ${styles.boldCell}`}>
                      {currency} {roomCharges.toLocaleString()}
                    </td>
                  </tr>

                  {servicesList.map((item, idx) => (
                    <tr key={item._id || idx}>
                      <td className={styles.idxCell}>{String(rowCounter++).padStart(2, '0')}</td>
                      <td>
                        <div className={styles.itemHeaderLine}>
                          <span className={styles.itemTitle}>{item.category}</span>
                          <span className={styles.catPillService}>Service</span>
                        </div>
                        <div className={styles.itemSub}>{item.description}</div>
                      </td>
                      <td className={styles.qtyCell}>{item.quantity || 1} ×</td>
                      <td className={styles.rightAlign}>
                        {currency} {Number(item.unitPrice || 0).toLocaleString()}
                      </td>
                      <td className={`${styles.rightAlign} ${styles.boldCell}`}>
                        {currency} {Number(item.total || 0).toLocaleString()}
                      </td>
                    </tr>
                  ))}

                  {keyFine > 0 && (
                    <tr className={styles.penaltyRow}>
                      <td className={styles.idxCell}>{String(rowCounter++).padStart(2, '0')}</td>
                      <td>
                        <div className={styles.itemHeaderLine}>
                          <span className={styles.itemTitlePenalty}>
                            <KeyRound size={12} /> Lost Room Key Replacement Fine
                          </span>
                          <span className={styles.catPillPenalty}>Penalty</span>
                        </div>
                        <div className={styles.itemSub}>
                          Key reissued {booking.roomKey?.reissueCount || 4} times (after 3
                          complimentary reissues)
                        </div>
                      </td>
                      <td className={styles.qtyCellPenalty}>Fine</td>
                      <td className={styles.rightAlign}>
                        {currency} {keyFine.toLocaleString()}
                      </td>
                      <td className={`${styles.rightAlign} ${styles.boldCellPenalty}`}>
                        {currency} {keyFine.toLocaleString()}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className={styles.summaryGrid}>
              <div className={styles.notesCol}>
                <div>
                  <div className={styles.notesTitle}>Terms, Tax &amp; Billing Policy</div>
                  <ul className={styles.notesList}>
                    <li>Standard Check-In: 2:00 PM • Check-Out: 12:00 PM.</li>
                    <li>
                      Hotel GST ({appliedTaxPercent}%) is applied as per government hospitality tax
                      regulations.
                    </li>
                    <li>
                      All additional room services and key replacement charges are settled prior to
                      check-out.
                    </li>
                  </ul>

                  {approvedProofs.length > 0 && (
                    <div className={styles.specialReqNote}>
                      <strong>Verified Online Transfers:</strong>
                      {approvedProofs.map((p) => (
                        <div key={p._id} style={{ marginTop: '3px' }}>
                          • {p.paymentMethod}
                          {p.bankName ? ` (${p.bankName})` : ''}: {currency}{' '}
                          {Number(p.approvedAmount || p.claimedAmount || 0).toLocaleString()}
                          {p.transactionId ? ` • TID: ${p.transactionId}` : ''}
                        </div>
                      ))}
                    </div>
                  )}

                  {booking.specialNotes && (
                    <div className={styles.specialReqNote}>
                      <strong>Guest Request:</strong> {booking.specialNotes}
                    </div>
                  )}
                </div>

                <div className={styles.verifiedFooterChip}>
                  <ShieldCheck size={14} /> Verified Official Folio • {invoiceNumber}
                </div>
              </div>

              <div className={styles.darkTotalsCard}>
                <div className={styles.darkTotalsList}>
                  <div className={styles.darkRow}>
                    <span>Room Charges ({booking.nights || 1}n):</span>
                    <span>
                      {currency} {roomCharges.toLocaleString()}
                    </span>
                  </div>
                  <div className={styles.darkRow}>
                    <span>Additional Services ({servicesList.length}):</span>
                    <span>
                      {currency} {servicesTotal.toLocaleString()}
                    </span>
                  </div>
                  {keyFine > 0 && (
                    <div className={styles.darkRowFine}>
                      <span>Key Replacement Fee:</span>
                      <span>
                        {currency} {keyFine.toLocaleString()}
                      </span>
                    </div>
                  )}
                  <div className={styles.darkRow}>
                    <span>Hotel GST ({appliedTaxPercent}% Auto):</span>
                    <span>
                      + {currency} {taxAmount.toLocaleString()}
                    </span>
                  </div>
                  {discountAmount > 0 && (
                    <div className={styles.darkRowDiscount}>
                      <span>Courtesy Discount:</span>
                      <span>
                        - {currency} {discountAmount.toLocaleString()}
                      </span>
                    </div>
                  )}

                  <div className={styles.darkGrandRow}>
                    <span className={styles.darkGrandLabel}>Grand Total:</span>
                    <span className={styles.darkGrandValue}>
                      {currency} {grandTotal.toLocaleString()}
                    </span>
                  </div>

                  <div className={styles.darkPaidRow}>
                    <span>Verified Paid ({booking.paymentStatus}):</span>
                    <span>
                      {currency} {alreadyPaid.toLocaleString()}
                    </span>
                  </div>

                  <div
                    className={`${styles.darkBalanceRow} ${
                      remainingBalance === 0 ? styles.darkBalanceSettled : ''
                    }`}
                  >
                    <span>Remaining Balance Due:</span>
                    <span>
                      {currency} {remainingBalance.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.sheetFooter}>
              <div>
                <strong>Thank you for staying with {hotelInfo.hotelName}.</strong>
                <div>
                  This is an official computer-generated tax invoice and requires no signature.
                </div>
              </div>
              <div className={styles.authLine}>
                <div className={styles.signLine} />
                <span>Authorized Front Desk</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default InvoiceModal;