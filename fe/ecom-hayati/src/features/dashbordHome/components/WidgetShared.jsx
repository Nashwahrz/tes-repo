import { useState } from 'react';
import Icon from '../../../shared/components/Icon';
import DetailModal from '../../../shared/components/DetailModal';
import { labelize, numFmt, rupiah, slugify, unwrap } from '../utils/widgetFormatters';

export function InfoBtn({ title, onClick }) {
  const slug = slugify(title);
  return (
    <button
      id={`btn-info-${slug}`}
      data-testid={`button-info-${slug}`}
      type="button"
      className="motor-info-btn"
      title={`Info ${title}`}
      aria-label={`Info ${title}`}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      i
    </button>
  );
}

export function BreakdownCard({
  title,
  icon,
  raw,
  infoDesc,
  onInfo,
  onAction,
  actionLabel,
  onItemClick,
  searchable = false,
}) {
  const slug = slugify(title);
  const [search, setSearch] = useState('');
  const d = unwrap(raw);
  const allList = Array.isArray(d)
    ? d
    : d && typeof d === 'object'
      ? Object.entries(d)
          .filter(([, v]) => typeof v !== 'object' || v === null)
          .map(([k, v]) => ({ label: labelize(k), value: v }))
      : [];

  const q = search.trim().toLowerCase();
  const list = q
    ? allList.filter((item) =>
        String(item.label ?? item.status ?? item.metode_pembayaran ?? item.metode ?? item.name ?? '')
          .toLowerCase()
          .includes(q),
      )
    : allList;

  return (
    <div className="dash-card">
      <div className="dash-card-head">
        <h3>
          <Icon name={icon} size={17} /> {title}
          <InfoBtn title={title} onClick={() => onInfo({ title, desc: infoDesc, raw })} />
        </h3>
        {onAction && (
          <button
            id={`btn-lihat-semua-${slug}`}
            data-testid={`button-lihat-semua-${slug}`}
            type="button"
            className="dash-link"
            onClick={onAction}
          >
            {actionLabel || 'Lihat semua'}
          </button>
        )}
      </div>
      {searchable && allList.length > 4 && (
        <input
          type="search"
          className="dash-input dash-widget-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={`Filter ${title.toLowerCase()}...`}
        />
      )}
      {list.length === 0 ? (
        <p className="dash-empty">Belum ada data.</p>
      ) : (
        <div className="dash-kv-list">
          {list.map((item, idx) => {
            const label =
              item.label ?? item.status ?? item.metode_pembayaran ?? item.metode ?? item.name ?? `#${idx + 1}`;
            const count = item.total ?? item.jumlah ?? item.count ?? item.value;
            const amount = item.total_nominal ?? item.nominal ?? item.total_bayar ?? item.omzet;
            const formattedCount =
              typeof count === 'number' || (typeof count === 'string' && count !== '' && !Number.isNaN(Number(count)))
                ? numFmt(count)
                : String(count ?? '-');

            if (onItemClick) {
              return (
                <button
                  type="button"
                  key={label}
                  id={`btn-${slug}-${slugify(label)}`}
                  data-testid={`button-${slug}-${slugify(label)}`}
                  className="dash-row dash-row-compact dash-row-clickable"
                  onClick={() => onItemClick(item)}
                >
                  <div className="dash-row-body">
                    <span>{label}</span>
                    {amount !== undefined && amount !== null && <small>{rupiah(amount)}</small>}
                  </div>
                  <strong className="dash-row-right">{formattedCount}</strong>
                </button>
              );
            }
            return (
              <div className="dash-row dash-row-compact" key={label}>
                <div className="dash-row-body">
                  <span>{label}</span>
                  {amount !== undefined && amount !== null && <small>{rupiah(amount)}</small>}
                </div>
                <strong className="dash-row-right">{formattedCount}</strong>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function KpiGrid({ cards, onSelect, onInfo }) {
  if (cards.length === 0) return null;
  return (
    <div className="dash-stats dash-kpi-grid">
      {cards.map((s) => (
        <div
          key={s.label}
          id={`card-kpi-${slugify(s.label)}`}
          data-testid={`card-kpi-${slugify(s.label)}`}
          role="button"
          tabIndex={0}
          className={`dash-stat tone-${s.tone} dash-stat-btn`}
          onClick={() => onSelect(s.target)}
          onKeyDown={(e) => e.key === 'Enter' && onSelect(s.target)}
        >
          <span className="dash-stat-icon"><Icon name={s.icon} size={22} /></span>
          <div className="dash-stat-body">
            <div className="dash-stat-top">
              <small>{s.label}</small>
              <InfoBtn
                title={s.label}
                onClick={() =>
                  onInfo({
                    title: s.label,
                    desc: s.desc,
                    fullValue: s.fullValue,
                    infoItems: s.infoItems,
                    raw: s.raw,
                  })
                }
              />
            </div>
            <strong title={s.fullValue}>{s.value}</strong>
            <em>{s.hint}</em>
          </div>
        </div>
      ))}
    </div>
  );
}

export function WidgetInfoModal({ infoModal, dealerName, filters, onClose }) {
  if (!infoModal) return null;
  return (
    <DetailModal
      title={`Informasi — ${infoModal.title}`}
      items={[
        ['Keterangan', infoModal.desc || '-', false],
        ...(infoModal.fullValue ? [['Nilai Lengkap', infoModal.fullValue]] : []),
        ['Filter Dealer', dealerName || 'Semua Dealer', false],
        [
          'Periode Tanggal',
          filters?.tanggal_dari || filters?.tanggal_sampai
            ? `${filters.tanggal_dari || '...'} s/d ${filters.tanggal_sampai || '...'}`
            : 'Semua Tanggal',
          false,
        ],
        ...(infoModal.infoItems
          ? infoModal.infoItems
          : infoModal.raw && typeof unwrap(infoModal.raw) === 'object' && !Array.isArray(unwrap(infoModal.raw))
            ? Object.entries(unwrap(infoModal.raw))
                .filter(([, v]) => typeof v !== 'object' || v === null)
                .map(([k, v]) => {
                  const isNum =
                    typeof v === 'number' ||
                    (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v)));
                  const isMoney = /(harga|bayar|omzet|diskon|nominal|tagihan|uang|nilai)/i.test(k);
                  const formatted = isNum
                    ? isMoney
                      ? rupiah(v)
                      : numFmt(v)
                    : String(v ?? '-');
                  return [labelize(k), formatted, false];
                })
            : []),
      ]}
      onClose={onClose}
    />
  );
}
