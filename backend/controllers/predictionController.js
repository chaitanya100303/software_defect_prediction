const fs = require('fs');
const path = require('path');
const Prediction = require('../models/Prediction');
const Report = require('../models/Report');
const mlService = require('../services/mlService');
const { parseMetricsCsv } = require('../utils/csvParser');

async function persistPrediction({
  userId,
  filename,
  fileType,
  fileSizeBytes,
  mlResult,
  sourceCode = null,
  lineRiskAnalysis = null,
}) {
  const configStr = `${mlResult.datasetLabel} / ${mlResult.modelName} / ${mlResult.imbalanceStrategy} (${mlResult.thresholdRule})`;
  return Prediction.create({
    userId,
    filename,
    fileType,
    fileSizeBytes: fileSizeBytes || 0,
    datasetOrModelConfiguration: configStr,
    dataset: mlResult.dataset,
    extractedMetrics: mlResult.extractedMetrics,
    predictedClass: mlResult.predictedClass,
    rawProbability: mlResult.rawProbability,
    calibratedRisk: mlResult.calibratedRisk,
    predictionConfidence: mlResult.predictionConfidence,
    decisionThreshold: mlResult.decisionThreshold,
    thresholdRule: mlResult.thresholdRule,
    riskDensityPerLoc: mlResult.riskDensityPerLoc,
    modelName: mlResult.modelName,
    imbalanceStrategy: mlResult.imbalanceStrategy,
    shapExplanation: mlResult.shapExplanation,
    whatIfResults: mlResult.whatIfResults || [],
    sourceCode,
    lineRiskAnalysis,
  });
}

const EXT_TO_LANGUAGE = {
  '.py': 'python',
  '.c': 'c',
  '.h': 'c',
  '.cpp': 'cpp',
  '.cc': 'cpp',
  '.cxx': 'cpp',
  '.hpp': 'cpp',
  '.java': 'java',
  '.js': 'javascript',
  '.jsx': 'javascript',
  '.ts': 'javascript',
  '.tsx': 'javascript',
};

async function uploadAndPredict(req, res, next) {
  const tempPath = req.file?.path;
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded. Attach a supported source file or .csv metrics file.' });
    }

    const {
      dataset = 'kc2',
      modelName,
      strategy,
      thresholdRule = 'recommended',
      language = '',
      csvRowIndex = '0',
      batchMode = 'false',
    } = req.body;

    const ext = path.extname(req.file.originalname || '').toLowerCase();
    const content = await fs.promises.readFile(tempPath, 'utf8');

    const detectedLang = EXT_TO_LANGUAGE[ext];
    if (detectedLang) {
      const requestedLang = String(language || '').toLowerCase().trim();
      if (requestedLang && requestedLang !== detectedLang) {
        return res.status(400).json({
          message: `Selected language '${language}' does not match uploaded ${ext} file (detected ${detectedLang}).`,
        });
      }
      const extracted = await mlService.extractSourceMetrics({
        filename: req.file.originalname,
        sourceCode: content,
        language: detectedLang,
      });
      const mlResult = await mlService.runPrediction({
        metrics: extracted.metrics,
        dataset,
        modelName: modelName || null,
        strategy: strategy || null,
        thresholdRule,
      });
      const positiveShapMetrics = (mlResult.shapExplanation?.features || [])
        .filter((f) => f.shapValue > 0)
        .map((f) => f.feature);
      const lineRiskAnalysis = await mlService.analyzeSourceLines({
        language: detectedLang,
        sourceCode: content,
        positiveShapMetrics,
      });
      const saved = await persistPrediction({
        userId: req.user._id,
        filename: req.file.originalname,
        fileType: detectedLang,
        fileSizeBytes: req.file.size,
        mlResult,
        sourceCode: content,
        lineRiskAnalysis,
      });
      return res.status(201).json({ prediction: saved, mlResult });
    }

    if (ext === '.csv') {
      const rows = parseMetricsCsv(content);
      if (String(batchMode) === 'true' && rows.length > 1) {
        const batch = await mlService.runBatchPrediction({
          rows: rows.slice(0, 50),
          dataset,
          modelName: modelName || null,
          strategy: strategy || null,
          thresholdRule,
        });
        const primary = batch.results[0];
        const saved = await persistPrediction({
          userId: req.user._id,
          filename: `${req.file.originalname} (Module #1 of ${batch.count})`,
          fileType: 'csv',
          fileSizeBytes: req.file.size,
          mlResult: primary,
        });
        return res.status(201).json({ prediction: saved, mlResult: primary, batch });
      }

      const idx = Math.max(0, Math.min(rows.length - 1, Number.parseInt(csvRowIndex, 10) || 0));
      const mlResult = await mlService.runPrediction({
        metrics: rows[idx],
        dataset,
        modelName: modelName || null,
        strategy: strategy || null,
        thresholdRule,
      });
      const saved = await persistPrediction({
        userId: req.user._id,
        filename: rows.length > 1 ? `${req.file.originalname} (Row ${idx + 1})` : req.file.originalname,
        fileType: 'csv',
        fileSizeBytes: req.file.size,
        mlResult,
      });
      return res.status(201).json({ prediction: saved, mlResult, totalCsvRows: rows.length });
    }

    return res.status(400).json({ message: 'Unsupported file type.' });
  } catch (err) {
    next(err);
  } finally {
    if (tempPath) {
      fs.promises.unlink(tempPath).catch(() => {});
    }
  }
}

