import { useEffect, useMemo, useState } from 'react';
import { errorMessage, getKonsumens, PAGE_SIZE } from '../../../api/authServices';
import Loading from '../../../shared/components/Loading';
import Pager from '../../../shared/components/Pager';

export default function KonsumenPickerStep({
  konsumenMode = 'mine',
  dealers = [],
  onSelect,
  onCancel,
}) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [dealerFilter, setDealerFilter] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getKonsumens(konsumenMode, 'diterima')
      .then((data) => {
        if (!active) return;
        const activeOnly = (Array.isArray(data) ? data : []).filter(
          (k) => k.status === 'diterima' && k.id_temp == null,
        );
        const uniqueById = Array.from(
          new Map(activeOnly.map((k) => [k.id, k])).values(),
        );
        setRows(uniqueById);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [konsumenMode]);

  const dealerName = (k) =>
    dealers.find((d) => String(d.id) === String(k.me?.fk_dealer))?.dealer_name ?? '';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((k) => {
      if (dealerFilter && String(k.me?.fk_dealer ?? '') !== dealerFilter) return false;
      if (!q) return true;
      return `${k.konsumen_name ?? ''} ${k.nik ?? ''} ${k.phone ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [rows, query, dealerFilter]);

  const lastPage = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const curPage = Math.min(page, lastPage);
  const paged = filtered.slice((curPage - 1) * PAGE_SIZE, curPage * PAGE_SIZE);

  return (
    <div>
      <div className="dash-card-head">
        <h3>Jual Unit — Pilih Konsumen Aktif</h3>
        <button
          id="btn-sale-pick-konsumen-back"
          data-testid="button-sale-pick-konsumen-back"
          type="button"
          className="dash-btn outline"
          onClick={onCancel}
        >
          ← Kembali ke Penjualan
        </button>
      </div>
      <p className="dash-card-desc">
        Cari dan pilih konsumen dengan status aktif (Diterima) untuk melanjutkan ke transaksi penjualan.
      </p>

      {error && (
        <p className="dash-alert error" role="alert" style={{ marginBottom: 12 }}>
          {error}
        </p>
      )}

      <div className="dash-toolbar">
        <input
          id="sale-konsumen-search"
          data-testid="input-sale-konsumen-search"
          className="dash-input dash-input-search"
          type="search"
          placeholder="Cari nama konsumen, NIK, atau no. telp..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
        />
        {dealers.length > 1 && (
          <select
            id="sale-konsumen-dealer"
            data-testid="select-sale-konsumen-dealer"
            className="dash-input dash-select-filter"
            value={dealerFilter}
            onChange={(e) => {
              setDealerFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Semua dealer</option>
            {dealers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.dealer_name}
              </option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <Loading rows={5} />
      ) : filtered.length === 0 ? (
        <p className="dash-empty">
          {query.trim() || dealerFilter
            ? 'Konsumen aktif tidak ditemukan.'
            : 'Belum ada konsumen berstatus aktif (diterima).'}
        </p>
      ) : (
        <div className="dash-table-wrap">
          <table className="dash-table">
            <thead>
              <tr>
                <th style={{ width: 50, textAlign: 'center' }}>No</th>
                <th>Konsumen</th>
                <th>No. Telp</th>
                <th>Status</th>
                <th className="col-aksi">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((k, idx) => {
                const dName = dealerName(k);
                return (
                  <tr key={k.id}>
                    <td style={{ textAlign: 'center' }} className="acc-muted">
                      {(curPage - 1) * PAGE_SIZE + idx + 1}
                    </td>
                    <td>
                      <strong className="dash-cell-name">{k.konsumen_name || '-'}</strong>
                      <small className="dash-cell-sub">
                        NIK {k.nik || '-'}
                        {dName ? ` · ${dName}` : ''}
                      </small>
                    </td>
                    <td>{k.phone || '-'}</td>
                    <td>
                      <span className="dash-status diterima">Aktif</span>
                    </td>
                    <td className="col-aksi">
                      <button
                        id={`btn-sale-pick-konsumen-${k.id}`}
                        data-testid={`btn-sale-pick-konsumen-${k.id}`}
                        type="button"
                        className="dash-btn solid sm"
                        onClick={() => onSelect?.(k)}
                      >
                        Pilih
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {!loading && (
        <Pager
          page={curPage}
          lastPage={lastPage}
          total={filtered.length}
          unit="konsumen"
          onPage={setPage}
        />
      )}
    </div>
  );
}
