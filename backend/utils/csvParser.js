const { parse } = require('csv-parse/sync');

const IGNORED_COLUMNS = new Set(['id', 'defects', 'problems', 'defective', 'bug', 'label', 'class']);

function parseMetricsCsv(csvText) {
  const records = parse(csvText, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });

  if (!records.length) {
    const err = new Error('Uploaded CSV file contains no data rows.');
    err.statusCode = 400;
    throw err;
  }

  return records.map((row, index) => {
    const cleaned = {};
    for (const [key, val] of Object.entries(row)) {
      const lower = key.trim().toLowerCase();
      if (IGNORED_COLUMNS.has(lower)) continue;
      const num = Number(val);
      if (val === '' || val === null || val === undefined || Number.isNaN(num) || !Number.isFinite(num)) {
        const err = new Error(`CSV row ${index + 1} has non-numeric or empty value for column '${key}'.`);
        err.statusCode = 400;
        throw err;
      }
      cleaned[key.trim()] = num;
    }
    return cleaned;
  });
}

module.exports = { parseMetricsCsv };
