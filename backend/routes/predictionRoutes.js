const express = require('express');
const {
  uploadAndPredict,
  manualPredict,
  listPredictions,
  getPredictionById,
  deletePrediction,
  whatIfSimulate,
} = require('../controllers/predictionController');
const { protect } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

const router = express.Router();

router.use(protect);
router.post('/upload', upload.single('file'), uploadAndPredict);
router.post('/manual', manualPredict);
router.get('/', listPredictions);
router.get('/:id', getPredictionById);
router.post('/:id/what-if', whatIfSimulate);
router.delete('/:id', deletePrediction);

module.exports = router;
