import api from './axios';
import { toPage } from './pagination';

export const getPembayaranPage = async (params = {}) => {
  const response = await api.get('/pembayaran', { params });
  return {
    ...toPage(response.data),
    summary: response.data?.summary ?? null,
  };
};

export const cekFakturPembayaran = async (params = {}) =>
  (await api.get('/pembayaran/cek-faktur', { params })).data;

export const createPembayaran = async (payload) => {
  const isForm = typeof FormData !== 'undefined' && payload instanceof FormData;
  return (
    await api.post(
      '/pembayaran',
      payload,
      isForm ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined,
    )
  ).data;
};

export const getPembayaran = async (id) =>
  (await api.get(`/pembayaran/${id}`)).data;

export const buktiTransferUrl = (row) => {
  const origin = api.defaults.baseURL.replace(/\/api\/?$/, '');
  const raw = row?.bukti_transfer_url || row?.bukti_transfer;
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith('/')) return `${origin}${raw}`;
  return `${origin}/storage/${raw}`;
};

export const downloadKwitansiPembayaranPdf = async (id, label = '') => {
  const res = await api.get(`/pembayaran/${id}/kwitansi-pdf`, {
    responseType: 'blob',
  });
  const name =
    /filename="?([^";]+)"?/i.exec(res.headers?.['content-disposition'] ?? '')?.[1] ??
    `kwitansi_pembayaran_${label || id}.pdf`;
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
};
