const PDFDocument = require('pdfkit');

const formatDate = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '-';

const formatCurrency = (currency, val) =>
  `${currency} ${Number(val || 0).toLocaleString('en-US')}`;

const buildInvoicePdfBuffer = ({
  hotelInfo,
  invoiceNumber,
  issueDate,
  booking,
  guest,
  financials,
}) => {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 0,
        info: {
          Title: `${invoiceNumber} - ${hotelInfo.hotelName}`,
          Author: hotelInfo.hotelName,
        },
      });

      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const pageW = doc.page.width;
      const pageH = doc.page.height;
      const margin = 34;
      const contentW = pageW - margin * 2;
      const currency = hotelInfo.currency || 'PKR';

      const C = {
        obsidian: '#0B1920',
        obsidianDeep: '#07131A',
        gold: '#DCA442',
        goldLight: '#F3D48C',
        teal: '#0F766E',
        tealBright: '#169894',
        slate700: '#334155',
        slate500: '#64748B',
        slate300: '#CBD5E1',
        slate200: '#E2E8F0',
        slate50: '#F8FAFC',
        cream: '#FDF9F0',
        red: '#B91C1C',
        redLight: '#FCA5A5',
        emerald: '#10B981',
      };

      const guestFullName = `${guest.firstName || 'Valued'} ${guest.lastName || 'Guest'}`.trim();
      const cleanServices = (Array.isArray(financials.servicesList)
        ? financials.servicesList
        : []
      ).filter((s) => String(s.category || '').toLowerCase() !== 'airport transfer');
      const servicesTotal = cleanServices.reduce((sum, s) => sum + (Number(s.total) || 0), 0);

      // ==================== 1. TOP GOLD BAR & DARK LETTERHEAD ====================
      doc.rect(0, 0, pageW, 5).fill(C.gold);
      doc.rect(0, 5, pageW, 110).fill(C.obsidian);
      doc.rect(0, 115, pageW, 3).fill(C.gold);

      doc
        .fillColor('#FFFFFF')
        .font('Helvetica-Bold')
        .fontSize(18)
        .text((hotelInfo.hotelName || 'LUXURYSTAY HOSPITALITY').toUpperCase(), margin, 22, {
          width: 300,
        });

      doc
        .fillColor(C.gold)
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .text((hotelInfo.tagline || 'FIVE-STAR URBAN SANCTUARY').toUpperCase(), margin, 44, {
          characterSpacing: 1.4,
        });

      doc
        .fillColor('#CBD5E1')
        .font('Helvetica')
        .fontSize(8.5)
        .text(hotelInfo.address || '', margin, 62, { width: 300 })
        .text(`${hotelInfo.contactPhone || ''}  |  ${hotelInfo.contactEmail || ''}`, margin, 75, {
          width: 300,
        });

      doc
        .fillColor('#CBD5E1')
        .font('Helvetica')
        .fontSize(8.5)
        .text('Tax / NTN Registration: ', margin, 89, { continued: true })
        .fillColor(C.goldLight)
        .font('Helvetica-Bold')
        .text(hotelInfo.ntnNumber || 'NTN-4829104-7');

      doc
        .fillColor('#FFFFFF')
        .font('Helvetica-Bold')
        .fontSize(20)
        .text('TAX INVOICE', pageW - margin - 210, 22, { width: 210, align: 'right' });

      doc
        .fillColor(C.gold)
        .font('Helvetica-Bold')
        .fontSize(11)
        .text(invoiceNumber, pageW - margin - 210, 47, { width: 210, align: 'right' });

      doc
        .fillColor('#CBD5E1')
        .font('Helvetica')
        .fontSize(8.5)
        .text(`Date Issued: ${issueDate}`, pageW - margin - 210, 63, {
          width: 210,
          align: 'right',
        });

      const stampMap =
        booking.status === 'Cancelled'
          ? { label: 'CANCELLED', bg: '#FEF2F2', fg: '#B91C1C', bd: '#FCA5A5' }
          : booking.paymentStatus === 'Paid'
          ? { label: 'PAID IN FULL', bg: '#ECFDF5', fg: '#047857', bd: '#34D399' }
          : booking.paymentStatus === 'Partial'
          ? { label: 'PARTIAL ADVANCE', bg: '#FDF8EE', fg: '#9A6919', bd: '#DCA442' }
          : { label: 'PAYMENT PENDING', bg: '#F1F5F9', fg: '#475569', bd: '#CBD5E1' };

      const stampW = 112;
      const stampX = pageW - margin - stampW;
      doc.roundedRect(stampX, 82, stampW, 20, 10).fillAndStroke(stampMap.bg, stampMap.bd);
      doc
        .fillColor(stampMap.fg)
        .font('Helvetica-Bold')
        .fontSize(8)
        .text(stampMap.label, stampX, 88, { width: stampW, align: 'center' });

      // ==================== 2. FOLIO REFERENCE STRIP ====================
      let y = 132;
      doc.roundedRect(margin, y, contentW, 42, 8).fillAndStroke(C.slate50, C.slate200);

      const refCols = [
        { label: 'BOOKING REF', val: booking.bookingCode || '-' },
        {
          label: 'SUITE ASSIGNED',
          val: `#${booking.room?.roomNumber || '-'} (${booking.room?.type || 'Suite'})`,
        },
        {
          label: 'STAY DURATION',
          val: `${booking.nights || 1} ${booking.nights === 1 ? 'Night' : 'Nights'}`,
        },
        { label: 'STAY STATUS', val: booking.status || '-' },
      ];

      const refColW = contentW / 4;
      refCols.forEach((col, i) => {
        const cx = margin + i * refColW + 12;
        doc
          .fillColor(C.slate500)
          .font('Helvetica-Bold')
          .fontSize(7)
          .text(col.label, cx, y + 9, { width: refColW - 18 });
        doc
          .fillColor(C.obsidian)
          .font('Helvetica-Bold')
          .fontSize(9.5)
          .text(col.val, cx, y + 21, { width: refColW - 18 });
      });

      // ==================== 3. GUEST & ACCOMMODATION CARDS ====================
      y += 54;
      const boxGap = 14;
      const boxW = (contentW - boxGap) / 2;
      const boxH = 88;

      doc.roundedRect(margin, y, boxW, boxH, 8).fillAndStroke('#FFFFFF', C.slate200);
      doc.rect(margin, y, boxW, 3).fill(C.gold);

      doc
        .fillColor(C.teal)
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .text('BILLED TO (GUEST INFORMATION)', margin + 12, y + 11);

      doc
        .fillColor(C.obsidian)
        .font('Helvetica-Bold')
        .fontSize(11.5)
        .text(guestFullName, margin + 12, y + 24, { width: boxW - 24 });

      doc
        .fillColor(C.slate700)
        .font('Helvetica')
        .fontSize(8.5)
        .text(`Phone: ${guest.contact || '-'}`, margin + 12, y + 41, { width: boxW - 24 })
        .text(`Email: ${guest.email || '-'}`, margin + 12, y + 54, { width: boxW - 24 })
        .text(`CNIC / ID: ${guest.cnic || 'On File'}`, margin + 12, y + 67, { width: boxW - 24 });

      const rightBoxX = margin + boxW + boxGap;
      doc.roundedRect(rightBoxX, y, boxW, boxH, 8).fillAndStroke('#FFFFFF', C.slate200);
      doc.rect(rightBoxX, y, boxW, 3).fill(C.tealBright);

      doc
        .fillColor(C.teal)
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .text('ACCOMMODATION & SCHEDULE', rightBoxX + 12, y + 11);

      doc
        .fillColor(C.obsidian)
        .font('Helvetica-Bold')
        .fontSize(11)
        .text(
          booking.room
            ? `${booking.room.type} - Suite #${booking.room.roomNumber}`
            : 'Luxury Suite',
          rightBoxX + 12,
          y + 24,
          { width: boxW - 24 }
        );

      const occText = `${booking.adults || 1} Adult${booking.adults > 1 ? 's' : ''}${
        booking.children > 0 ? `, ${booking.children} Child` : ''
      }`;

      doc
        .fillColor(C.slate700)
        .font('Helvetica')
        .fontSize(8.5)
        .text(`Check-In: ${formatDate(booking.checkInDate)} (2:00 PM)`, rightBoxX + 12, y + 41, {
          width: boxW - 24,
        })
        .text(`Check-Out: ${formatDate(booking.checkOutDate)} (12:00 PM)`, rightBoxX + 12, y + 54, {
          width: boxW - 24,
        })
        .text(
          `Floor ${booking.room?.floor || 1} | ${booking.room?.bedType || 'King Bed'} | ${occText}`,
          rightBoxX + 12,
          y + 67,
          { width: boxW - 24 }
        );

      // ==================== 4. ITEMIZED CHARGES TABLE ====================
      y += boxH + 16;

      const colX = {
        idx: margin + 10,
        desc: margin + 38,
        qty: margin + 286,
        rate: margin + 356,
        total: margin + 436,
      };
      const colW = {
        desc: 240,
        qty: 66,
        rate: 76,
        total: contentW - 446,
      };

      doc.roundedRect(margin, y, contentW, 25, 6).fill(C.obsidian);
      doc.fillColor(C.goldLight).font('Helvetica-Bold').fontSize(8);
      doc.text('#', colX.idx, y + 9);
      doc.text('DESCRIPTION & CATEGORY', colX.desc, y + 9);
      doc.text('QTY / STAY', colX.qty, y + 9);
      doc.text('UNIT RATE', colX.rate, y + 9, { width: colW.rate, align: 'right' });
      doc.text(`TOTAL (${currency})`, colX.total, y + 9, { width: colW.total, align: 'right' });

      y += 26;

      const rows = [
        {
          title: `Room Accommodation - ${booking.room?.type || 'Luxury Suite'} (Suite #${
            booking.room?.roomNumber || '-'
          })`,
          sub: `Stay: ${formatDate(booking.checkInDate)} to ${formatDate(booking.checkOutDate)}`,
          qty: `${booking.nights || 1} ${booking.nights === 1 ? 'Night' : 'Nights'}`,
          rate: formatCurrency(currency, booking.pricePerNight || 0),
          total: formatCurrency(currency, financials.roomCharges),
          isPenalty: false,
        },
      ];

      cleanServices.forEach((srv) => {
        rows.push({
          title: `${srv.category} [Service]`,
          sub: srv.description || srv.category,
          qty: `${srv.quantity || 1} x`,
          rate: formatCurrency(currency, srv.unitPrice || 0),
          total: formatCurrency(currency, srv.total || 0),
          isPenalty: false,
        });
      });

      if (financials.keyFine > 0) {
        rows.push({
          title: 'Lost Room Key Replacement Fine [Penalty]',
          sub: `Key reissued ${booking.roomKey?.reissueCount || 4} times (after 3 complimentary reissues)`,
          qty: 'Fine',
          rate: formatCurrency(currency, financials.keyFine),
          total: formatCurrency(currency, financials.keyFine),
          isPenalty: true,
        });
      }

      const rowH = 34;
      const tableTopY = y;
      rows.forEach((row, i) => {
        if (y + rowH > pageH - 220) {
          doc.addPage();
          y = 40;
        }

        const bg = row.isPenalty ? '#FFFAFA' : i % 2 === 1 ? '#FAFCFD' : '#FFFFFF';
        doc.rect(margin, y, contentW, rowH).fill(bg);
        doc
          .moveTo(margin, y + rowH)
          .lineTo(margin + contentW, y + rowH)
          .lineWidth(0.6)
          .stroke(C.slate200);

        doc
          .fillColor('#94A3B8')
          .font('Helvetica-Bold')
          .fontSize(8.5)
          .text(String(i + 1).padStart(2, '0'), colX.idx, y + 8);

        doc
          .fillColor(row.isPenalty ? C.red : C.obsidian)
          .font('Helvetica-Bold')
          .fontSize(9)
          .text(row.title, colX.desc, y + 6, { width: colW.desc, ellipsis: true });

        doc
          .fillColor(C.slate500)
          .font('Helvetica')
          .fontSize(7.5)
          .text(row.sub, colX.desc, y + 19, { width: colW.desc, ellipsis: true });

        doc
          .fillColor(row.isPenalty ? C.red : C.slate700)
          .font('Helvetica-Bold')
          .fontSize(8.5)
          .text(row.qty, colX.qty, y + 11, { width: colW.qty });

        doc
          .fillColor(C.slate700)
          .font('Helvetica')
          .fontSize(8.5)
          .text(row.rate, colX.rate, y + 11, { width: colW.rate, align: 'right' });

        doc
          .fillColor(row.isPenalty ? C.red : C.obsidian)
          .font('Helvetica-Bold')
          .fontSize(8.8)
          .text(row.total, colX.total, y + 11, { width: colW.total, align: 'right' });

        y += rowH;
      });

      doc
        .rect(margin, tableTopY, contentW, y - tableTopY)
        .lineWidth(0.8)
        .stroke(C.slate300);

      // ==================== 5. SUMMARY GRID: POLICY BOX + BLACK TOTALS CARD ====================
      y += 18;
      if (y + 180 > pageH - 45) {
        doc.addPage();
        y = 40;
      }

      const summaryGap = 14;
      const notesW = contentW * 0.48;
      const totalsW = contentW - notesW - summaryGap;
      const summaryH = 158;

      doc.roundedRect(margin, y, notesW, summaryH, 10).fillAndStroke(C.cream, '#EBD19A');

      doc
        .fillColor('#8A6420')
        .font('Helvetica-Bold')
        .fontSize(8)
        .text('TERMS, TAX & BILLING POLICY', margin + 14, y + 14, { characterSpacing: 0.8 });

      doc
        .fillColor(C.slate700)
        .font('Helvetica')
        .fontSize(8)
        .text('- Standard Check-In: 2:00 PM | Check-Out: 12:00 PM.', margin + 14, y + 32, {
          width: notesW - 28,
        })
        .text(
          `- Hotel GST (${financials.appliedTaxPercent}%) is applied as per hospitality tax regulations.`,
          margin + 14,
          y + 49,
          { width: notesW - 28 }
        )
        .text(
          '- All additional room services and key replacement charges are settled prior to check-out.',
          margin + 14,
          y + 74,
          { width: notesW - 28 }
        );

      if (booking.specialNotes) {
        doc
          .fillColor(C.obsidian)
          .font('Helvetica-Bold')
          .fontSize(7.8)
          .text(`Guest Request: ${booking.specialNotes}`, margin + 14, y + 104, {
            width: notesW - 28,
            ellipsis: true,
          });
      }

      doc
        .roundedRect(margin + 14, y + summaryH - 30, notesW - 28, 19, 5)
        .fillAndStroke('#FFFFFF', '#99F6E4');
      doc
        .fillColor(C.teal)
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .text(`Verified Official Folio  |  ${invoiceNumber}`, margin + 22, y + summaryH - 24);

      const totalsX = margin + notesW + summaryGap;
      doc.roundedRect(totalsX, y, totalsW, summaryH, 10).fillAndStroke(C.obsidianDeep, C.gold);

      let ty = y + 14;
      const drawDarkRow = (label, val, color = '#E2E8F0', bold = false) => {
        doc
          .fillColor(color)
          .font(bold ? 'Helvetica-Bold' : 'Helvetica')
          .fontSize(8.5)
          .text(label, totalsX + 15, ty, { width: totalsW - 115 });
        doc
          .fillColor(color)
          .font(bold ? 'Helvetica-Bold' : 'Helvetica')
          .fontSize(8.5)
          .text(val, totalsX + totalsW - 105, ty, { width: 90, align: 'right' });
        ty += 16;
      };

      drawDarkRow(
        `Room Charges (${booking.nights || 1}n):`,
        formatCurrency(currency, financials.roomCharges)
      );
      drawDarkRow(
        `Additional Services (${cleanServices.length}):`,
        formatCurrency(currency, servicesTotal)
      );
      if (financials.keyFine > 0) {
        drawDarkRow(
          'Key Replacement Fee:',
          formatCurrency(currency, financials.keyFine),
          C.redLight,
          true
        );
      }
      drawDarkRow(
        `Hotel GST (${financials.appliedTaxPercent}% Auto):`,
        `+ ${formatCurrency(currency, financials.taxAmount)}`
      );
      if (financials.discountAmount > 0) {
        drawDarkRow(
          'Courtesy Discount:',
          `- ${formatCurrency(currency, financials.discountAmount)}`,
          '#6EE7B7',
          true
        );
      }

      ty += 4;
      doc
        .moveTo(totalsX + 15, ty)
        .lineTo(totalsX + totalsW - 15, ty)
        .lineWidth(0.7)
        .stroke('#2A3E4A');
      ty += 9;

      doc
        .fillColor('#FFFFFF')
        .font('Helvetica-Bold')
        .fontSize(10.5)
        .text('Grand Total:', totalsX + 15, ty + 1);
      doc
        .fillColor(C.gold)
        .font('Helvetica-Bold')
        .fontSize(13.5)
        .text(formatCurrency(currency, financials.grandTotal), totalsX + totalsW - 125, ty - 1, {
          width: 110,
          align: 'right',
        });
      ty += 22;

      drawDarkRow(
        `Advance Paid (${booking.paymentStatus}):`,
        formatCurrency(currency, financials.alreadyPaid),
        '#94A3B8',
        false
      );

      const balColor = financials.remainingBalance === 0 ? C.emerald : '#F87171';
      drawDarkRow(
        'Remaining Balance Due:',
        formatCurrency(currency, financials.remainingBalance),
        balColor,
        true
      );

      // ==================== 6. OFFICIAL FOOTER ====================
      const footerY = Math.max(y + summaryH + 26, pageH - 68);
      doc
        .moveTo(margin, footerY)
        .lineTo(pageW - margin, footerY)
        .lineWidth(0.8)
        .stroke(C.slate200);

      doc
        .fillColor(C.obsidian)
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .text(`Thank you for staying with ${hotelInfo.hotelName}.`, margin, footerY + 10);

      doc
        .fillColor(C.slate500)
        .font('Helvetica')
        .fontSize(7.8)
        .text(
          'This is an official computer-generated tax invoice and requires no signature.',
          margin,
          footerY + 23
        );

      const signX = pageW - margin - 135;
      doc
        .moveTo(signX, footerY + 23)
        .lineTo(pageW - margin, footerY + 23)
        .lineWidth(0.7)
        .stroke('#94A3B8');
      doc
        .fillColor(C.slate500)
        .font('Helvetica')
        .fontSize(7.8)
        .text('Authorized Front Desk', signX, footerY + 27, { width: 135, align: 'center' });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
};

module.exports = { buildInvoicePdfBuffer };