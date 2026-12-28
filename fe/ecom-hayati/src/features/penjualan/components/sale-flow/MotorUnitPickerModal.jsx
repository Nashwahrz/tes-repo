import { useEffect, useState } from 'react';
import Modal from '../../../../shared/components/Modal';
import Loading from '../../../../shared/components/Loading';
import Icon from '../../../../shared/components/Icon';
import Pager from '../../../../shared/components/Pager';
import MotorFilterToolbar, { useMotorFilter } from '../../../motor/components/MotorFilterToolbar';
import { formatRp } from '../../../motor/utils/formatters';

const PAGE_SIZE = 10;

const mapUnitRow = (u) => ({
  marketName: u.motor?.market_name || u.item_code || '',
  color: u.motor?.color_description || '',
  searchText: `${u.item_code ?? ''} ${u.motor?.market_name ?? ''} ${u.motor?.color_description ?? ''} ${u.nomor_rangka ?? ''} ${u.nomor_mesin ?? ''}`,
});

export default function MotorUnitPickerModal({
  units = [],
  loading = false,
  selectedUnitId = '',
  onSelect,
  onClose,
}) {
  const [page, setPage] = useState(1);

  const {
    search,
    setSearch,
    marketFilter,
    setMarketFilter,
    colorFilter,
    setColorFilter,
    marketOptions,
    colorOptions,
    filteredRows,
    resetFilters,
    hasActiveFilter,
  } = useMotorFilter(units, mapUnitRow);

  useEffect(() => {
    setPage(1);
  }, [search, marketFilter, colorFilter]);

  const lastPage = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, lastPage);
  const pageRows = filteredRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <Modal onClose={onClose} style={{ maxWidth: 900, width: '95vw' }}>
      <div className="dash-modal-head">
        <div>
          <h3>Pilih Unit Motor Tersedia</h3>
          <div className="acc-muted" style={{ fontSize: 12.5, marginTop: 2 }}>
            Pilih 1 unit motor berstatus Tersedia untuk transaksi penjualan ({filteredRows.length} unit)
          </div>
        </div>
        <button
          id="btn-sale-unit-modal-close"
          data-testid="button-sale-unit-modal-close"
          type="button"
          className="dash-modal-close"
          aria-label="Tutup"
          title="Tutup"
          onClick={onClose}
        >
          <Icon name="close" size={16} strokeWidth={2.2} />
        </button>
      </div>

      <MotorFilterToolbar
        style={{ marginTop: 12, marginBottom: 10 }}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari nama pasar, warna, kode item, rangka, atau mesin..."
        searchTestId="input-sale-unit-search"
        marketFilter={marketFilter}
        marketOptions={marketOptions}
        onMarketChange={setMarketFilter}
        marketTestId="select-sale-unit-market"
        colorFilter={colorFilter}
        colorOptions={colorOptions}
        onColorChange={setColorFilter}
        colorTestId="select-sale-unit-color"
      >
        {hasActiveFilter && (
          <button
            id="btn-sale-unit-filter-reset"
            data-testid="button-sale-unit-filter-reset"
            type="button"
            className="dash-btn outline sm"
            onClick={resetFilters}
          >
            Reset
          </button>
        )}
      </MotorFilterToolbar>

      {loading ? (
        <Loading rows={5} />
      ) : filteredRows.length === 0 ? (
        <p className="dash-empty">
          {hasActiveFilter ? 'Unit motor tidak ditemukan.' : 'Belum ada unit motor berstatus Tersedia.'}
        </p>
      ) : (
        <>
          <div className="dash-table-wrap" style={{ maxHeight: 380, overflowY: 'auto' }}>
            <table className="dash-table">
              <thead>
                <tr>
                  <th style={{ width: 44, textAlign: 'center' }}>No</th>
                  <th>Motor & Warna</th>
                  <th>No. Rangka / Mesin</th>
                  <th>Harga Dasar</th>
                  <th style={{ width: 96, textAlign: 'center' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((u, idx) => {
                  const isSelected = String(u.id) === String(selectedUnitId);
                  const priceObj = u.motor_price ?? u.motor_prices?.[0];
                  return (
                    <tr key={u.id}>
                      <td style={{ textAlign: 'center' }} className="acc-muted">
                        {(safePage - 1) * PAGE_SIZE + idx + 1}
                      </td>
                      <td>
                        <div><strong>{u.motor?.market_name || u.item_code || '-'}</strong></div>
                        <div className="acc-muted motor-subtext">
                          {u.item_code || '-'}
                          {u.motor?.color_description ? ` · ${u.motor.color_description}` : ''}
                        </div>
                      </td>
                      <td>
                        <div><strong>{u.nomor_rangka || '-'}</strong></div>
                        <div className="acc-muted motor-subtext">Mesin: {u.nomor_mesin || '-'}</div>
                      </td>
                      <td className="motor-nowrap">
                        {priceObj?.harga_kosong != null ? formatRp(priceObj.harga_kosong) : '-'}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button
                          id={`btn-pick-sale-unit-${u.id}`}
                          type="button"
                          data-testid={`btn-pick-sale-unit-${u.id}`}
                          className={`dash-btn sm ${isSelected ? 'ok' : 'solid'}`}
                          onClick={() => {
                            onSelect?.(u);
                            onClose?.();
                          }}
                        >
                          {isSelected ? 'Dipilih' : 'Pilih'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Pager
            page={safePage}
            lastPage={lastPage}
            total={filteredRows.length}
            unit="unit"
            onPage={setPage}
          />
        </>
      )}
    </Modal>
  );
}
