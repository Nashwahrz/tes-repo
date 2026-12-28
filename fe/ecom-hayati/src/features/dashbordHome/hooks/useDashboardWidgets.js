import { useEffect, useMemo, useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { DASHBOARD_WIDGETS } from '../../../api/authServices';

const PENJUALAN_WIDGET_KEYS = new Set([
  'totalTransaksiPenjualan',
  'totalOmzet',
  'diskon',
  'totalStatusPenjualan',
]);

export function useDashboardWidgets({
  can,
  filters,
  trenFilters = { periode: 'harian' },
  stokBatas = 3,
  enabled = true,
}) {
  const [debouncedFilters, setDebouncedFilters] = useState(filters);
  const [debouncedTrenFilters, setDebouncedTrenFilters] = useState(trenFilters);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedFilters(filters), 350);
    return () => clearTimeout(t);
  }, [filters]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedTrenFilters(trenFilters), 350);
    return () => clearTimeout(t);
  }, [trenFilters]);

  const permitted = useMemo(
    () => (typeof can === 'function' ? DASHBOARD_WIDGETS.filter((w) => can(w.perm)) : []),
    [can],
  );

  const results = useQueries({
    queries: permitted.map((w) => {
      const params =
        w.key === 'trenPenjualan'
          ? {
              periode: debouncedTrenFilters.periode || 'harian',
              ...(debouncedTrenFilters.market_name
                ? { market_name: debouncedTrenFilters.market_name }
                : {}),
              ...(debouncedTrenFilters.warna ? { warna: debouncedTrenFilters.warna } : {}),
              ...(debouncedTrenFilters.tanggal_dari
                ? { tanggal_dari: debouncedTrenFilters.tanggal_dari }
                : {}),
              ...(debouncedTrenFilters.tanggal_sampai
                ? { tanggal_sampai: debouncedTrenFilters.tanggal_sampai }
                : {}),
            }
          : PENJUALAN_WIDGET_KEYS.has(w.key)
            ? debouncedFilters
            : w.key === 'stokMenipis'
              ? { batas: stokBatas }
              : {};
      return {
        queryKey: ['dashboard-widget', w.key, params],
        queryFn: async () => {
          const res = await w.fn(params);
          return res?.data ?? res ?? null;
        },
        enabled,
        staleTime: 60_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        placeholderData: (prev) => prev,
      };
    }),
  });

  const widgets = useMemo(() => {
    const out = {};
    permitted.forEach((w, idx) => {
      const data = results[idx]?.data;
      if (data !== undefined) out[w.key] = data;
    });
    return out;
  }, [permitted, results]);

  const loading = results.some((r) => r.isFetching);

  return {
    widgets,
    loading,
    hasAnyWidget: permitted.length > 0,
    canWidget: (key) => permitted.some((w) => w.key === key),
    refresh: () => Promise.all(results.map((r) => r.refetch())),
  };
}
