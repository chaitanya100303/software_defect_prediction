const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    predictionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Prediction',
      required: true,
      index: true,
    },
    reportPath: {
      type: String,
      required: true,
    },
    reportFilename: {
      type: String,
      required: true,
    },
    summary: {
      filename: String,
      predictedClass: String,
      calibratedRisk: Number,
      modelName: String,
      dataset: String,
      imbalanceStrategy: String,
    },
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

reportSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Report', reportSchema);
