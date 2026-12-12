const fs = require('fs');
const os = require('os');
const path = require('path');
const PDFDocument = require('pdfkit');

const defaultReportsDir = process.env.VERCEL
  ? path.join(os.tmpdir(), 'defectlens', 'reports')
  : path.join(__dirname, '..', 'storage', 'reports');
const reportsDir = path.resolve(process.env.REPORTS_DIR || defaultReportsDir);
fs.mkdirSync(reportsDir, { recursive: true });

const SYNTAX_KEYWORDS = new Set([
  'if', 'else', 'elif', 'for', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue',
  'return', 'try', 'catch', 'except', 'finally', 'throw', 'raise', 'throws', 'def', 'class',
  'struct', 'enum', 'interface', 'extends', 'implements', 'public', 'private', 'protected',
  'static', 'final', 'const', 'void', 'int', 'float', 'double', 'char', 'boolean', 'bool',
  'long', 'short', 'import', 'from', 'as', 'package', 'include', 'new', 'delete', 'true',
  'false', 'null', 'None', 'True', 'False', 'and', 'or', 'not', 'in', 'is', 'with', 'yield',
  'lambda', 'async', 'await', 'function', 'let', 'var', 'export', 'namespace', 'using',
]);

function resolveRiskBand(risk, bands = []) {
  const sorted = [...bands].sort((a, b) => a.maxRisk - b.maxRisk);
  for (const b of sorted) {
    if (risk <= b.maxRisk) return b.name;
  }
  return 'High';
}

function tokenizeLineForPdf(lineText, fileType) {
  if (!lineText) return [{ text: ' ', color: '#0F172A', font: 'Courier' }];
  const tokens = [];
  const isPython = fileType === 'python';
  const commentPattern = isPython ? '#.*$' : '\\/\\/.*$|\\/\\*.*?\\*\\/';
  const master = new RegExp(
    `(${commentPattern})|("(?:\\\\.|[^"\\\\])*"|'(?:\\\\.|[^'\\\\])*')|\\b(0x[0-9a-fA-F]+|\\d+(?:\\.\\d+)?)\\b|\\b([A-Za-z_$][A-Za-z0-9_$]*)\\b`,
    'g'
  );

  let lastIdx = 0;
  let match;
  while ((match = master.exec(lineText)) !== null) {
    if (match.index > lastIdx) {
      tokens.push({ text: lineText.slice(lastIdx, match.index), color: '#334155', font: 'Courier' });
    }
    if (match[1]) {
      tokens.push({ text: match[1], color: '#64748B', font: 'Courier-Oblique' });
    } else if (match[2]) {
      tokens.push({ text: match[2], color: '#047857', font: 'Courier' });
    } else if (match[3]) {
      tokens.push({ text: match[3], color: '#7C3AED', font: 'Courier' });
    } else if (match[4]) {
      const word = match[4];
      if (SYNTAX_KEYWORDS.has(word)) {
        tokens.push({ text: word, color: '#1D4ED8', font: 'Courier-Bold' });
      } else {
        tokens.push({ text: word, color: '#0F172A', font: 'Courier' });
      }
    }
    lastIdx = master.lastIndex;
  }
  if (lastIdx < lineText.length) {
    tokens.push({ text: lineText.slice(lastIdx), color: '#334155', font: 'Courier' });
  }
  return tokens.length ? tokens : [{ text: ' ', color: '#0F172A', font: 'Courier' }];
}

function wrapTokenizedLine(spans, maxChars) {
  const wrappedRows = [[]];
  let currentLen = 0;

  for (const span of spans) {
    let remaining = span.text;
    while (remaining.length > 0) {
      const spaceLeft = maxChars - currentLen;
      if (spaceLeft <= 0) {
        wrappedRows.push([]);
        currentLen = 0;
        continue;
      }
      const chunk = remaining.slice(0, spaceLeft);
      wrappedRows[wrappedRows.length - 1].push({ ...span, text: chunk });
      currentLen += chunk.length;
      remaining = remaining.slice(spaceLeft);
      if (remaining.length > 0) {
        wrappedRows.push([]);
        currentLen = 0;
      }
    }
  }
  return wrappedRows;
}

function ensureSpace(doc, neededHeight) {
  const bottomLimit = doc.page.height - doc.page.margins.bottom;
  if (doc.y + neededHeight > bottomLimit) {
    doc.addPage();
    return true;
  }
  return false;
}

