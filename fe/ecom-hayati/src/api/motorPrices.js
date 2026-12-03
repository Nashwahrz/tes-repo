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
