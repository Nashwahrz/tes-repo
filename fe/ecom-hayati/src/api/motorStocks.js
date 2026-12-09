import api from './axios';
import { toPage } from './pagination';

export const getMotorStocksPage = async (params = {}) => {
  const response = await api.get('/motor-stocks', { params });
  return toPage(response.data);
};

export const getMotorStock = async (id) =>
  (await api.get(`/motor-stocks/${id}`)).data.data;

const sumStockRows = (rows) =>
  rows.reduce(
    (acc, r) => ({
      tersedia: acc.tersedia + (Number(r.stok_tersedia) || 0),
      dalamProses: acc.dalamProses + (Number(r.stok_dalam_proses) || 0),
      gudang: acc.gudang + (Number(r.stok_gudang) || 0),
      rusak: acc.rusak + (Number(r.stok_rusak) || 0),
      terjual: acc.terjual + (Number(r.stok_terjual) || 0),
    }),
    { tersedia: 0, dalamProses: 0, gudang: 0, rusak: 0, terjual: 0 },
  );

export const getMotorStockTotals = async (params = {}) => {
  const first = await getMotorStocksPage({ ...params, page: 1, per_page: 100 });
  if (first.meta.lastPage <= 1) return sumStockRows(first.rows);

  const rest = await Promise.all(
    Array.from({ length: first.meta.lastPage - 1 }, (_, i) =>
      getMotorStocksPage({ ...params, page: i + 2, per_page: 100 }),
    ),
  );
  return sumStockRows([first, ...rest].flatMap((p) => p.rows));
};
