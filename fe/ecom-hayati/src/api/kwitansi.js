import api from './axios';
import { toPage } from './pagination';

export const getKwitansiNumbersPage = async (params = {}) => {
  const response = await api.get('/kwitansi-numbers', { params });
  return toPage(response.data);
};

export const getKwitansiNumbersSummary = async (params = {}) =>
  (await api.get('/kwitansi-numbers/summary', { params })).data;

export const generateKwitansiNumbers = async (payload) =>
  (
    await api.post('/kwitansi-numbers/generate', {
      fk_dealer: Number(payload.fk_dealer),
      jumlah: Number(payload.jumlah),
    })
  ).data;
