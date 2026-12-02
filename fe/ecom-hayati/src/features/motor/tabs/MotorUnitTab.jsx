import { useEffect, useState } from 'react';
import {
  getMotorUnitsPage,
  getDealers,
  errorMessage,
  importMotorUnits,
  exportMotorUnits,
} from '../../../api/authServices';
import Toast from '../../../shared/components/Toast';
import Loading from '../../../shared/components/Loading';
import Pager from '../../../shared/components/Pager';
import IconButton from '../../../shared/components/IconButton';
import NewBadge, { RECENT_ROW_STYLE } from '../../../shared/components/NewBadge';
import MotorUnitDetailModal from '../modals/MotorUnitDetailModal';
import MotorUnitFormModal from '../modals/MotorUnitFormModal';
import MotorUnitDistributeModal from '../modals/MotorUnitDistributeModal';
import ImportModal from '../../../shared/components/ImportModal';
import { formatRp } from '../utils/formatters';
import { downloadMotorUnitTemplate } from '../utils/motorTemplates';

const STATUS_STYLES = {
  AVAILABLE:  { label: 'Tersedia',          bg: '#ecfdf3', color: '#067647', border: '#abefc6' }, // hijau
  RESERVED:   { label: 'Dipesan',           bg: '#fffaeb', color: '#b54708', border: '#fedf89' }, // amber
  IN_TRANSIT: { label: 'Dalam Pengiriman',  bg: '#eff8ff', color: '#175cd3', border: '#b2ddff' }, // biru (bergerak)
  SOLD:       { label: 'Terjual',           bg: '#f2f4f7', color: '#344054', border: '#d0d5dd' }, // abu-abu (selesai)
  DAMAGED:    { label: 'Rusak',             bg: '#fef3f2', color: '#b42318', border: '#fecdca' }, // merah
};

const STATUS_OPTIONS = [
  { value: '', label: 'Semua Status' },
  { value: 'AVAILABLE', label: 'Tersedia' },
  { value: 'RESERVED', label: 'Dipesan' },
  { value: 'SOLD', label: 'Terjual' },
  { value: 'IN_TRANSIT', label: 'Dalam Pengiriman' },
  { value: 'DAMAGED', label: 'Rusak' },
];

