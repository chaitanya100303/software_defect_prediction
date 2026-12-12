import axios from 'axios';

const API_BASE =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api');

const api = axios.create({
  baseURL: API_BASE,
  timeout: 45000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('defectlens_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !err.config?.url?.includes('/auth/login')) {
      localStorage.removeItem('defectlens_token');
    }
    return Promise.reject(err);
  }
);

export const authApi = {
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
  updatePreferences: (payload) => api.patch('/auth/preferences', payload).then((r) => r.data),
};

export const predictionApi = {
  uploadFile: (formData) =>
    api
      .post('/predictions/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data),
  manualPredict: (payload) => api.post('/predictions/manual', payload).then((r) => r.data),
  list: (params) => api.get('/predictions', { params }).then((r) => r.data),
  getById: (id) => api.get(`/predictions/${id}`).then((r) => r.data),
  deleteById: (id) => api.delete(`/predictions/${id}`).then((r) => r.data),
  whatIf: (id, overrides) => api.post(`/predictions/${id}/what-if`, { overrides }).then((r) => r.data),
};

export const modelApi = {
  getRegistry: () => api.get('/models').then((r) => r.data),
  getPerformance: () => api.get('/models/performance').then((r) => r.data),
};

export const reportApi = {
  list: () => api.get('/reports').then((r) => r.data),
  generate: (predictionId) => api.post(`/reports/${predictionId}`).then((r) => r.data),
  downloadBlob: (id) => api.get(`/reports/${id}/download`, { responseType: 'blob' }).then((r) => r.data),
};

export async function downloadPdfReport(id, fallbackFilename = 'DefectLens-Report.pdf') {
  const blob = await reportApi.downloadBlob(id);
  const url = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fallbackFilename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export default api;
