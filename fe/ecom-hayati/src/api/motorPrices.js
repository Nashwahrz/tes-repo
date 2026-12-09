import api from './axios';
import { toPage } from './pagination';

export const getMotorPricesPage = async (params = {}) => {
  const response = await api.get('/motor-prices', { params });
  return toPage(response.data);
};
export const getMotorPricesAktifPage = async (params = {}) => {
  const response = await api.get('/motor-prices/aktif', { params });
  return toPage(response.data);
};
export const getMotorChangePricesPage = async (params = {}) => {
  const response = await api.get('/motor-prices/perubahan-harga', { params });
  return toPage(response.data);
};

export const createMotorPrice = async (payload) => (await api.post('/motor-prices', payload)).data;

export const updateMotorPriceNew = async (payload) => (await api.post('/motor-prices/perubahan-harga', payload)).data;

export const ApproveMotorPriceNew = async (id, payload = {}) =>
  (await api.post(`/motor-prices/perubahan-harga/${id}/approve`, payload)).data;

export const RejectMotorPriceNew = async (id, payload = {}) =>
  (await api.post(`/motor-prices/perubahan-harga/${id}/reject`, payload)).data;

// export const updateMotorPrice = async (id, payload) => (await api.put(`/motor-prices/${id}`, payload)).data;

export const importMotorPrice = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  return (await api.post('/motor-prices/import', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })).data;
};

export const exportMotorPrices = async (params = {}) => {
  const res = await api.get('/motor-prices/export', {
    params,
    responseType: 'blob',
  });
  const name =
    /filename="?([^";]+)"?/i.exec(res.headers?.['content-disposition'] ?? '')?.[1] ??
    `data_harga_motor_${new Date().toISOString().slice(0, 10)}.xlsx`;
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
};