function renderSourceCodeSection(doc, prediction, sectionNumber) {
  const navy = '#0F172A';
  const slate = '#475569';
  const leftX = 48;
  const fullWidth = 499;
  const gutterWidth = 32;
  const codeX = leftX + gutterWidth + 8;
  const codeWidth = fullWidth - gutterWidth - 14;
  const codeFontSize = 7.6;
  const lineStep = 10.5;

  doc.font('Courier').fontSize(codeFontSize);
  const charWidth = doc.widthOfString('M');
  const maxChars = Math.max(40, Math.floor(codeWidth / charWidth));

  ensureSpace(doc, 120);
  doc.fontSize(13).font('Helvetica-Bold').fillColor(navy).text(`${sectionNumber}. Source Code Analysis & Risk Localization`, leftX);
  doc.moveDown(0.3);

  const analysis = prediction.lineRiskAnalysis || {};
  const disclaimer =
    analysis.disclaimer ||
    'The trained ML models predict defects at the module level using static software metrics, and SHAP explains module-level contributions. Highlighted lines are deterministic heuristic risk indicators (McCabe/Halstead constructs), not exact line-level defect probabilities.';

  // Method & Disclaimer Box
  doc.font('Helvetica-Oblique').fontSize(8.2);
  const discHeight = doc.heightOfString(disclaimer, { width: fullWidth - 16 });
  const boxY = doc.y;
  doc.save();
  doc.roundedRect(leftX, boxY, fullWidth, discHeight + 12, 4).fillAndStroke('#EFF6FF', '#BFDBFE');
  doc.restore();
  doc.fillColor('#1E3A8A').text(disclaimer, leftX + 8, boxY + 6, { width: fullWidth - 16 });
  doc.y = boxY + discHeight + 18;
  doc.x = leftX;

  // Summary & Color Legend
  const summary = analysis.summary || {};
  const rawLines = prediction.sourceCode.replace(/\r\n/g, '\n').split('\n');
  const totalLines = summary.totalLines ?? rawLines.length;
  const highCount = summary.highRiskLines ?? 0;
  const medCount = summary.mediumRiskLines ?? 0;
  const normCount = summary.normalLines ?? Math.max(0, totalLines - highCount - medCount);

  doc.font('Helvetica').fontSize(8.5).fillColor(slate).text(
    `File: ${prediction.filename} (${prediction.fileType.toUpperCase()})  |  Total Lines: ${totalLines}  |  High-Risk Indicators: ${highCount}  |  Medium-Risk Indicators: ${medCount}  |  Normal: ${normCount}`,
    leftX
  );
  doc.moveDown(0.35);

  const legendY = doc.y;
  const drawSwatch = (x, fill, stroke, label) => {
    doc.save();
    doc.rect(x, legendY + 1, 10, 10).fillAndStroke(fill, stroke);
    doc.restore();
    doc.font('Helvetica').fontSize(8).fillColor(navy).text(label, x + 14, legendY + 1, { lineBreak: false });
  };
  drawSwatch(leftX, '#FEE2E2', '#DC2626', 'Red: High-risk heuristic indicator');
  drawSwatch(leftX + 165, '#FFEDD5', '#EA580C', 'Orange: Medium-risk heuristic indicator');
  drawSwatch(leftX + 345, '#FFFFFF', '#CBD5E1', 'Normal: Other lines');
  doc.y = legendY + 18;
  doc.x = leftX;

  const highlightMap = new Map();
  for (const item of analysis.highlightedLines || []) {
    highlightMap.set(item.lineNumber, item);
  }

  const drawCodeHeader = (continued = false) => {
    if (continued) {
      doc.font('Helvetica-Bold').fontSize(9.5).fillColor(navy).text(
        `${sectionNumber}. Source Code Analysis & Risk Localization (continued)`,
        leftX,
        doc.y,
        { lineBreak: false }
      );
      doc.y += 14;
    }
    const hdrY = doc.y;
    doc.save();
    doc.rect(leftX, hdrY, fullWidth, 16).fill('#E2E8F0');
    doc.restore();
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#334155');
    doc.text('LN', leftX + 2, hdrY + 4, { width: gutterWidth - 4, align: 'right', lineBreak: false });
    doc.text('SOURCE CODE & HEURISTIC RISK INDICATORS', codeX, hdrY + 4, { lineBreak: false });
    doc.y = hdrY + 17;
    doc.x = leftX;
  };

  drawCodeHeader(false);

  for (let idx = 0; idx < rawLines.length; idx++) {
    const lineNo = idx + 1;
    const displayText = rawLines[idx].replace(/\t/g, '    ');
    const hl = highlightMap.get(lineNo);

    const spans = tokenizeLineForPdf(displayText, prediction.fileType);
    const wrappedRows = wrapTokenizedLine(spans, maxChars);
    const codeHeight = wrappedRows.length * lineStep;

    let noteText = '';
    let noteHeight = 0;
    if (hl) {
      const prefix = hl.level === 'high' ? 'Heuristic [HIGH]: ' : 'Heuristic [MEDIUM]: ';
      noteText = `${prefix}${hl.reason}`;
      doc.font('Helvetica-Oblique').fontSize(6.9);
      noteHeight = doc.heightOfString(noteText, { width: codeWidth - 4 });
    }

    const rowHeight = codeHeight + 4 + (noteText ? noteHeight + 3 : 0);

    if (ensureSpace(doc, rowHeight + 4)) {
      drawCodeHeader(true);
    }

    const rowY = doc.y;

    // Background + left accent bar
    doc.save();
    if (hl?.level === 'high') {
      doc.rect(leftX, rowY, fullWidth, rowHeight).fill('#FEE2E2');
      doc.rect(leftX, rowY, 3, rowHeight).fill('#DC2626');
    } else if (hl?.level === 'medium') {
      doc.rect(leftX, rowY, fullWidth, rowHeight).fill('#FFEDD5');
      doc.rect(leftX, rowY, 3, rowHeight).fill('#EA580C');
    } else {
      doc.rect(leftX, rowY, fullWidth, rowHeight).fill(idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC');
      doc.rect(leftX, rowY, 1.5, rowHeight).fill('#E2E8F0');
    }
    doc.restore();

    // Line number
    doc.font('Courier').fontSize(7.2).fillColor('#64748B').text(String(lineNo), leftX + 2, rowY + 2.5, {
      width: gutterWidth - 4,
      align: 'right',
      lineBreak: false,
    });

    // Syntax-highlighted monospace rendering at exact coordinates
    wrappedRows.forEach((rowSpans, rIdx) => {
      let curX = codeX;
      const curY = rowY + 2 + rIdx * lineStep;
      for (const span of rowSpans) {
        doc.font(span.font).fontSize(codeFontSize).fillColor(span.color).text(span.text, curX, curY, {
          lineBreak: false,
        });
        curX += span.text.length * charWidth;
      }
    });

    // Heuristic explanation directly below highlighted code line
    if (noteText) {
      const noteColor = hl.level === 'high' ? '#991B1B' : '#9A3412';
      doc.font('Helvetica-Oblique').fontSize(6.9).fillColor(noteColor).text(noteText, codeX, rowY + codeHeight + 3, {
        width: codeWidth - 4,
      });
    }

    doc.y = rowY + rowHeight;
    doc.x = leftX;
  }

  doc.y += 12;
  doc.x = leftX;
}

function generatePredictionPdf(prediction, user) {
  return new Promise((resolve, reject) => {
    const safeFile = prediction.filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const reportFilename = `DefectLens-${safeFile}-${prediction._id}.pdf`;
    const reportPath = path.join(reportsDir, reportFilename);

    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const stream = fs.createWriteStream(reportPath);
    doc.pipe(stream);

    const navy = '#0F172A';
    const slate = '#475569';
    const accent = prediction.predictedClass === 'Defective' ? '#BE123C' : '#047857';

    // Header
    doc.fillColor(navy).fontSize(20).font('Helvetica-Bold').text('DefectLens Prediction Report');
    doc.fontSize(9.5).font('Helvetica').fillColor(slate).text(
      `Generated on ${new Date().toISOString().replace('T', ' ').slice(0, 19)} UTC  |  Analyst: ${user.name} (${user.email})`
    );
    doc.moveDown(0.75);
    doc.moveTo(48, doc.y).lineTo(547, doc.y).strokeColor('#CBD5E1').stroke();
    doc.moveDown(0.75);

    // 1. Module & Prediction Summary
    const riskPct = (prediction.calibratedRisk * 100).toFixed(2);
    const confPct = (prediction.predictionConfidence * 100).toFixed(2);
    const bandName = resolveRiskBand(prediction.calibratedRisk, user.riskBands);

    doc.fontSize(13).font('Helvetica-Bold').fillColor(navy).text('1. Module & Prediction Summary');
    doc.moveDown(0.4);
    doc.fontSize(10).font('Helvetica');
    const metaRows = [
      ['Module / Filename', `${prediction.filename} (${prediction.fileType})`],
      ['Dataset / Model Configuration', `${prediction.dataset.toUpperCase()} — ${prediction.modelName} (${prediction.imbalanceStrategy})`],
      ['Predicted Class', prediction.predictedClass],
      ['Calibrated Defect Risk', `${riskPct}% (Configurable UI Band: ${bandName})`],
      ['Prediction Confidence', `${confPct}% (Decision Margin vs Threshold ${prediction.decisionThreshold})`],
      ['Raw Model Probability', `${(prediction.rawProbability * 100).toFixed(2)}% (Threshold: ${prediction.decisionThreshold}, Rule: ${prediction.thresholdRule})`],
      ['Effort-Aware Risk Density', `${(prediction.riskDensityPerLoc * 1000).toFixed(4)} risk per 1,000 LOC`],
    ];
    for (const [k, v] of metaRows) {
      doc.font('Helvetica-Bold').fillColor(navy).text(`${k}: `, { continued: true });
      doc.font('Helvetica').fillColor(k === 'Predicted Class' ? accent : slate).text(v);
    }
    doc.moveDown(0.45);
    doc.fontSize(8.5).fillColor(slate).text(
      'Note: Risk band labels (Low/Moderate/High) reflect user-configurable presentation thresholds and are not scientifically validated industrial cutoffs.',
      { oblique: true }
    );
    doc.moveDown(0.8);

    // 2. Source Code Analysis & Risk Localization (after summary, before SHAP)
    let sec = 2;
    if (prediction.sourceCode) {
      renderSourceCodeSection(doc, prediction, sec);
      sec += 1;
    }

    // 3. Explainable AI (SHAP) Summary
    ensureSpace(doc, 90);
    doc.fontSize(13).font('Helvetica-Bold').fillColor(navy).text(`${sec}. Explainable AI (SHAP) Summary`, 48, doc.y);
    sec += 1;
    doc.moveDown(0.35);
    doc.fontSize(10).font('Helvetica').fillColor(slate).text(
      prediction.shapExplanation?.plainLanguageSummary || 'No summary available.',
      48,
      doc.y,
      { width: 499 }
    );
    doc.moveDown(0.75);

    // 4. Top 5 Influential Metrics
    ensureSpace(doc, 110);
    doc.fontSize(13).font('Helvetica-Bold').fillColor(navy).text(`${sec}. Top 5 Influential Static Code Metrics`, 48, doc.y);
    sec += 1;
    doc.moveDown(0.4);
    const topFive = prediction.shapExplanation?.topFive || [];
    for (const item of topFive) {
      ensureSpace(doc, 24);
      const sign = item.shapValue >= 0 ? '+' : '';
      const pct = Math.round((item.percentile || 0) * 100);
      doc.fontSize(9.5).font('Helvetica-Bold').fillColor(navy).text(`• ${item.label} (${item.feature})`, 48, doc.y, { continued: true });
      doc.font('Helvetica').fillColor(slate).text(
        ` — Value: ${item.value} (${pct}th pct, clean median ${item.cleanMedian}) | SHAP: ${sign}${item.shapValue}`,
        { width: 499 }
      );
    }
    doc.moveDown(0.75);

    // 5. What-If Counterfactuals
    ensureSpace(doc, 70);
    doc.fontSize(13).font('Helvetica-Bold').fillColor(navy).text(`${sec}. What-If Counterfactual Analysis`, 48, doc.y);
    sec += 1;
    doc.moveDown(0.35);
    const whatIf = prediction.whatIfResults || [];
    if (whatIf.length === 0) {
      doc.fontSize(9.5).font('Helvetica').fillColor(slate).text(
        'No single-metric positive risk drivers exceeded the non-defective training median.',
        48,
        doc.y,
        { width: 499 }
      );
    } else {
      for (const wi of whatIf) {
        ensureSpace(doc, 26);
        doc.fontSize(9.5).font('Helvetica').fillColor(slate).text(
          `• Reducing ${wi.label} (${wi.feature}) from ${wi.currentValue} to clean median ${wi.targetValue} changes calibrated risk from ${(wi.currentCalibratedRisk * 100).toFixed(1)}% to ${(wi.newCalibratedRisk * 100).toFixed(1)}% (${wi.newPredictedClass}).`,
          48,
          doc.y,
          { width: 499 }
        );
      }
    }
    doc.moveDown(0.75);

    // 6. Actionable Risk-Reduction Suggestions
    ensureSpace(doc, 70);
    doc.fontSize(13).font('Helvetica-Bold').fillColor(navy).text(`${sec}. Actionable Risk-Reduction Suggestions`, 48, doc.y);
    doc.moveDown(0.35);
    const suggestions = prediction.shapExplanation?.suggestions || [];
    for (const s of suggestions) {
      ensureSpace(doc, 28);
      doc.fontSize(9.5).font('Helvetica').fillColor(slate).text(`• ${s}`, 48, doc.y, { width: 499 });
    }

    doc.moveDown(1);
    ensureSpace(doc, 28);
    doc.fontSize(8.5).fillColor('#64748B').text(
      'Disclaimer: SHAP explanations describe how the trained DefectLens model weighed static code metrics and do not prove causal defect generation.',
      48,
      doc.y,
      { oblique: true, width: 499 }
    );

    doc.end();
    stream.on('finish', () => resolve({ reportPath, reportFilename }));
    stream.on('error', reject);
  });
}

module.exports = { generatePredictionPdf, reportsDir };
