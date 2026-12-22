import { useMemo, useState } from 'react';
import Icon from '../../../shared/components/Icon';

const numFmt = (n) => new Intl.NumberFormat('id-ID').format(Number(n) || 0);

export default function StokMenipisCard({
  raw,
  batas,
  onChangeBatas,
  onInfo,
  onViewAll,
}) {
  const [statusTab, setStatusTab] = useState('all'); // 'all' | 'habis' | 'menipis'
  const [search, setSearch] = useState('');

  const items = useMemo(() => (Array.isArray(raw?.items) ? raw.items : []), [raw]);
  const activeBatas = raw?.batas ?? batas;

  const habisCount = useMemo(
    () => items.filter((s) => Number(s.stok_tersedia ?? 0) === 0).length,
    [items],
  );
  const menipisCount = items.length - habisCount;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((s) => {
      const avail = Number(s.stok_tersedia ?? 0);
      if (statusTab === 'habis' && avail !== 0) return false;
      if (statusTab === 'menipis' && avail === 0) return false;
      if (!q) return true;
      const text = `${s.motor?.market_name ?? ''} ${s.motor?.color_description ?? ''} ${s.item_code ?? ''} ${s.dealer?.dealer_name ?? ''}`.toLowerCase();
      return text.includes(q);
    });
  }, [items, statusTab, search]);

  return (
    <div className="dash-card dash-card-wide">
      <div className="dash-card-head">
        <h3>
          <Icon name="box" size={17} /> Peringatan Stok Menipis
          <button
            id="btn-info-peringatan-stok-menipis"
            data-testid="button-info-peringatan-stok-menipis"
            type="button"
            className="motor-info-btn"
            title="Info Peringatan Stok Menipis"
            aria-label="Info Peringatan Stok Menipis"
            onClick={() =>
              onInfo({
                title: 'Peringatan Stok Menipis',
                desc: `Daftar tipe motor dengan stok tersedia ≤ ${activeBatas} unit.`,
                infoItems: [
                  ['Batas Stok Menipis', `≤ ${numFmt(activeBatas)} unit`, false],
                  ['Total Item Terdampak', `${numFmt(items.length)} item`],
                  ['Stok Habis (0)', `${numFmt(habisCount)} item`, false],
                  ['Stok Menipis (1–' + activeBatas + ')', `${numFmt(menipisCount)} item`, false],
                ],
              })
            }
          >
            i
          </button>
        </h3>
        <button
          id="btn-lihat-semua-stok-menipis"
          data-testid="button-lihat-semua-stok-menipis"
          type="button"
          className="dash-link"
          onClick={onViewAll}
        >
          Lihat stok
        </button>
      </div>

      <div className="dash-toolbar" style={{ marginBottom: 10 }}>
        <div className="dash-tabs" role="tablist" aria-label="Filter status stok menipis" style={{ marginBottom: 0 }}>
          {[
            ['all', `Semua (${numFmt(items.length)})`],
            ['habis', `Habis (${numFmt(habisCount)})`],
            ['menipis', `Menipis (${numFmt(menipisCount)})`],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={statusTab === key}
              data-testid={`tab-stok-menipis-${key}`}
              className={`dash-tab${statusTab === key ? ' active' : ''}`}
              onClick={() => setStatusTab(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <select
          id="stok-menipis-batas"
          data-testid="select-stok-menipis-batas"
          className="dash-input dash-select-filter"
          value={batas}
          aria-label="Batas stok menipis"
          onChange={(e) => onChangeBatas(Number(e.target.value))}
        >
          <option value={1}>Batas: ≤ 1 unit</option>
          <option value={3}>Batas: ≤ 3 unit</option>
          <option value={5}>Batas: ≤ 5 unit</option>
          <option value={10}>Batas: ≤ 10 unit</option>
        </select>

        <div className="motor-filter-group" style={{ flex: 1, minWidth: 200 }}>
          <input
            type="search"
            data-testid="input-stok-menipis-search"
            className="dash-input dash-widget-search"
            style={{ marginBottom: 0 }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari model, warna, kode item, atau dealer..."
          />
          {search && (
            <button
              type="button"
              data-testid="button-clear-stok-menipis-search"
              className="motor-filter-clear"
              title="Hapus pencarian"
              aria-label="Hapus pencarian"
              onClick={() => setSearch('')}
            >
              <Icon name="close" size={15} strokeWidth={2.2} />
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="dash-empty">Tidak ada item stok menipis yang cocok.</p>
      ) : (
        <>
          <div className="dash-stok-list">
            {filtered.map((s, i) => {
              const avail = Number(s.stok_tersedia ?? 0);
              const proses = Number(s.stok_dalam_proses ?? 0);
              const transit = Number(s.stok_dalam_perjalanan ?? 0);
              return (
                <button
                  type="button"
                  key={s.id ?? `${s.dealer_id}-${s.item_code}-${i}`}
                  data-testid={`button-stok-menipis-item-${s.id ?? i}`}
                  className="dash-row dash-row-compact dash-row-clickable"
                  onClick={onViewAll}
                >
                  <span className="dash-row-icon"><Icon name="box" size={14} /></span>
                  <div className="dash-row-body">
                    <span>
                      {s.motor?.market_name ?? s.item_code ?? '-'}
                      {s.motor?.color_description ? ` · ${s.motor.color_description}` : ''}
                    </span>
                    <small>
                      {s.item_code ?? '-'}
                      {s.dealer?.dealer_name ? ` · ${s.dealer.dealer_name}` : ''}
                      {proses > 0 ? ` · Proses: ${numFmt(proses)}` : ''}
                      {transit > 0 ? ` · Perjalanan: ${numFmt(transit)}` : ''}
                    </small>
                  </div>
                  <span className={`dash-status ${avail === 0 ? 'ditolak' : 'pending'}`}>
                    {avail === 0 ? 'Habis (0)' : `Sisa ${numFmt(avail)}`}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="dash-more" style={{ marginTop: 8 }}>
            Menampilkan {numFmt(filtered.length)} dari {numFmt(items.length)} item (batas ≤ {numFmt(activeBatas)} unit)
          </p>
        </>
      )}
    </div>
  );
}
