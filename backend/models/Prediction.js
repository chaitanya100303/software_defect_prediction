const mongoose = require('mongoose');

const predictionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    filename: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    fileType: {
      type: String,
      required: true,
      enum: ['python', 'c', 'cpp', 'java', 'javascript', 'csv', 'manual'],
    },
    fileSizeBytes: {
      type: Number,
      default: 0,
    },
    datasetOrModelConfiguration: {
      type: String,
      required: true,
      trim: true,
    },
    dataset: {
      type: String,
      required: true,
      enum: ['cm1', 'pc1', 'kc1', 'kc2'],
    },
    extractedMetrics: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    predictedClass: {
      type: String,
      required: true,
      enum: ['Defective', 'Non-Defective'],
    },
    rawProbability: {
      type: Number,
      required: true,
    },
    calibratedRisk: {
      type: Number,
      required: true,
    },
    predictionConfidence: {
      type: Number,
      required: true,
    },
    decisionThreshold: {
      type: Number,
      required: true,
    },
    thresholdRule: {
      type: String,
      default: 'tuned',
    },
    riskDensityPerLoc: {
      type: Number,
      default: 0,
    },
    modelName: {
      type: String,
      required: true,
      enum: ['LogisticRegression', 'RandomForest', 'XGBoost'],
    },
    imbalanceStrategy: {
      type: String,
      required: true,
      enum: ['original', 'smote', 'class_weighted'],
    },
    shapExplanation: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    whatIfResults: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    sourceCode: {
      type: String,
      default: null,
    },
    lineRiskAnalysis: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

predictionSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Prediction', predictionSchema);
