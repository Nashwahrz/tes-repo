import api from './axios';
import { toPage } from './pagination';

const mapSummary = (s) =>
  s
    ? {
        tersedia: Number(s.stok_tersedia) || 0,
        dalamProses: Number(s.stok_dalam_proses) || 0,
        gudang: Number(s.stok_gudang) || 0,
        rusak: Number(s.stok_rusak) || 0,
        terjual: Number(s.stok_terjual) || 0,
        periodeLabel: s.periode_penjualan?.label || s.periode_penjualan?.bulan || '',
      }
    : null;

export const getMotorStocksPage = async (params = {}) => {
  const response = await api.get('/motor-stocks', { params });
  return {
    ...toPage(response.data),
    summary: mapSummary(response.data?.summary),
  };
};

export const getMotorStock = async (id) => (await api.get(`/motor-stocks/${id}`)).data.data;
