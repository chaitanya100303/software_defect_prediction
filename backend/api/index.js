require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const { app } = require('../server');

let dbPromise = null;

module.exports = async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    if (!dbPromise) {
      dbPromise = connectDB(process.env.MONGODB_URI).catch((err) => {
        dbPromise = null;
        throw err;
      });
    }
    await dbPromise;
  }
  return app(req, res);
};
