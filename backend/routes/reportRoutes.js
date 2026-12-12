const express = require('express');
const { listReports, generateOrFetchReport, downloadReport } = require('../controllers/reportController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);
router.get('/', listReports);
router.post('/:predictionId', generateOrFetchReport);
router.get('/:id/download', downloadReport);

module.exports = router;
