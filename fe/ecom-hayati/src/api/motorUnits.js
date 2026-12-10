import api from './axios';
import { toPage } from './pagination';

export const getMotorUnitsPage = async (params = {}) => {
  const response = await api.get('/motor-units', { params });
  return toPage(response.data);
};

export const getMotorUnitLogs = async (params = {}) => {
  const response = await api.get('/motor-units/logs', { params });
  return toPage(response.data);
};

export const getHistoryDistribusiMotors = async (params = {}) => {
  const response = await api.get('/motor-units/distributions', { params });
  return toPage(response.data);
};
export const getHistoryImportMotors = async (params = {}) => {
  const response = await api.get('/motor-units/shipping-lists', { params });
  return toPage(response.data);
};
export const getHistoryDistributeUnit = async (batchCode, params = {}) => {
  const response = await api.get(`/motor-units/distributions/${encodeURIComponent(batchCode)}`, { params });
  const detail = response.data?.data ?? {};
  return {
    rows: Array.isArray(detail.items) ? detail.items : [],
    detail,
  };
};

export const downloadDistributionPdf = async (batchCode) => {
  const res = await api.get(`/motor-units/distributions/${encodeURIComponent(batchCode)}/pdf`, {
    responseType: 'blob',
  });
  const name = /filename="?([^";]+)"?/i.exec(res.headers?.['content-disposition'] ?? '')?.[1] ?? `laporan_distribusi_${batchCode}.pdf`;
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
};

export const getMotorUnit = async (id) => (await api.get(`/motor-units/${id}`)).data.data;

export const createMotorUnit = async (payload) => (await api.post('/motor-units', payload)).data;

export const distributeMotorUnits = async (payload) => (await api.post('/motor-units/distribute', payload)).data;

export const importMotorUnits = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  return (
    await api.post('/motor-units/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  ).data;
};

export const confirmDistributionMotorUnits = async (payload, batchCode) => (await api.post(`/motor-units/distributions/${encodeURIComponent(batchCode)}/confirm`, payload)).data;

export const getReturnBatchDetail = async (batchCode) => {
  const response = await api.get(`/motor-units/returns/${encodeURIComponent(batchCode)}`);
  const inner = response.data?.data;
  const rows = Array.isArray(inner) ? inner : (inner?.items ?? inner?.units ?? inner?.data ?? []);
  return { rows: Array.isArray(rows) ? rows : [], detail: inner ?? {} };
};

export const confirmMotorUnitReturns = async (payload, batchCode) => (await api.post(`/motor-units/returns/${encodeURIComponent(batchCode)}/confirm`, payload)).data;

export const exportMotorUnits = async (params = {}) => {
  const res = await api.get('/motor-units/export', {
    params,
    responseType: 'blob',
  });
  const name = /filename="?([^";]+)"?/i.exec(res.headers?.['content-disposition'] ?? '')?.[1] ?? `data_unit_motor_${new Date().toISOString().slice(0, 10)}.xlsx`;
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
};
