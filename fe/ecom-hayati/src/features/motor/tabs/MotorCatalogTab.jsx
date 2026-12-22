import { useState } from 'react';
import useDebouncedEffect from '../../../shared/hooks/useDebouncedEffect';
import {
  getMotorsPage,
  importMotors,
  exportMotors,
  errorMessage,
} from '../../../api/authServices';
import Toast from '../../../shared/components/Toast';
import Loading from '../../../shared/components/Loading';
import Pager from '../../../shared/components/Pager';
import IconButton from '../../../shared/components/IconButton';
import Icon from '../../../shared/components/Icon';
import ImportModal from '../../../shared/components/ImportModal';
import DetailModal from '../../../shared/components/DetailModal';
import NewBadge, { RECENT_ROW_STYLE } from '../../../shared/components/NewBadge';
import { downloadMotorUtcTemplate } from '../utils/motorTemplates';

export default function MotorCatalogTab({ can = { import: true, export: true } }) {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, lastPage: 1, total: 0, perPage: 10 });
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [exporting, setExporting] = useState(false);

  const [detailRow, setDetailRow] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [recentCodes, setRecentCodes] = useState([]);

  const fetchMotors = async (targetPage = page, searchTerm = query) => {
    setLoading(true);
    try {
      const res = await getMotorsPage({
        page: targetPage,
        search: searchTerm.trim() || undefined,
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

  const handleExport = async () => {
    setExporting(true);
    setError('');
    try {
      await exportMotors(query.trim());
      setSuccess('Data motor berhasil diekspor.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  useDebouncedEffect(() => {
    fetchMotors(page, query);
  }, [page, query]);

  return (
    <div>
      <div className="dash-card-head">
        <h3>
          <Icon name="briefcase" size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          Daftar Motor
        </h3>
        <div className="motor-head-actions">
          <button
            id="btn-motor-catalog-refresh"
            type="button"
            className="dash-btn outline sm"
            disabled={loading}
            onClick={() => fetchMotors(page, query)}
          >
            Refresh
          </button>
          {can.export && (
            <button
              id="btn-motor-export"
              data-testid="button-export-data-motor"
              className="dash-btn export"
              disabled={exporting}
              onClick={handleExport}
            >
              <Icon name="download" size={15} style={{ flexShrink: 0 }} />
              <span>{exporting ? 'Mengunduh...' : 'Export'}</span>
            </button>
          )}
          {can.import && (
            <button
              id="btn-motor-import"
              data-testid="button-import-data-motor"
              className="dash-btn import"
              onClick={() => setImportOpen(true)}
            >
              <Icon name="upload" size={15} style={{ flexShrink: 0 }} />
              <span>Import</span>
            </button>
          )}
        </div>
      </div>
      <p className="dash-card-desc">Master katalog motor: data diperbarui secara terpusat melalui impor berkas UTC.</p>

      <input
        id="motor-search"
        data-testid="button-search-data-motor"
        className="dash-input dash-input-search"
        type="search"
        placeholder="Cari Daftar Motor ..."
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setPage(1);
        }}
      />

      <Toast kind="success" message={success} onClose={() => setSuccess('')} />
      <Toast kind="error" message={error} onClose={() => setError('')} />

      {loading ? (
        <Loading rows={4} />
      ) : rows.length === 0 ? (
        <p className="dash-empty">{query ? 'Data motor tidak ditemukan.' : 'Belum ada data motor.'}</p>
      ) : (
        <>
          <div className="dash-table-wrap">
            <table className="dash-table">
              <thead>
                <tr>
                  <th style={{ width: 50, textAlign: 'center' }}>No</th>
                  <th>Nama Pasar</th>
                  <th>Tipe</th>
                  <th>Warna</th>
                  <th>Kelas</th>
                  <th>Periode</th>
                  <th className="col-aksi">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((m, index) => (
                  <tr
                    key={m.id}
                    style={recentCodes.includes(m.item_code) ? RECENT_ROW_STYLE : undefined}
                  >
                    <td style={{ textAlign: 'center' }} className="acc-muted">
                      {((meta.page || 1) - 1) * (meta.perPage || 10) + index + 1}
                    </td>
                    <td>
                      <strong>{m.market_name}</strong>
                      <NewBadge show={recentCodes.includes(m.item_code)} />
                    </td>
                    <td>
                      <strong className="dash-cell-name">{m.item_code}</strong>
                      <div className="acc-muted" style={{ fontSize: '0.85em' }}>{m.type_description}</div>
                    </td>
                    <td>
                      <div><strong>{m.color_code}</strong></div>
                      <div className="acc-muted" style={{ fontSize: '0.85em' }}>{m.color_description}</div>
                    </td>
                    <td>
                      <span className="motor-badge is-class">
                        {m.class}
                      </span>
                    </td>
                    <td className="acc-muted" style={{ fontSize: '0.88em' }}>
                      {m.start_date} {m.end_date ? `s/d ${m.end_date}` : '(Aktif)'}
                    </td>
                    <td className="col-aksi">
                      <div className="dash-actions">
                        <IconButton
                          id={`btn-motor-detail-${m.id}`}
                          data-testid="button-detail-data-motor"
                          icon="view"
                          label="Detail Motor"
                          tone="amber"
                          compact
                          onClick={() => setDetailRow(m)}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pager
            page={meta.page}
            lastPage={meta.lastPage}
            total={meta.total}
            unit="motor"
            onPage={setPage}
          />
        </>
      )}

      {detailRow && (
        <DetailModal
          title="Detail Motor"
          items={[
            ['Kode Tipe', detailRow.type_code],
            ['Deskripsi Tipe', detailRow.type_description],
            ['Kode Warna', detailRow.color_code],
            ['Deskripsi Warna', detailRow.color_description],
            ['Nama Pasar', detailRow.market_name],
            ['Kelas', detailRow.class],
            ['Periode', `${detailRow.start_date} ${detailRow.end_date ? `s/d ${detailRow.end_date}` : '(Aktif)'}`],
          ]}
          onClose={() => setDetailRow(null)}
        />
      )}

      {importOpen && (
        <ImportModal
          title="Import Data Motor"
          description="Pilih berkas .utc (maksimal 500KB). Format kolom dipisah titik koma (;), atau unduh template di bawah."
          allowedExtensions={['utc']}
          maxSizeBytes={500 * 1024}
          onImport={importMotors}
          templateAction={{
            label: 'Unduh Template (.utc)',
            onDownload: downloadMotorUtcTemplate,
          }}
          onSuccess={(res) => {
            const addedCodes = (res?.data?.imported ?? [])
              .filter((item) => !item?.aksi || item.aksi === 'ditambahkan')
              .map((item) => item?.item_code)
              .filter(Boolean);
            setRecentCodes(addedCodes);
            setSuccess(res?.message || 'Data motor berhasil diimpor.');
            setPage(1);
            fetchMotors(1, query);
          }}
          onClose={() => setImportOpen(false)}
        />
      )}
    </div>
  );
}
