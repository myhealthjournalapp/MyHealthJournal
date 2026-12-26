/* My Health Journal: the PDF report. Loaded only when a report is made. */
'use strict';
(function () {
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const toneRgb = status => rgb(MHJHealth.textColor(status));
  const getBPStatus = MHJHealth.bpStatus, getPulseStatus = MHJHealth.pulseStatus, getGlucoseStatus = MHJHealth.glucoseStatus;
  const getStatusColor = (sys, dia) => toneRgb(getBPStatus(sys, dia));
  const getPulseColor = pulse => toneRgb(getPulseStatus(pulse));
  const getGlucoseColor = (value, category, unit) => toneRgb(getGlucoseStatus(value, category, unit));
  const formatGlucosePrimary = (value, unit) => { const n = MHJHealth.toMgDl(value, unit); return n === null ? '--' : `${Math.round(n)} mg/dL`; };

  const loadImage = src => new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(img); img.onerror = () => resolve(null); setTimeout(() => resolve(null), 3000);
    img.src = src;
  });

  async function loadPdfLibrary() {
    if (window.jspdf?.jsPDF) return;
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js';
      s.onload = resolve; s.onerror = () => reject(Error('The PDF tool could not load. Check your internet and try again.'));
      document.head.appendChild(s);
    });
  }

  /* Draws the report and returns the file. */
  window.mhjBuildReport = async function (rows, fromDate, toDate) {
    rows = [...rows].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp)); // oldest first
      await loadPdfLibrary();
      const { jsPDF } = window.jspdf;

      /* Split a classification label into "medical term" + "(plain word)". */
      function splitClassification(label) {
        if (!label || label === '--') return { line1: '--', line2: '' };
        const m = label.match(/^([^(]+?)\s*\(([^)]+)\)\s*$/);
        if (m) return { line1: m[1].trim(), line2: `(${m[2].trim()})` };
        return { line1: label.trim(), line2: '' };
      }

      /* ---- formatting helpers ---- */
      function formatDateForReport(date) {
        const d = new Date(date);
        const day = String(d.getDate()).padStart(2, '0');
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const month = months[d.getMonth()];
        const year = String(d.getFullYear()).slice(-2);
        const time = d.toLocaleTimeString('en-US', { hour12: true, hour: '2-digit', minute: '2-digit', second: '2-digit' });
        return `${day} ${month} ${year}  |  ${time}`;
      }

      function formatDuration(days) {
        if (days < 1) return '0 days';
        if (days < 30) return `${days} days`;
        if (days < 365) {
          const months = Math.floor(days / 30);
          const remaining = days % 30;
          return remaining === 0 ? `${months} mon` : `${months} mon, ${remaining} days`;
        }
        const years = Math.floor(days / 365);
        const remainingMonths = Math.floor((days % 365) / 30);
        const remainingDays = days % 30;
        const parts = [`${years} yr`];
        if (remainingMonths > 0) parts.push(`${remainingMonths} mon`);
        if (remainingDays > 0) parts.push(`${remainingDays} days`);
        return parts.join(', ');
      }

      function calculateAgeDetails(dob) {
        if (!dob) return { years: 0, months: 0 };
        const birthDate = new Date(dob);
        const today = new Date();
        let years = today.getFullYear() - birthDate.getFullYear();
        let months = today.getMonth() - birthDate.getMonth();
        if (months < 0 || (months === 0 && today.getDate() < birthDate.getDate())) {
          years--;
          months += 12;
        }
        if (months < 0) months += 12;
        return { years, months };
      }

      /* ---- user details ---- */
      const user = APP.user || {};
      const name = user.name || 'Unknown';
      const email = user.email || 'Not provided';
      const phone = user.phone || 'Not provided';
      const dob = user.dob || null;
      const gender = user.gender || 'Not provided';
      const ageDetails = calculateAgeDetails(dob);
      const ageString = (ageDetails.years > 0 || ageDetails.months > 0)
        ? `${ageDetails.years > 0 ? ageDetails.years + ' yr' : ''}${ageDetails.years > 0 && ageDetails.months > 0 ? ', ' : ''}${ageDetails.months > 0 ? ageDetails.months + ' mon' : ''}`
        : 'N/A';

      /* ---- snapshot numbers ---- */
      const bpRows = rows.filter(hasBP);
      const sys = metricSummary(bpRows.map(r => r.sys));
      const dia = metricSummary(bpRows.map(r => r.dia));
      const pulse = metricSummary(rows.map(r => r.pulse));
      const days = measurementDays(rows, fromDate, toDate);
      const glucoseSummary = GLUCOSE_CATEGORIES.map(category => ({ category, ...metricSummary(rows.filter(r => r.glucoseCategory === category).map(glucoseMg)) })).filter(s => s.count);
      const byTop = [...bpRows].sort((a, b) => a.sys - b.sys || a.dia - b.dia);
      const pair = r => (r ? `${r.sys}/${r.dia}` : '--');
      const recorded = list => `${new Set(list.map(r => new Date(r.timestamp).toDateString())).size} of ${days}`;

      let startDateStr = 'All';
      let endDateStr = 'All';
      if (rows.length > 0) {
        const sorted = [...rows].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
        startDateStr = formatDateForReport(new Date(sorted[0].timestamp));
        endDateStr = formatDateForReport(new Date(sorted[sorted.length - 1].timestamp));
      }

      const colors = {
        primary: [255, 131, 8],
        navy: [16, 26, 49],
        gray: [45, 54, 72],
        lightGray: [140, 149, 163],
        unitGrey: [45, 54, 72],
        white: [255, 255, 255],
        black: [0, 0, 0],
        borderGray: [150, 158, 171]
      };

      /* ---- page sizing ---- */
      const lineHeight = 5.5;
      const patientHeight = 8 + (6 * lineHeight);
      const reportHeight = 8 + (6 * lineHeight);
      /* Snapshot: header + BP/Pulse (6 rows) + glucose grid (6 rows + header + 4 extra for wrapped classifications) */
      const snapshotHeight = 16 + (16 * lineHeight);
      const tableHeaderHeight = 8;
      const tableRowsHeight = rows.length * 6.5;
      const footerHeight = 26;
      const totalContentHeight = 52 + patientHeight + 10 + reportHeight + 10 + snapshotHeight + 12 + tableHeaderHeight + tableRowsHeight + footerHeight;
      const pageHeight = Math.max(totalContentHeight, 297);

      const doc = new jsPDF({ compress: true, orientation: 'p', unit: 'mm', format: [210, pageHeight] });
      const pageWidth = 210;
      const margin = 20;
      let y = 28;

      /* ---- watermark ---- */
      try {
        const wImg = new Image();
        wImg.crossOrigin = 'Anonymous';
        wImg.src = 'report-watermark.png'; // 300px copy of app-logo.png keeps the PDF small
        await new Promise(resolve => {
          wImg.onload = resolve;
          wImg.onerror = resolve;
          setTimeout(resolve, 3000);
        });
        if (wImg.complete && wImg.naturalWidth > 0) {
          // Painted pale on white beforehand: a see-through layer makes some phone viewers dim the whole page.
          const pale = document.createElement('canvas');
          pale.width = wImg.naturalWidth; pale.height = wImg.naturalHeight;
          const ctx = pale.getContext('2d');
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, pale.width, pale.height);
          ctx.globalAlpha = 0.06;
          ctx.drawImage(wImg, 0, 0);
          const w = 90;
          const h = (pale.height / pale.width) * w;
          doc.addImage(pale.toDataURL('image/jpeg', 0.9), 'JPEG', (pageWidth / 2) - (w / 2), (pageHeight / 2) - (h / 2), w, h);
        }
      } catch (e) { console.log('Watermark skipped:', e); }

      /* ---- header logo — top right ---- */
      try {
        const hImg = new Image();
        hImg.crossOrigin = 'Anonymous';
        hImg.src = 'report-header.png'; // 400px copy of reporting-logo.png keeps the PDF small
        await new Promise(resolve => {
          hImg.onload = resolve;
          hImg.onerror = resolve;
          setTimeout(resolve, 3000);
        });
        if (hImg.complete && hImg.naturalWidth > 0) {
          const h = 22;
          const w = (hImg.naturalWidth / hImg.naturalHeight) * h;
          doc.addImage(hImg, 'PNG', pageWidth - margin - w, 6, w, h);
        }
      } catch (e) { console.log('Header logo skipped:', e); }

      /* ---- title — "My Health Journal" orange + " Report" black ---- */
      doc.setFontSize(21);
      doc.setFont('helvetica', 'bold');

      /* Measure without charSpace to keep positioning exact */
      const title1 = 'My Health Journal';
      const title2 = ' Report';
      const title1Width = doc.getTextWidth(title1);
      const title2Width = doc.getTextWidth(title2);
      const titleTotal = title1Width + title2Width;
      const titleX = (pageWidth - titleTotal) / 2;
      const titleBaselineY = 26;

      doc.setTextColor(...colors.primary);
      doc.text(title1, titleX, titleBaselineY);
      doc.setTextColor(...colors.black);
      doc.text(title2, titleX + title1Width, titleBaselineY);

      /* orange rule — exactly the width of the full title, centered */
      doc.setDrawColor(...colors.primary);
      doc.setLineWidth(0.6);
      doc.line(titleX, titleBaselineY + 3, titleX + titleTotal, titleBaselineY + 3);

      /* grey subtitle */
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(...colors.gray);
      doc.text('Blood Pressure, Pulse & Blood Glucose Summary Report', pageWidth / 2, titleBaselineY + 9, { align: 'center' });

      /* space below title */
      y = 44;

      /* ---- two-column header: patient details + report details ---- */
      const leftColX = margin;
      const rightColX = 110;
      const labelColor = [45, 54, 72];
      const valueColor = [16, 26, 49];
      let leftY = y;
      let rightY = y;

      doc.setTextColor(...colors.black);
      doc.setFontSize(11.5);
      doc.setFont('helvetica', 'bold');
      doc.text('Patient Details', leftColX, leftY);
      leftY += 6;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      const patientFields = [
        ['Name:', name],
        ['DOB:', dob || 'Not provided'],
        ['Age:', ageString],
        ['Gender:', gender],
        ['Phone:', phone],
        ['Email:', email]
      ];
      patientFields.forEach(field => {
        doc.setTextColor(...labelColor);
        doc.setFontSize(9.5);
        doc.setFont('helvetica', 'normal');
        doc.text(field[0], leftColX, leftY);
        doc.setTextColor(...valueColor);
        doc.text(String(field[1]), leftColX + 20, leftY);
        leftY += lineHeight;
      });

      const fromStr = startDateStr;
      const toStr = endDateStr;
      const totalDays = fromDate && toDate
        ? Math.ceil((new Date(toDate) - new Date(fromDate)) / 86400000) + 1
        : days;
      const reportGenerated = formatDateForReport(new Date());

      doc.setTextColor(...colors.black);
      doc.setFontSize(11.5);
      doc.setFont('helvetica', 'bold');
      doc.text('Report Details', rightColX, rightY);
      rightY += 6;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      const reportFields = [
        ['Start Date:', fromStr],
        ['End Date:', toStr],
        ['Reporting Period:', formatDuration(totalDays)],
        ['Report Generated:', reportGenerated],
        ['Total Readings:', String(rows.length)]
      ];
      reportFields.forEach(field => {
        doc.setTextColor(...labelColor);
        doc.setFontSize(9.5);
        doc.setFont('helvetica', 'normal');
        doc.text(field[0], rightColX, rightY);
        doc.setTextColor(...valueColor);
        doc.text(String(field[1]), rightColX + 32, rightY);
        rightY += lineHeight;
      });

      y = Math.max(leftY, rightY) + 10;

      /* ---- SNAPSHOT ---- */
      doc.setTextColor(...colors.black);
      doc.setFontSize(13);
      doc.setFont('helvetica', 'bold');
      doc.text('Snapshot', margin, y);
      y += 7;

      const tierLabelColor = [45, 54, 72];
      const tierValueColor = [16, 26, 49];

      /* BP panel */
      let bpY = y;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(...colors.navy);
      doc.text('Blood Pressure', leftColX, bpY);
      const bpHeaderWidth = doc.getTextWidth('Blood Pressure');
      doc.setDrawColor(...colors.primary);
      doc.setLineWidth(0.6);
      doc.line(leftColX, bpY + 1.5, leftColX + bpHeaderWidth, bpY + 1.5);
      bpY += 6;

      const bpMetrics = [
        ['Average:', `${sys.average ?? '--'}/${dia.average ?? '--'} mmHg`],
        ['Highest:', `${pair(byTop.at(-1))} mmHg`],
        ['Lowest:', `${pair(byTop[0])} mmHg`],
        ['Average Range:', getBPStatus(sys.average, dia.average).label.replace(/[^\w\s()\-]/g, '').trim() || '--'],
        ['Readings Count:', String(sys.count || 0)],
        ['Days Recorded:', recorded(bpRows)]
      ];
      bpMetrics.forEach(metric => {
        doc.setTextColor(...tierLabelColor);
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.text(metric[0], leftColX + 3, bpY);

        const full = String(metric[1]);
        const unitMatch = full.match(/^(.*?)(\s*(?:mmHg|BPM|mg\/dL))$/);
        if (unitMatch) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9);
          doc.setTextColor(...tierValueColor);
          doc.text(unitMatch[1], leftColX + 34, bpY);
          const valW = doc.getTextWidth(unitMatch[1]);
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(...colors.unitGrey);
          doc.text(unitMatch[2], leftColX + 34 + valW, bpY);
        } else {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9);
          doc.setTextColor(...tierValueColor);
          doc.text(full, leftColX + 34, bpY);
        }
        bpY += lineHeight;
      });

      /* Pulse panel */
      let pulseY = y;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(...colors.navy);
      doc.text('Pulse', rightColX, pulseY);
      const pulseHeaderWidth = doc.getTextWidth('Pulse');
      doc.setDrawColor(...colors.primary);
      doc.setLineWidth(0.6);
      doc.line(rightColX, pulseY + 1.5, rightColX + pulseHeaderWidth, pulseY + 1.5);
      pulseY += 6;

      const pulseMetrics = [
        ['Average:', `${pulse.average ?? '--'} BPM`],
        ['Highest:', `${pulse.highest ?? '--'} BPM`],
        ['Lowest:', `${pulse.lowest ?? '--'} BPM`],
        ['Average Range:', getPulseStatus(pulse.average).label.replace(/[^\w\s()\-]/g, '').trim() || '--'],
        ['Readings Count:', String(pulse.count || 0)],
        ['Days Recorded:', recorded(rows.filter(hasPulse))]
      ];
      pulseMetrics.forEach(metric => {
        doc.setTextColor(...tierLabelColor);
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.text(metric[0], rightColX + 3, pulseY);

        const full = String(metric[1]);
        const unitMatch = full.match(/^(.*?)(\s*(?:mmHg|BPM|mg\/dL))$/);
        if (unitMatch) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9);
          doc.setTextColor(...tierValueColor);
          doc.text(unitMatch[1], rightColX + 36, pulseY);
          const valW = doc.getTextWidth(unitMatch[1]);
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(...colors.unitGrey);
          doc.text(unitMatch[2], rightColX + 36 + valW, pulseY);
        } else {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9);
          doc.setTextColor(...tierValueColor);
          doc.text(full, rightColX + 36, pulseY);
        }
        pulseY += lineHeight;
      });

      /* vertical grey divider between BP and Pulse */
      const dividerX = (leftColX + rightColX) / 2 + 30;
      doc.setDrawColor(...colors.lightGray);
      doc.setLineWidth(0.3);
      doc.line(dividerX, y - 6, dividerX, Math.max(bpY, pulseY) - 2);

      y = Math.max(bpY, pulseY) + 8;

      /* ---- GLUCOSE GRID — categories as columns, stats as rows ---- */
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(...colors.navy);
      doc.text('Blood Glucose', leftColX, y);
      const gHeaderWidth = doc.getTextWidth('Blood Glucose');
      doc.setDrawColor(...colors.primary);
      doc.setLineWidth(0.6);
      doc.line(leftColX, y + 1.5, leftColX + gHeaderWidth, y + 1.5);
      y += 6;

      const statColWidth = 34;
      const availWidth = pageWidth - (margin * 2) - statColWidth;
      const catColWidth = availWidth / 5;
      const tableLeft = margin;

      /* header row: category names */
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...tierValueColor);
      GLUCOSE_CATEGORIES.forEach((category, i) => {
        const xPos = tableLeft + statColWidth + (i * catColWidth);
        const label = GLUCOSE_LABELS[category];
        const textWidth = doc.getStringUnitWidth(label) * 9 / doc.internal.scaleFactor;
        const textX = xPos + (catColWidth / 2) - (textWidth / 2);
        doc.text(label, textX, y);
      });
      y += 6;

      /* stat rows */
      const statRows = [
        { label: 'Average:', key: 'average' },
        { label: 'Highest:', key: 'highest' },
        { label: 'Lowest:', key: 'lowest' },
        { label: 'Average Range:', key: 'classification' },
        { label: 'Readings Count:', key: 'count' },
        { label: 'Days Recorded:', key: 'days' }
      ];

      statRows.forEach(row => {
        const rowStartY = y;

        /* row label */
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(...tierLabelColor);
        doc.text(row.label, tableLeft, rowStartY);

        /* one cell per category */
        GLUCOSE_CATEGORIES.forEach((category, i) => {
          const s = glucoseSummary.find(x => x.category === category);
          const xPos = tableLeft + statColWidth + (i * catColWidth);

          if (!s) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9);
            doc.setTextColor(...tierLabelColor);
            const tw = doc.getStringUnitWidth('--') * 9 / doc.internal.scaleFactor;
            doc.text('--', xPos + (catColWidth / 2) - (tw / 2), rowStartY);
            return;
          }

          if (row.key === 'average') {
            const text = formatGlucosePrimary(s.average, 'mg/dL');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9);
            doc.setTextColor(...getGlucoseColor(s.average, category, 'mg/dL'));
            const tw = doc.getStringUnitWidth(text) * 9 / doc.internal.scaleFactor;
            doc.text(text, xPos + (catColWidth / 2) - (tw / 2), rowStartY);
          } else if (row.key === 'highest') {
            const text = formatGlucosePrimary(s.highest, 'mg/dL');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9);
            doc.setTextColor(...tierValueColor);
            const tw = doc.getStringUnitWidth(text) * 9 / doc.internal.scaleFactor;
            doc.text(text, xPos + (catColWidth / 2) - (tw / 2), rowStartY);
          } else if (row.key === 'lowest') {
            const text = formatGlucosePrimary(s.lowest, 'mg/dL');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9);
            doc.setTextColor(...tierValueColor);
            const tw = doc.getStringUnitWidth(text) * 9 / doc.internal.scaleFactor;
            doc.text(text, xPos + (catColWidth / 2) - (tw / 2), rowStartY);
          } else if (row.key === 'classification') {
            const label = getGlucoseStatus(s.average, category, 'mg/dL').label || '--';
            const parts = splitClassification(label);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9);
            doc.setTextColor(...tierValueColor);
            const w1 = doc.getStringUnitWidth(parts.line1) * 9 / doc.internal.scaleFactor;
            doc.text(parts.line1, xPos + (catColWidth / 2) - (w1 / 2), rowStartY);
            if (parts.line2) {
              doc.setFont('helvetica', 'normal');
              doc.setFontSize(8);
              doc.setTextColor(...tierLabelColor);
              const w2 = doc.getStringUnitWidth(parts.line2) * 8 / doc.internal.scaleFactor;
              doc.text(parts.line2, xPos + (catColWidth / 2) - (w2 / 2), rowStartY + 3.5);
            }
          } else if (row.key === 'count') {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9);
            doc.setTextColor(...tierValueColor);
            const text = String(s.count);
            const tw = doc.getStringUnitWidth(text) * 9 / doc.internal.scaleFactor;
            doc.text(text, xPos + (catColWidth / 2) - (tw / 2), rowStartY);
          } else if (row.key === 'days') {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9);
            doc.setTextColor(...tierValueColor);
            const text = recorded(rows.filter(r => r.glucoseCategory === category));
            const tw = doc.getStringUnitWidth(text) * 9 / doc.internal.scaleFactor;
            doc.text(text, xPos + (catColWidth / 2) - (tw / 2), rowStartY);
          }
        });

        /* advance — classification rows are taller because of the second line */
        y += (row.key === 'classification') ? lineHeight + 4 : lineHeight + 0.5;
      });

      y += 8;

      /* ---- CLINICAL READINGS ---- */
      doc.setTextColor(...colors.black);
      doc.setFontSize(13);
      doc.setFont('helvetica', 'bold');
      doc.text('Clinical Readings', margin, y);
      y += 6;

      const tableStartY = y;
      const tableCols = [10, 48, 32, 22, 58];
      const tableHeaders = ['#', 'Date & Time', 'Blood Pressure', 'Pulse', 'Glucose'];
      const totalTableWidth = tableCols.reduce((a, b) => a + b, 0);
      const tableStartX = margin;

      doc.setFillColor(255, 131, 8);
      doc.rect(tableStartX, tableStartY - 2, totalTableWidth, 6, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...colors.navy);
      let headerX = tableStartX;
      tableHeaders.forEach((h, i) => {
        const textWidth = doc.getStringUnitWidth(h) * 8.5 / doc.internal.scaleFactor;
        const textX = headerX + (tableCols[i] / 2) - (textWidth / 2);
        doc.text(h, textX, tableStartY + 2);
        headerX += tableCols[i];
      });

      let tableY = tableStartY + 6;
      const shown = rows;

      shown.forEach((r, i) => {
        const d = new Date(r.timestamp);
        const rowY = tableY + (i * 6.5);

        doc.setDrawColor(...colors.borderGray);
        doc.setLineWidth(0.2);

        let x = tableStartX;
        tableCols.forEach(colWidth => {
          doc.rect(x, rowY - 2, colWidth, 6.5, 'S');
          x += colWidth;
        });

        const centerText = (text, colIndex, color, font, style, size) => {
          doc.setFont(font || 'helvetica', style || 'normal');
          doc.setFontSize(size || 8);
          doc.setTextColor(...(color || colors.navy));
          const str = String(text);
          const textWidth = doc.getStringUnitWidth(str) * (size || 8) / doc.internal.scaleFactor;
          const xPos = tableStartX + tableCols.slice(0, colIndex).reduce((a, b) => a + b, 0);
          const textX = xPos + (tableCols[colIndex] / 2) - (textWidth / 2);
          doc.text(str, textX, rowY + 2.2);
        };

        centerText(String(i + 1), 0, colors.gray, 'helvetica', 'normal', 8);
        centerText(formatDateForReport(d), 1, colors.navy, 'helvetica', 'normal', 8);

        /* Blood Pressure */
        centerText(hasBP(r) ? `${r.sys}/${r.dia}` : '--', 2, getStatusColor(r.sys, r.dia), 'helvetica', 'bold', 8.5);

        /* Pulse */
        centerText(hasPulse(r) ? String(r.pulse) : '--', 3, getPulseColor(r.pulse), 'helvetica', 'bold', 8.5);

        /* Glucose — value bold, tag semibold smaller */
        if (hasGlucose(r)) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8.5);
          const valText = formatGlucosePrimary(r.glucoseValue, r.glucoseUnit);
          const tagText = ` (${GLUCOSE_LABELS[r.glucoseCategory]})`;
          const color = getGlucoseColor(r.glucoseValue, r.glucoseCategory, r.glucoseUnit);
          doc.setTextColor(...color);
          const valWidth = doc.getStringUnitWidth(valText) * 8.5 / doc.internal.scaleFactor;
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.5);
          const tagWidth = doc.getStringUnitWidth(tagText) * 7.5 / doc.internal.scaleFactor;
          const totalWidth = valWidth + tagWidth;
          const cellX = tableStartX + tableCols.slice(0, 4).reduce((a, b) => a + b, 0);
          const textX = cellX + (tableCols[4] / 2) - (totalWidth / 2);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8.5);
          doc.setTextColor(...color);
          doc.text(valText, textX, rowY + 2.2);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.5);
          doc.text(tagText, textX + valWidth, rowY + 2.2);
        } else {
          centerText('--', 4, colors.gray, 'helvetica', 'normal', 8);
        }
      });

      let finalY = tableY + (shown.length * 6.5) + 12;

      /* ---- FOOTER — 3 lines of space then footer, then page ends ---- */
      doc.setDrawColor(...colors.lightGray);
      doc.setLineWidth(0.3);
      doc.line(margin, finalY - 4, pageWidth - margin, finalY - 4);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...colors.gray);
      doc.text('Developed & Maintained by', pageWidth / 2, finalY, { align: 'center' });

      /* Jeweller names, clickable with dotted underline */
      finalY += 5;
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...colors.navy);

      const whiteMoon = 'WhiteMoon Jeweller';
      const separator = '  |  ';
      const asad = 'Asad Jewellers, Okara';
      const wmWidth = doc.getTextWidth(whiteMoon);
      const sepWidth = doc.getTextWidth(separator);
      const asadWidth = doc.getTextWidth(asad);
      const totalJW = wmWidth + sepWidth + asadWidth;
      const jwStartX = (pageWidth - totalJW) / 2;

      doc.text(whiteMoon, jwStartX, finalY);
      doc.link(jwStartX, finalY - 3, wmWidth, 5, { url: 'https://share.google/bWfGrw0Q622ZebL1s' });
      doc.setDrawColor(...colors.primary);
      doc.setLineDashPattern([0.3, 0.6], 0);
      doc.line(jwStartX, finalY + 0.8, jwStartX + wmWidth, finalY + 0.8);
      doc.setLineDashPattern([], 0);

      doc.setTextColor(...colors.gray);
      doc.text(separator, jwStartX + wmWidth, finalY);

      doc.setTextColor(...colors.navy);
      doc.text(asad, jwStartX + wmWidth + sepWidth, finalY);
      doc.link(jwStartX + wmWidth + sepWidth, finalY - 3, asadWidth, 5, { url: 'https://share.google/jHB4SvgAeMeM0FXPk' });
      doc.setDrawColor(...colors.primary);
      doc.setLineDashPattern([0.3, 0.6], 0);
      doc.line(jwStartX + wmWidth + sepWidth, finalY + 0.8, jwStartX + wmWidth + sepWidth + asadWidth, finalY + 0.8);
      doc.setLineDashPattern([], 0);

      /* Contact row — WhatsApp + Email icons + clickable text.
         Both are small PNG files in the app folder. */
      finalY += 8;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);

      const WA_ICON = await loadImage('whatsapp_icon.png'), EM_ICON = await loadImage('email_icon.png');

      const waText = '+92 311 0177836';
      const emailText = 'myhealthjournalapp@gmail.com';
      const contactSep = '|';
      const iconSize = 3.6;
      const iconGap = 1.4;
      const sepGap = 3.5;

      doc.setFontSize(8.5);
      const waTextWidth = doc.getTextWidth(waText);
      const emailTextWidth = doc.getTextWidth(emailText);
      const contactSepWidth = doc.getTextWidth(contactSep);

