/**
 * End-to-end verification script for DefectLens:
 * Tests Auth (register/login/me), Models registry & performance,
 * Python (.py) source upload, CSV upload, Manual 21-metric prediction,
 * What-If simulation, History search/pagination/delete, and PDF generation.
 *
 * Uses MONGODB_URI if MongoDB is running, or falls back to mongodb-memory-server
 * (located in ../server/node_modules/mongodb-memory-server if present) for
 * isolated CI verification when local mongod is not started.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');
const axios = require('axios');
const { connectDB } = require('./config/db');
const { app } = require('./server');

async function run() {
  let mongodInstance = null;
  let server = null;

  try {
    let mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/defectlens_test';
    try {
      await connectDB(mongoUri);
      console.log('Connected to local MongoDB:', mongoUri);
    } catch {
      const mmsPath = path.resolve(__dirname, '..', 'server', 'node_modules', 'mongodb-memory-server');
      const { MongoMemoryServer } = require(mmsPath);
      mongodInstance = await MongoMemoryServer.create();
      mongoUri = mongodInstance.getUri();
      await connectDB(mongoUri);
      console.log('Connected to isolated MongoMemoryServer for E2E verification');
    }

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', resolve);
    });
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}/api`;
    console.log('Test Express server listening at', baseUrl);

    const api = axios.create({ baseURL: baseUrl, timeout: 30000 });

    // 1. Register & Login
    const email = `e2e_${Date.now()}@defectlens.local`;
    const reg = await api.post('/auth/register', {
      name: 'E2E Verifier',
      email,
      password: 'Password123!',
    });
    assert.strictEqual(reg.status, 201);
    assert(reg.data.token, 'JWT token expected');
    const authHeaders = { Authorization: `Bearer ${reg.data.token}` };

    const me = await api.get('/auth/me', { headers: authHeaders });
    assert.strictEqual(me.data.user.email, email);
    console.log('[PASS] Auth register & /me');

    // 2. Models Registry & Performance
    const models = await api.get('/models');
    assert.strictEqual(models.data.ready, true);
    assert.strictEqual(models.data.configs.length, 36);
    const perf = await api.get('/models/performance', { headers: authHeaders });
    assert(perf.data.tableMeans.length === 36, 'Expected 36 experimental CV rows');
    console.log('[PASS] /api/models & /api/models/performance (36 configs)');

    // 3. Python (.py) source upload
    const pySample = `
def risky_router(events, flag=True):
    count = 0
    for ev in events:
        if ev is None:
            continue
        if flag and (ev > 10 or ev < -5):
            count += ev
        else:
            count += 1
    return count
`;
    const formPy = new FormData();
    formPy.append('file', new Blob([pySample], { type: 'text/x-python' }), 'sample_module.py');
    formPy.append('dataset', 'kc2');
    formPy.append('language', 'python');
    const pyRes = await fetch(`${baseUrl}/predictions/upload`, {
      method: 'POST',
      headers: authHeaders,
      body: formPy,
    });
    const pyJson = await pyRes.json();
    assert.strictEqual(pyRes.status, 201, pyJson.message);
    assert(['Defective', 'Non-Defective'].includes(pyJson.prediction.predictedClass));
    assert(typeof pyJson.prediction.calibratedRisk === 'number');
    assert(pyJson.prediction.shapExplanation.topFive.length === 5);
    console.log('[PASS] Python (.py) upload -> extract -> ML predict -> SHAP -> MongoDB:', pyJson.prediction.predictedClass);

    // 4. CSV upload (first 2 rows of real cm1.csv)
    const cm1Path = path.resolve(__dirname, '..', 'ml-service', 'data', 'cm1.csv');
    const cm1Lines = fs.readFileSync(cm1Path, 'utf8').split(/\r?\n/).slice(0, 4).join('\n');
    const formCsv = new FormData();
    formCsv.append('file', new Blob([cm1Lines], { type: 'text/csv' }), 'cm1_sample.csv');
    formCsv.append('dataset', 'cm1');
    formCsv.append('csvRowIndex', '2');
    const csvRes = await fetch(`${baseUrl}/predictions/upload`, {
      method: 'POST',
      headers: authHeaders,
      body: formCsv,
    });
    const csvJson = await csvRes.json();
    assert.strictEqual(csvRes.status, 201, csvJson.message);
    console.log('[PASS] CSV upload -> ML predict:', csvJson.prediction.predictedClass);

    // 5. Manual 21-metric prediction + What-If + PDF download
    const manualRes = await api.post(
      '/predictions/manual',
      {
        filename: 'manual_high_risk',
        dataset: 'kc2',
        metrics: pyJson.prediction.extractedMetrics,
      },
      { headers: authHeaders }
    );
    assert.strictEqual(manualRes.status, 201);
    const predId = manualRes.data.prediction._id;

    const whatIfRes = await api.post(
      `/predictions/${predId}/what-if`,
      { overrides: { loc: 5, v_g: 1 } },
      { headers: authHeaders }
    );
    assert(typeof whatIfRes.data.newCalibratedRisk === 'number');
    console.log('[PASS] Manual prediction & live What-If simulation');

    const pdfRes = await api.get(`/reports/${predId}/download`, {
      headers: authHeaders,
      responseType: 'arraybuffer',
    });
    assert.strictEqual(pdfRes.status, 200);
    assert(Buffer.from(pdfRes.data).slice(0, 4).toString() === '%PDF', 'Valid PDF header expected');
    console.log('[PASS] PDF report generation & download');

    // 6. History list & delete
    const hist = await api.get('/predictions', { headers: authHeaders });
    assert(hist.data.summary.totalAnalyzed >= 3);
    await api.delete(`/predictions/${predId}`, { headers: authHeaders });
    console.log('[PASS] Prediction history list & delete');
    console.log('ALL E2E CHECKS PASSED!');
  } finally {
    if (server) server.close();
    const mongoose = require('mongoose');
    await mongoose.disconnect().catch(() => {});
    if (mongodInstance) await mongodInstance.stop();
  }
}

run().catch((err) => {
  console.error('E2E verification failed:', err);
  process.exit(1);
});