export default function MotorUnitTab({ can = { create: true, import: true, export: true, distribute: true }, dealers = [] }) {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, lastPage: 1, total: 0, perPage: 10 });
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [dealerId, setDealerId] = useState('');
  const [dealerOptions, setDealerOptions] = useState(dealers);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [detailRow, setDetailRow] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [recentIds, setRecentIds] = useState([]);
  const [distributeOpen, setDistributeOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (dealers.length > 0) {
      setDealerOptions(dealers);
      return undefined;
    }
    let active = true;
    getDealers()
      .then((res) => { if (active) setDealerOptions(res); })
      .catch(() => {});
    return () => { active = false; };
  }, [dealers]);

  const fetchUnits = async (
    targetPage = page,
    searchTerm = query,
    statusFilter = status,
    dealerFilter = dealerId,
  ) => {
    setLoading(true);
    try {
      const isUnassigned = dealerFilter === 'unassigned';
      const res = await getMotorUnitsPage({
        page: targetPage,
        search: searchTerm.trim() || undefined,
        status: statusFilter || undefined,
        dealer_id: !isUnassigned && dealerFilter ? dealerFilter : undefined,
        unassigned_dealer: isUnassigned ? 1 : undefined,
        per_page: 10,
      });
      setRows(res.rows);
      setMeta(res.meta);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUnits(page, query, status, dealerId);
    }, 300);
    return () => clearTimeout(timer);
  }, [page, query, status, dealerId]);

  const renderStatus = (val) => {
    const cfg = STATUS_STYLES[val] ?? { label: val || '-', bg: '#f1f5f9', color: '#334155', border: '#e2e8f0' };
    return (
      <span
        style={{
          display: 'inline-block',
          padding: '2px 8px',
          borderRadius: 4,
          background: cfg.bg,
          color: cfg.color,
          fontWeight: 600,
          fontSize: '0.82em',
          border: `1px solid ${cfg.border}`,
          whiteSpace: 'nowrap',
        }}
      >
        {cfg.label}
      </span>
    );
  };

  const handleExport = async () => {
    setExporting(true);
    setError('');
    try {
      const isUnassigned = dealerId === 'unassigned';
      await exportMotorUnits({
        search: query.trim() || undefined,
        status: status || undefined,
        dealer_id: !isUnassigned && dealerId ? dealerId : undefined,
        unassigned_dealer: isUnassigned ? 1 : undefined,
      });
      setSuccess('Data unit motor berhasil diekspor.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <div className="dash-card-head">
        <h3>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: 'middle', marginRight: 6 }}>
            <circle cx="5.5" cy="17.5" r="3.5" />
            <circle cx="18.5" cy="17.5" r="3.5" />
            <path d="M15 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm-3 11.5V14l-3-3 4-3 2 3h2" />
          </svg>
          Motor Unit
        </h3>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
       
        {can.distribute && (
          <button
            id="btn-motor-unit-distribute"
            data-testid="button-distribute-motor-unit"
            className="dash-btn amber"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            onClick={() => setDistributeOpen(true)}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
              <path d="M10 17h4V5H2v12h3" />
              <path d="M20 17h2v-3.34a4 4 0 0 0-1.17-2.83L19 9h-5v8h1" />
              <circle cx="7.5" cy="17.5" r="2.5" />
              <circle cx="17.5" cy="17.5" r="2.5" />
            </svg>
            <span>Distribusi Unit</span>
          </button>
        )}
         {can.export && (
          <button
            id="btn-motor-unit-export"
            data-testid="button-export-motor-unit"
            className="dash-btn export"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            disabled={exporting}
            onClick={handleExport}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            <span>{exporting ? 'Mengunduh...' : 'Export'}</span>
          </button>
        )}
        {can.import && (
            <button
              id="btn-motor-unit-import"
              data-testid="button-import-motor-unit"
              className="dash-btn import"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              onClick={() => setImportOpen(true)}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              <span>Import</span>
            </button>
          )}
        {/* {can.create && (
          <button
            id="btn-unit-motor-create"
            data-testid="button-unit-motor-create"
            className="dash-btn solid"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            onClick={() => setCreateOpen(true)}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
              <path d="M12 5v14M5 12h14" />
            </svg>
            <span>Create Unit Motor</span>
          </button>
        )} */}
        </div>
      </div>
      <p className="dash-card-desc">Daftar unit fisik motor berdasarkan nomor rangka, nomor mesin, dealer, dan status unit.</p>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
        <input
          id="motor-unit-search"
          data-testid="input-search-motor-unit"
          className="dash-input dash-input-search"
          style={{ marginBottom: 0, flex: '1 1 260px' }}
          type="search"
          placeholder="Cari Unit Motor ..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
        />
        <select
          id="motor-unit-status"
          data-testid="select-status-motor-unit"
          className="dash-select"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
        <select
          id="motor-unit-dealer"
          data-testid="select-dealer-motor-unit"
          className="dash-select"
          value={dealerId}
          onChange={(e) => {
            setDealerId(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Semua Lokasi</option>
          <option value="unassigned">Main Dealer (Belum Ada Dealer)</option>
          {dealerOptions.map((d) => (
            <option key={d.id} value={d.id}>{d.dealer_name}</option>
          ))}
        </select>
      </div>

      <Toast kind="success" message={success} onClose={() => setSuccess('')} />
      <Toast kind="error" message={error} onClose={() => setError('')} />

      {loading ? (
        <Loading rows={4} />
      ) : rows.length === 0 ? (
        <p className="dash-empty">{query || status || dealerId ? 'Unit motor tidak ditemukan.' : 'Belum ada data unit motor.'}</p>
      ) : (
        <>
          <div className="dash-table-wrap">
            <table className="dash-table">
              <thead>
                <tr>
                  <th style={{ width: 50, textAlign: 'center' }}>No</th>
                  <th>Motor</th>
                  <th>No. Rangka / Mesin</th>
                  <th>Dealer</th>
                  <th>Harga Dasar</th>
                  {/* <th>Harga BBN</th> */}
                  <th>Status</th>
                  <th className="col-aksi">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u, index) => {
                  const priceObj = u.motor_price ?? u.motor_prices?.[0];
                  return (
                  <tr
                    key={u.id}
                    style={recentIds.includes(u.id) ? RECENT_ROW_STYLE : undefined}
                  >
                    <td style={{ textAlign: 'center' }} className="acc-muted">
                      {((meta.page || 1) - 1) * (meta.perPage || 10) + index + 1}
                    </td>
                    <td>
                      <div>
                        <strong>{u.motor?.market_name || u.item_code}</strong>
                        <NewBadge show={recentIds.includes(u.id)} />
                      </div>
                      <div className="acc-muted" style={{ fontSize: '0.85em' }}>
                        {u.motor ? `${u.motor.type_code} · ${u.motor.color_description}` : u.item_code}
                      </div>
                    </td>
                    <td>
                      <strong className="dash-cell-name">{u.nomor_rangka}</strong>
                      <div className="acc-muted" style={{ fontSize: '0.85em' }}>Mesin: {u.nomor_mesin}</div>
                    </td>
                    <td>
                      {u.dealer?.dealer_name || (
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '2px 8px',
                            borderRadius: 4,
                            background: '#fffbeb',
                            color: '#b45309',
                            border: '1px solid #fcd34d',
                            fontWeight: 600,
                            fontSize: '0.82em',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          Main Dealer
                        </span>
                      )}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {priceObj?.harga_kosong != null ? formatRp(priceObj.harga_kosong) : '-'}
                    </td>
                    {/* <td>
                      <div className="acc-muted" style={{ fontSize: '0.85em' }}>BBN Hitam: {priceObj?.bbn_tnkb_hitam != null ? formatRp(priceObj.bbn_tnkb_hitam) : '-'}</div>
                      <div className="acc-muted" style={{ fontSize: '0.85em' }}>BBN Merah: {priceObj?.bbn_tnkb_merah != null ? formatRp(priceObj.bbn_tnkb_merah) : '-'}</div>
                    </td> */}
                    <td>{renderStatus(u.status)}</td>
                    <td className="col-aksi">
                      <div className="dash-actions">
                        <IconButton
                          id={`btn-motor-unit-detail-${u.id}`}
                          data-testid="button-detail-motor-unit"
                          icon="view"
                          label="Detail"
                          onClick={() => setDetailRow(u)}
                        />
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Pager
            page={meta.page}
            lastPage={meta.lastPage}
            total={meta.total}
            unit="unit"
            onPage={setPage}
          />
        </>
      )}

      {detailRow && (
        <MotorUnitDetailModal
          unit={detailRow}
          onClose={() => setDetailRow(null)}
        />
      )}

      {createOpen && (
        <MotorUnitFormModal
          dealers={dealers}
          onSuccess={(res) => {
            const created = res?.data;
            setRecentIds(created?.id ? [created.id] : []);
            setSuccess(
              created?.nomor_rangka
                ? `Unit ${created.nomor_rangka} (${created.item_code}) berhasil ditambahkan.`
                : (res?.message || 'Unit fisik motor baru berhasil diinput ke sistem.'),
            );
            setQuery('');
            setStatus('');
            setDealerId('');
            setPage(1);
            fetchUnits(1, '', '', '');
          }}
          onClose={() => setCreateOpen(false)}
        />
      )}
      {importOpen && (
        <ImportModal
          title="Import Unit Motor"
          description="Pilih berkas Excel dari komputer Anda. Mendukung format .xlsx atau .xls dengan ukuran maksimal 2MB."
          allowedExtensions={['sl']}
          maxSizeBytes={2 * 1024 * 1024}
          onImport={importMotorUnits}
          templateAction={{
            label: 'Unduh Template (.sl)',
            onDownload: downloadMotorUnitTemplate,
          }}
          onSuccess={(res) => {
            const importedIds = (res?.data?.imported ?? []).map((item) => item?.id).filter(Boolean);
            setRecentIds(importedIds);
            setSuccess(res?.message || 'Master unit motor berhasil diimpor.');
            setPage(1);
            fetchUnits(1, query, status, dealerId);
          }}
          onClose={() => setImportOpen(false)}
        />
      )}
      {distributeOpen && (
        <MotorUnitDistributeModal
          dealers={dealerOptions}
          onSuccess={(res) => {
            const distributedIds = (res?.data?.units ?? []).map((u) => u?.id).filter(Boolean);
            setRecentIds(distributedIds);
            setSuccess(res?.message || 'Unit motor berhasil didistribusikan ke dealer tujuan.');
            fetchUnits(page, query, status, dealerId);
          }}
          onClose={() => setDistributeOpen(false)}
        />
      )}
    </div>
  );
}
