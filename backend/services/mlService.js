const axios = require('axios');

const defaultMlUrl = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}/ml`
  : 'http://127.0.0.1:8000';

const mlClient = axios.create({
  baseURL: process.env.ML_SERVICE_URL || defaultMlUrl,
  timeout: 30000,
});

async function extractSourceMetrics({ filename, sourceCode, language = 'python' }) {
  const { data } = await mlClient.post('/extract-metrics', {
    language,
    filename,
    sourceCode,
  });
  return data;
}

async function runPrediction(payload) {
  const { data } = await mlClient.post('/predict', payload);
  return data;
}

async function runBatchPrediction(payload) {
  const { data } = await mlClient.post('/predict/batch', payload);
  return data;
}

async function runWhatIf(payload) {
  const { data } = await mlClient.post('/what-if', payload);
  return data;
}

async function fetchModelsRegistry() {
  const { data } = await mlClient.get('/models');
  return data;
}

async function fetchModelPerformance() {
  const { data } = await mlClient.get('/models/performance');
  return data;
}

async function analyzeSourceLines({ language, sourceCode, positiveShapMetrics = [] }) {
  const { data } = await mlClient.post('/analyze-lines', {
    language,
    sourceCode,
    positiveShapMetrics,
  });
  return data;
}

module.exports = {
  extractSourceMetrics,
  extractPythonMetrics: extractSourceMetrics,
  analyzeSourceLines,
  runPrediction,
  runBatchPrediction,
  runWhatIf,
  fetchModelsRegistry,
  fetchModelPerformance,
};
