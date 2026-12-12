import { useCallback, useEffect, useState } from 'react';
import { predictionApi } from '../services/api';

export function usePredictions(initialParams = { page: 1, limit: 10 }) {
  const [params, setParams] = useState(initialParams);
  const [data, setData] = useState({
    items: [],
    pagination: { page: 1, limit: 10, total: 0, pages: 1 },
    summary: { totalAnalyzed: 0, defectiveCount: 0, nonDefectiveCount: 0, avgCalibratedRisk: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchPredictions = useCallback(async (overrideParams) => {
    setLoading(true);
    setError('');
    try {
      const res = await predictionApi.list(overrideParams || params);
      setData(res);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load predictions.');
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    fetchPredictions();
  }, [fetchPredictions]);

  return {
    ...data,
    params,
    setParams,
    loading,
    error,
    refresh: fetchPredictions,
  };
}
