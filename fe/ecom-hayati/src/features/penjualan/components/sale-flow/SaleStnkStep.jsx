import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../../../../shared/components/Icon';
import { nameOf } from '../../../konsumen/form/konsumenFormConfig';

function SearchableGeoSelect({
  id,
  value = '',
  options = [],
  placeholder = 'Pilih...',
  searchPlaceholder = 'Cari...',
  disabled = false,
  onChange,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const selectedLabel = useMemo(() => nameOf(options, value), [options, value]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => String(o.name ?? '').toLowerCase().includes(q));
  }, [options, query]);

  return (
    <div ref={wrapRef} className="penjualan-geo-wrap">
      <button
        id={id}
        type="button"
        disabled={disabled}
        className={`dash-input penjualan-geo-trigger${selectedLabel ? '' : ' is-placeholder'}`}
        onClick={() => {
          if (disabled) return;
          setQuery('');
          setOpen((v) => !v);
        }}
      >
        <span className="penjualan-geo-trigger-label">
          {selectedLabel || placeholder}
        </span>
        <span className="penjualan-geo-trigger-icons">
          {value && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              aria-label="Hapus pilihan"
              className="penjualan-geo-clear"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
                setOpen(false);
              }}
            >
              <Icon name="close" size={13} />
            </span>
          )}
          <Icon name="chevron" size={14} />
        </span>
      </button>

      {open && !disabled && (
        <div className="penjualan-geo-dropdown">
          <input
            type="search"
            className="dash-input penjualan-geo-search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
          />
          <div className="penjualan-geo-list">
            {filtered.length === 0 ? (
              <div className="acc-muted penjualan-geo-empty">
                Tidak ditemukan.
              </div>
            ) : (
              filtered.map((o) => {
                const active = String(o.kode) === String(value);
                return (
                  <button
                    key={o.kode}
                    type="button"
                    className={`penjualan-geo-option${active ? ' is-active' : ''}`}
                    onClick={() => {
                      onChange(String(o.kode));
                      setOpen(false);
                    }}
                  >
                    {o.name}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function SaleStnkStep({
  stnkSame,
  onToggleSame,
  stnkForm,
  activeStnk,
  master,
  onChangeField,
  onBack,
  onNext,
}) {
  return (
    <div className="dash-form">
      <div className="dash-card-head">
        <h3>2. Data STNK</h3>
        <button
          id="btn-sale-stnk-back"
          data-testid="button-sale-stnk-back"
          type="button"
          className="dash-btn outline sm"
          onClick={onBack}
        >
          ← Kembali
        </button>
      </div>

      <div className="dash-form-group konsumen-sale-toggle-box">
        <div>
          <strong>Apakah data STNK sesuai dengan KTP?</strong>
          <div className="acc-muted konsumen-sale-subhint">
            {stnkSame
              ? 'Ya — data STNK diambil otomatis dari data KTP konsumen.'
              : 'Tidak — isi data pemilik STNK di bawah ini.'}
          </div>
        </div>
        <span className="dash-switch-cell">
          <button
            id="toggle-stnk-sama-ktp"
            data-testid="toggle-stnk-sama-ktp"
            type="button"
            role="switch"
            aria-checked={stnkSame}
            aria-label="Apakah data STNK sesuai dengan KTP"
            className="dash-switch-btn"
            onClick={onToggleSame}
          />
          <span className={`dash-status ${stnkSame ? 'aktif' : 'nonaktif'}`}>
            {stnkSame ? 'Ya' : 'Tidak'}
          </span>
        </span>
      </div>

      {stnkSame ? (
        <dl className="dash-detail konsumen-sale-detail">
          <div><dt>NIK STNK</dt><dd><strong>{activeStnk.stnk_nik || '-'}</strong></dd></div>
          <div><dt>Nama STNK</dt><dd><strong>{activeStnk.stnk_name || '-'}</strong></dd></div>
          <div><dt>No. Telp</dt><dd>{activeStnk.stnk_phone || '-'}</dd></div>
          <div><dt>RT / RW</dt><dd>{activeStnk.stnk_rt || '-'} / {activeStnk.stnk_rw || '-'}</dd></div>
          <div><dt>Alamat STNK</dt><dd>{activeStnk.stnk_address || '-'}</dd></div>
          <div><dt>Provinsi</dt><dd>{nameOf(master.provinsi, activeStnk.stnk_fk_provinsi) || activeStnk.stnk_fk_provinsi || '-'}</dd></div>
          <div><dt>Kabupaten / Kota</dt><dd>{nameOf(master.kabupaten, activeStnk.stnk_fk_kabupaten_kota) || activeStnk.stnk_fk_kabupaten_kota || '-'}</dd></div>
          <div><dt>Kecamatan</dt><dd>{nameOf(master.kecamatan, activeStnk.stnk_fk_kecamatan) || activeStnk.stnk_fk_kecamatan || '-'}</dd></div>
          <div><dt>Kelurahan / Desa</dt><dd>{nameOf(master.kelurahan, activeStnk.stnk_fk_kelurahan) || activeStnk.stnk_fk_kelurahan || '-'}</dd></div>
        </dl>
      ) : (
        <>
          <div className="dash-form-row">
            <div className="dash-form-group">
              <label htmlFor="stnk-nik">NIK STNK *</label>
              <input
                id="stnk-nik"
                data-testid="input-stnk-nik"
                className="dash-input"
                maxLength={16}
                value={stnkForm.stnk_nik}
                onChange={(e) => onChangeField('stnk_nik', e.target.value.replace(/\D/g, ''))}
                placeholder="16 digit NIK"
              />
            </div>
            <div className="dash-form-group">
              <label htmlFor="stnk-name">Nama di STNK *</label>
              <input
                id="stnk-name"
                data-testid="input-stnk-name"
                className="dash-input"
                value={stnkForm.stnk_name}
                onChange={(e) => onChangeField('stnk_name', e.target.value)}
                placeholder="Nama lengkap sesuai STNK"
              />
            </div>
          </div>

          <div className="dash-form-group">
            <label htmlFor="stnk-address">Alamat STNK *</label>
            <input
              id="stnk-address"
              data-testid="input-stnk-address"
              className="dash-input"
              value={stnkForm.stnk_address}
              onChange={(e) => onChangeField('stnk_address', e.target.value)}
              placeholder="Alamat lengkap STNK"
            />
          </div>

          <div className="dash-form-row">
            <div className="dash-form-group">
              <label htmlFor="stnk-rt">RT</label>
              <input
                id="stnk-rt"
                className="dash-input"
                maxLength={3}
                value={stnkForm.stnk_rt}
                onChange={(e) => onChangeField('stnk_rt', e.target.value.replace(/\D/g, ''))}
                placeholder="001"
              />
            </div>
            <div className="dash-form-group">
              <label htmlFor="stnk-rw">RW</label>
              <input
                id="stnk-rw"
                className="dash-input"
                maxLength={3}
                value={stnkForm.stnk_rw}
                onChange={(e) => onChangeField('stnk_rw', e.target.value.replace(/\D/g, ''))}
                placeholder="002"
              />
            </div>
          </div>

          <div className="dash-form-row">
            <div className="dash-form-group">
              <label htmlFor="stnk-provinsi">Provinsi</label>
              <SearchableGeoSelect
                id="stnk-provinsi"
                value={stnkForm.stnk_fk_provinsi}
                options={master.provinsi}
                placeholder="Pilih provinsi..."
                searchPlaceholder="Cari provinsi..."
                onChange={(val) => onChangeField('stnk_fk_provinsi', val)}
              />
            </div>
            <div className="dash-form-group">
              <label htmlFor="stnk-kabupaten">Kabupaten / Kota</label>
              <SearchableGeoSelect
                id="stnk-kabupaten"
                value={stnkForm.stnk_fk_kabupaten_kota}
                options={master.kabupaten}
                disabled={!stnkForm.stnk_fk_provinsi}
                placeholder={stnkForm.stnk_fk_provinsi ? 'Pilih kabupaten/kota...' : 'Pilih provinsi dulu'}
                searchPlaceholder="Cari kabupaten/kota..."
                onChange={(val) => onChangeField('stnk_fk_kabupaten_kota', val)}
              />
            </div>
          </div>

          <div className="dash-form-row">
            <div className="dash-form-group">
              <label htmlFor="stnk-kecamatan">Kecamatan</label>
              <SearchableGeoSelect
                id="stnk-kecamatan"
                value={stnkForm.stnk_fk_kecamatan}
                options={master.kecamatan}
                disabled={!stnkForm.stnk_fk_kabupaten_kota}
                placeholder={stnkForm.stnk_fk_kabupaten_kota ? 'Pilih kecamatan...' : 'Pilih kabupaten/kota dulu'}
                searchPlaceholder="Cari kecamatan..."
                onChange={(val) => onChangeField('stnk_fk_kecamatan', val)}
              />
            </div>
            <div className="dash-form-group">
              <label htmlFor="stnk-kelurahan">Kelurahan / Desa</label>
              <SearchableGeoSelect
                id="stnk-kelurahan"
                value={stnkForm.stnk_fk_kelurahan}
                options={master.kelurahan}
                disabled={!stnkForm.stnk_fk_kecamatan}
                placeholder={stnkForm.stnk_fk_kecamatan ? 'Pilih kelurahan/desa...' : 'Pilih kecamatan dulu'}
                searchPlaceholder="Cari kelurahan/desa..."
                onChange={(val) => onChangeField('stnk_fk_kelurahan', val)}
              />
            </div>
          </div>

          <div className="dash-form-row">
            <div className="dash-form-group">
              <label htmlFor="stnk-phone">No. Telp STNK</label>
              <input
                id="stnk-phone"
                data-testid="input-stnk-phone"
                className="dash-input"
                maxLength={20}
                value={stnkForm.stnk_phone}
                onChange={(e) => onChangeField('stnk_phone', e.target.value.replace(/\D/g, ''))}
                placeholder="08..."
              />
            </div>
            <div className="dash-form-group">
              <label htmlFor="stnk-relation">Hubungan dengan Konsumen</label>
              <input
                id="stnk-relation"
                data-testid="input-stnk-relation"
                className="dash-input"
                value={stnkForm.stnk_relation}
                onChange={(e) => onChangeField('stnk_relation', e.target.value)}
                placeholder="Contoh: Istri, Suami, Anak, Orang Tua"
              />
            </div>
          </div>
        </>
      )}

      <div className="dash-modal-actions">
        <button
          id="btn-sale-stnk-prev"
          data-testid="button-sale-stnk-prev"
          type="button"
          className="dash-btn outline"
          onClick={onBack}
        >
          ← Kembali
        </button>
        <button
          id="btn-stnk-next"
          data-testid="btn-stnk-next"
          type="button"
          className="dash-btn solid"
          onClick={onNext}
        >
          Next →
        </button>
      </div>
    </div>
  );
}