async function manualPredict(req, res, next) {
  try {
    const {
      filename = 'manual-module-input',
      metrics,
      dataset = 'kc2',
      modelName,
      strategy,
      thresholdRule = 'recommended',
    } = req.body;

    if (!metrics || typeof metrics !== 'object') {
      return res.status(400).json({ message: 'Static code metrics object is required.' });
    }

    const mlResult = await mlService.runPrediction({
      metrics,
      dataset,
      modelName: modelName || null,
      strategy: strategy || null,
      thresholdRule,
    });

    const saved = await persistPrediction({
      userId: req.user._id,
      filename: String(filename).trim() || 'manual-module-input',
      fileType: 'manual',
      fileSizeBytes: 0,
      mlResult,
    });

    res.status(201).json({ prediction: saved, mlResult });
  } catch (err) {
    next(err);
  }
}

async function listPredictions(req, res, next) {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
    const { search = '', predictedClass = '', dataset = '', modelName = '' } = req.query;

    const filter = { userId: req.user._id };
    if (search.trim()) {
      filter.filename = { $regex: search.trim(), $options: 'i' };
    }
    if (predictedClass) filter.predictedClass = predictedClass;
    if (dataset) filter.dataset = dataset.toLowerCase();
    if (modelName) filter.modelName = modelName;

    const [items, total, statsAgg] = await Promise.all([
      Prediction.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Prediction.countDocuments(filter),
      Prediction.aggregate([
        { $match: { userId: req.user._id } },
        {
          $group: {
            _id: null,
            totalAnalyzed: { $sum: 1 },
            defectiveCount: {
              $sum: { $cond: [{ $eq: ['$predictedClass', 'Defective'] }, 1, 0] },
            },
            nonDefectiveCount: {
              $sum: { $cond: [{ $eq: ['$predictedClass', 'Non-Defective'] }, 1, 0] },
            },
            avgCalibratedRisk: { $avg: '$calibratedRisk' },
          },
        },
      ]),
    ]);

    const summary = statsAgg[0] || {
      totalAnalyzed: 0,
      defectiveCount: 0,
      nonDefectiveCount: 0,
      avgCalibratedRisk: 0,
    };

    res.json({
      items,
      pagination: {
        page,
        limit,
        total,
        pages: Math.max(1, Math.ceil(total / limit)),
      },
      summary: {
        totalAnalyzed: summary.totalAnalyzed,
        defectiveCount: summary.defectiveCount,
        nonDefectiveCount: summary.nonDefectiveCount,
        avgCalibratedRisk: Number((summary.avgCalibratedRisk || 0).toFixed(4)),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getPredictionById(req, res, next) {
  try {
    const prediction = await Prediction.findOne({ _id: req.params.id, userId: req.user._id }).lean();
    if (!prediction) {
      return res.status(404).json({ message: 'Prediction record not found.' });
    }
    res.json({ prediction });
  } catch (err) {
    next(err);
  }
}

async function deletePrediction(req, res, next) {
  try {
    const deleted = await Prediction.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!deleted) {
      return res.status(404).json({ message: 'Prediction record not found.' });
    }
    await Report.deleteMany({ predictionId: deleted._id, userId: req.user._id });
    res.json({ message: 'Prediction deleted successfully.' });
  } catch (err) {
    next(err);
  }
}

async function whatIfSimulate(req, res, next) {
  try {
    const prediction = await Prediction.findOne({ _id: req.params.id, userId: req.user._id }).lean();
    if (!prediction) {
      return res.status(404).json({ message: 'Prediction record not found.' });
    }
    const { overrides } = req.body;
    if (!overrides || typeof overrides !== 'object') {
      return res.status(400).json({ message: 'Metric overrides object is required.' });
    }
    const result = await mlService.runWhatIf({
      metrics: prediction.extractedMetrics,
      overrides,
      dataset: prediction.dataset,
      modelName: prediction.modelName,
      strategy: prediction.imbalanceStrategy,
      decisionThreshold: prediction.decisionThreshold,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  uploadAndPredict,
  manualPredict,
  listPredictions,
  getPredictionById,
  deletePrediction,
  whatIfSimulate,
};
