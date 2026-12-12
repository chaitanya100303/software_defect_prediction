const fs = require('fs');
const Prediction = require('../models/Prediction');
const Report = require('../models/Report');
const { generatePredictionPdf } = require('../services/pdfService');

async function listReports(req, res, next) {
  try {
    const reports = await Report.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json({ reports });
  } catch (err) {
    next(err);
  }
}

async function generateOrFetchReport(req, res, next) {
  try {
    const { predictionId } = req.params;
    const prediction = await Prediction.findOne({ _id: predictionId, userId: req.user._id }).lean();
    if (!prediction) {
      return res.status(404).json({ message: 'Prediction record not found.' });
    }

    let report = await Report.findOne({ predictionId: prediction._id, userId: req.user._id });
    if (!report || !fs.existsSync(report.reportPath)) {
      const { reportPath, reportFilename } = await generatePredictionPdf(prediction, req.user);
      if (report) {
        report.reportPath = reportPath;
        report.reportFilename = reportFilename;
        await report.save();
      } else {
        report = await Report.create({
          userId: req.user._id,
          predictionId: prediction._id,
          reportPath,
          reportFilename,
          summary: {
            filename: prediction.filename,
            predictedClass: prediction.predictedClass,
            calibratedRisk: prediction.calibratedRisk,
            modelName: prediction.modelName,
            dataset: prediction.dataset,
            imbalanceStrategy: prediction.imbalanceStrategy,
          },
        });
      }
    }

    res.status(201).json({ report });
  } catch (err) {
    next(err);
  }
}

async function downloadReport(req, res, next) {
  try {
    const id = req.params.id;
    let report = await Report.findOne({ _id: id, userId: req.user._id });
    let prediction = null;

    if (!report) {
      prediction = await Prediction.findOne({ _id: id, userId: req.user._id }).lean();
      if (!prediction) {
        return res.status(404).json({ message: 'Report or prediction not found.' });
      }
      report = await Report.findOne({ predictionId: prediction._id, userId: req.user._id });
    }

    if (!report || !fs.existsSync(report.reportPath)) {
      if (!prediction) {
        prediction = await Prediction.findOne({ _id: report.predictionId, userId: req.user._id }).lean();
      }
      const { reportPath, reportFilename } = await generatePredictionPdf(prediction, req.user);
      if (report) {
        report.reportPath = reportPath;
        report.reportFilename = reportFilename;
        await report.save();
      } else {
        report = await Report.create({
          userId: req.user._id,
          predictionId: prediction._id,
          reportPath,
          reportFilename,
          summary: {
            filename: prediction.filename,
            predictedClass: prediction.predictedClass,
            calibratedRisk: prediction.calibratedRisk,
            modelName: prediction.modelName,
            dataset: prediction.dataset,
            imbalanceStrategy: prediction.imbalanceStrategy,
          },
        });
      }
    }

    res.download(report.reportPath, report.reportFilename);
  } catch (err) {
    next(err);
  }
}

module.exports = { listReports, generateOrFetchReport, downloadReport };
