const mlService = require('../services/mlService');

async function getModels(_req, res, next) {
  try {
    const data = await mlService.fetchModelsRegistry();
    res.json(data);
  } catch (err) {
    next(err);
  }
}

async function getPerformance(_req, res, next) {
  try {
    const data = await mlService.fetchModelPerformance();
    res.json(data);
  } catch (err) {
    next(err);
  }
}

module.exports = { getModels, getPerformance };