const totalWidth =
  iconSize + iconGap + waTextWidth +
  sepGap + contactSepWidth + sepGap +
  iconSize + iconGap + emailTextWidth;
  
      let cX = (pageWidth - totalWidth) / 2;

      try {
        if (WA_ICON) doc.addImage(WA_ICON, 'PNG', cX, finalY - 3, iconSize, iconSize);
      } catch (e) { console.error('WA icon:', e); }
      cX += iconSize + iconGap;

      doc.setTextColor(...colors.gray);
      doc.text(waText, cX, finalY);
      doc.link(cX, finalY - 3, waTextWidth, 5, { url: 'https://wa.me/923110177836' });
      cX += waTextWidth;

      cX += sepGap;
      doc.setTextColor(...colors.gray);
      doc.text(contactSep, cX, finalY);
      cX += contactSepWidth + sepGap;

      try {
        if (EM_ICON) doc.addImage(EM_ICON, 'PNG', cX, finalY - 3, iconSize, iconSize);
      } catch (e) { console.error('Email icon:', e); }
      cX += iconSize + iconGap;

      doc.setTextColor(...colors.gray);
      doc.text(emailText, cX, finalY);
      doc.link(cX, finalY - 3, emailTextWidth, 5, { url: 'mailto:myhealthjournalapp@gmail.com' });

      return doc.output('blob');
  };
})();
