const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');

const { connectDB } = require('./config/db');
const { errorHandler } = require('./middleware/errorHandler');
const authRoutes = require('./routes/authRoutes');
const predictionRoutes = require('./routes/predictionRoutes');
const modelRoutes = require('./routes/modelRoutes');
const reportRoutes = require('./routes/reportRoutes');

const app = express();
let dbPromise = null;

app.use(helmet());
app.use(
  cors({
    origin: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

app.use(async (_req, _res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      if (!dbPromise) {
        dbPromise = connectDB(process.env.MONGODB_URI).catch((err) => {
          dbPromise = null;
          throw err;
        });
      }
      await dbPromise;
    }
    next();
  } catch (err) {
    err.statusCode = 503;
    err.message = `Database connection error: ${err.message}`;
    next(err);
  }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'DefectLens Backend API' });
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/predictions', predictionRoutes);
app.use('/api/models', modelRoutes);
app.use('/api/reports', reportRoutes);

app.use((_req, res) => {
  res.status(404).json({ message: 'API route not found.' });
});

app.use(errorHandler);

async function start() {
  const port = Number(process.env.PORT || 5000);
  try {
    await connectDB(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');
    app.listen(port, () => {
      console.log(`DefectLens backend listening on http://localhost:${port}`);
    });
  } catch (err) {
    console.error('Failed to start DefectLens backend:', err.message);
    process.exit(1);
  }
}

if (require.main === module) {
  start();
}

app.app = app;
module.exports = app;
