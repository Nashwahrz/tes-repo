import { useEffect, useState } from 'react';
import Toast from '../../../shared/components/Toast';
import Loading from '../../../shared/components/Loading';
import Pager from '../../../shared/components/Pager';
import Icon from '../../../shared/components/Icon';
import { fmtWaktu } from '../../../shared/utils/formatDate';
import { getMotorUnitLogs, errorMessage } from '../../../api/authServices';

const JENIS_PERGERAKAN = {
  UNIT_MASUK: 'Unit Masuk',
  DIKUNCI: 'Dikunci',
  LEPAS_KUNCI: 'Lepas Kunci',
  TERJUAL: 'Terjual',
  UBAH_STATUS: 'Ubah Status',
  DIHAPUS: 'Dihapus',
};

const fmtStatus = (awal, akhir) => {
  if (awal && akhir) return `${awal} → ${akhir}`;
  return akhir ?? awal ?? '-';
};

function MotorUnitLogPanel({ embedded = false }) {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [jenis, setJenis] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      if (query.trim() === search) return;
      setLoading(true);
      setPage(1);
      setSearch(query.trim());
    }, 400);
    return () => clearTimeout(t);
  }, [query, search]);

  useEffect(() => {
    let active = true;
    const params = {
      page,
      ...(search ? { search } : {}),
      ...(jenis ? { jenis_pergerakan: jenis } : {}),
    };
    getMotorUnitLogs(params)
      .then((res) => {
        if (active) {
          setRows(res.rows);
          setMeta(res.meta);
          setError('');
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(errorMessage(err));
          setLoading(false);
        }
      });
    return () => { active = false; };
  }, [page, search, jenis]);

  return (
    <div>
      {!embedded && (
        <div className="dash-card-head">
          <h3>Log Pergerakan Motor Unit</h3>
        </div>
      )}
      <p className="dash-card-desc">Catatan pergerakan unit fisik motor berdasarkan nomor rangka, mesin, dealer, dan perubahan status.</p>

      <div className={embedded ? 'motor-toolbar' : 'dash-toolbar'}>
        <input
          id="motorunitlog-search"
          className="dash-input dash-input-search"
          style={embedded ? { marginBottom: 0, flex: '1 1 260px' } : undefined}
          type="search"
          placeholder="Cari no. rangka, mesin, motor, dealer, atau pengguna..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="motor-filter-group">
          <select
            id="motorunitlog-jenis"
            className="dash-select"
            value={jenis}
            aria-label="Jenis pergerakan"
            onChange={(e) => {
              setLoading(true);
              setPage(1);
              setJenis(e.target.value);
            }}
          >
            <option value="">Semua pergerakan</option>
            {Object.entries(JENIS_PERGERAKAN).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
          {jenis && (
            <button
              type="button"
              id="btn-motorunitlog-clear-jenis"
              className="motor-filter-clear"
              onClick={() => {
                setLoading(true);
                setPage(1);
                setJenis('');
              }}
              title="Hapus filter pergerakan"
              aria-label="Hapus filter pergerakan"
            >
              <Icon name="close" size={15} strokeWidth={2.2} />
            </button>
          )}
        </div>
      </div>

      <Toast kind="error" message={error} onClose={() => setError('')} />

      {loading ? (
        <Loading rows={5} />
      ) : rows.length === 0 ? (
        <p className="dash-empty">{search || jenis ? 'Log tidak ditemukan.' : 'Belum ada log pergerakan motor unit.'}</p>
      ) : (
        <div className="dash-table-wrap">
          <table className="dash-table">
            <thead>
              <tr>
                <th>Waktu</th>
                <th>No. Rangka / Mesin</th>
                <th>Motor</th>
                <th>Dealer</th>
                <th>Pergerakan</th>
                <th>Status</th>
                <th>Catatan</th>
                <th>Oleh</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id}>
                  <td>{fmtWaktu(l.created_at)}</td>
                  <td>
                    <strong className="dash-cell-name">{l.unit?.nomor_rangka ?? (l.motor_unit_id ? `Unit #${l.motor_unit_id}` : '-')}</strong>
                    {l.unit?.nomor_mesin && <div className="acc-muted">{l.unit.nomor_mesin}</div>}
                  </td>
                  <td>
                    <div>{l.motor?.market_name ?? l.item_code ?? '-'}</div>
                    {l.item_code && <div className="acc-muted">{l.item_code}{l.motor?.color_description ? ` · ${l.motor.color_description}` : ''}</div>}
                  </td>
                  <td>{l.dealer?.dealer_name ?? '-'}</td>
                  <td>{JENIS_PERGERAKAN[l.jenis_pergerakan] ?? l.jenis_pergerakan ?? '-'}</td>
                  <td>{fmtStatus(l.status_awal, l.status_akhir)}</td>
                  <td>{l.catatan || '-'}</td>
                  <td>{l.user?.name ?? 'Sistem'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && meta && (
        <Pager page={meta.page} lastPage={meta.lastPage} total={meta.total} unit="log" onPage={(p) => { setLoading(true); setPage(p); }} />
      )}
    </div>
  );
}

export default MotorUnitLogPanel;
