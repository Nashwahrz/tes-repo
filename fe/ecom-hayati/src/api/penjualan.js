import api from './axios';
import { toPage } from './pagination';

export const getPenjualanPage = async (params = {}) => {
  const response = await api.get('/penjualan', { params });
  return {
    ...toPage(response.data),
    summary: response.data?.summary ?? null,
  };
};

export const createPenjualan = async (payload) =>
  (await api.post('/penjualan', payload)).data;

export const updatePenjualan = async (id, payload) =>
  (await api.put(`/penjualan/${id}`, payload)).data;

export const approvePenjualan = async (id) =>
  (await api.post(`/penjualan/${id}/approve`)).data;

export const cancelPenjualan = async (id, payload = {}) =>
  (await api.post(`/penjualan/${id}/cancel`, payload)).data;

export const revisePenjualan = async (id, payload = {}) =>
  (await api.post(`/penjualan/${id}/revise`, payload)).data;

export const takeUnitPenjualan = async (id) =>
  (await api.post(`/penjualan/${id}/take-unit`)).data;

export const verifikasiAdhPenjualan = async (id, payload = {}) =>
  (await api.post(`/penjualan/${id}/verifikasi-adh`, payload)).data;

export const getPenjualanDetailLogs = async (id, params = {}) => {
  const response = await api.get(`/penjualan/${id}/logs`, { params });
  return toPage(response.data);
};

export const downloadFakturPenjualanPdf = async (id, noSpk = '') => {
  const res = await api.get(`/penjualan/${id}/faktur-pdf`, {
    responseType: 'blob',
  });
  const name =
    /filename="?([^";]+)"?/i.exec(res.headers?.['content-disposition'] ?? '')?.[1] ??
    `faktur_penjualan_${noSpk || id}.pdf`;
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
};
