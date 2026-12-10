import { useEffect, useMemo, useState } from 'react';
import {
  getHistoryDistributeUnit,
  getReturnBatchDetail,
  confirmDistributionMotorUnits,
  confirmMotorUnitReturns,
  errorMessage,
} from '../../../../../api/authServices';
import Modal from '../../../../../shared/components/Modal';
import Loading, { Spin } from '../../../../../shared/components/Loading';
import Icon from '../../../../../shared/components/Icon';
import MotorFilterToolbar, { useMotorFilter } from '../../../components/MotorFilterToolbar';

const MODE_CONFIG = {
  distribution: {
    title: 'Konfirmasi & Cek Unit Distribusi',
    fetchUnits: getHistoryDistributeUnit,
    submitBatch: confirmDistributionMotorUnits,
    rejectAction: 'RETURN',
    rejectLabel: 'Return',
    payloadKey: 'returned_items',
    accDesc: 'Terima',
    rejectDesc: 'Return',
    missingNoteMsg: 'Harap isi alasan return untuk setiap unit yang dipilih Return.',
    emptyMsg: 'Daftar unit untuk batch ini belum tersedia. Anda tetap dapat langsung mengonfirmasi penerimaan batch.',
    notePlaceholder: 'Wajib: alasan return...',
    showReturnReason: false,
    countLabel: (target, rows) => `${target?.total_units ?? rows.length} unit`,
  },
  return: {
    title: 'Konfirmasi & Cek Unit Retur',
    fetchUnits: getReturnBatchDetail,
    submitBatch: confirmMotorUnitReturns,
    rejectAction: 'REJECT',
    rejectLabel: 'Tolak',
    payloadKey: 'rejected_items',
    accDesc: 'Terima Retur',
    rejectDesc: 'Tolak',
    missingNoteMsg: 'Harap isi alasan penolakan untuk setiap unit yang dipilih Tolak.',
    emptyMsg: 'Tidak ada unit berstatus menunggu konfirmasi retur pada batch ini.',
    notePlaceholder: 'Wajib: alasan tolak...',
    showReturnReason: true,
    countLabel: (target, rows) => `${target?.returned_count ?? rows.length} unit retur`,
  },
};

const mapUnitRow = (u) => {
  const unit = u.unit ?? u;
  const motor = unit.motor ?? u.motor ?? {};
  return {
    marketName: motor.market_name ?? '',
    color: motor.color_description ?? '',
    searchText: `${unit.item_code ?? ''} ${motor.market_name ?? ''} ${motor.color_description ?? ''} ${unit.nomor_rangka ?? ''} ${unit.nomor_mesin ?? ''} ${u.return_reason ?? ''}`,
  };
};


export default function MotorDistributionConfirmModal({
  target,
  mode = 'distribution',
  canConfirm = true,
  canReturn = true,
  onSuccess,
  onClose,
}) {
  const cfg = MODE_CONFIG[mode] ?? MODE_CONFIG.distribution;
  const batchCode = target?.batch_code || '';
  const defaultAction = canConfirm ? 'ACC' : cfg.rejectAction;

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [decisions, setDecisions] = useState({});
  const [batchNote, setBatchNote] = useState('');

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
  } = useMotorFilter(rows, mapUnitRow);

  const loadUnits = async () => {
    if (!batchCode) return;
    setLoading(true);
    setError('');
    try {
      const res = await cfg.fetchUnits(batchCode);
      setRows(res.rows);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setDecisions({});
    setBatchNote('');
    resetFilters();
    loadUnits();
  }, [batchCode, mode]);

  const getUnitId = (u, idx) => u.motor_unit_id ?? u.unit?.id ?? u.id ?? idx;

  const setUnitDecision = (unitId, patch) => {
    setDecisions((prev) => {
      const cur = prev[unitId] ?? { id: unitId, action: defaultAction, note: '' };
      return {
        ...prev,
        [unitId]: { ...cur, id: unitId, ...patch },
      };
    });
  };

  const resetAllAcc = () => {
    setDecisions({});
  };

  const resolvedEntries = useMemo(
    () =>
      rows.map((u, idx) => {
        const unitId = getUnitId(u, idx);
        return decisions[unitId] ?? { id: unitId, action: defaultAction, note: '' };
      }),
    [rows, decisions, defaultAction],
  );

  const summary = useMemo(() => {
    const rejectList = resolvedEntries.filter((e) => e.action === cfg.rejectAction);
    const accCount = Math.max(0, rows.length - rejectList.length);
    return {
      rejectList,
      rejectCount: rejectList.length,
      accCount,
    };
  }, [resolvedEntries, rows.length, cfg.rejectAction]);

  const submitConfirm = async () => {
    if (!batchCode) return;

    const missingNote = summary.rejectList.find((e) => !e.note?.trim());
    if (missingNote) {
      setError(cfg.missingNoteMsg);
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const payload = {
        ...(batchNote.trim() ? { catatan: batchNote.trim() } : {}),
        ...(summary.rejectList.length > 0
          ? {
              [cfg.payloadKey]: summary.rejectList.map((e) => ({
                motor_unit_id: e.id,
                reason: e.note.trim(),
              })),
            }
          : {}),
      };

      const res = await cfg.submitBatch(payload, batchCode);
      onSuccess?.(res);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (!target) return null;

  return (
    <Modal
      onClose={submitting ? undefined : onClose}
      dismissOnBackdrop={!submitting}
      style={{ maxWidth: 940, width: '95vw' }}
    >
      <div className="dash-modal-head">
        <div>
          <h3>{cfg.title}</h3>
          <div className="acc-muted" style={{ fontSize: 12.5, marginTop: 2 }}>
            Batch <strong>{batchCode}</strong>
            {target.dealer_name ? ` · ${target.dealer_name}` : ''} ({cfg.countLabel(target, rows)})
          </div>
        </div>
        {!submitting && (
          <button
            type="button"
            data-testid="btn-motor-dist-confirm-close"
            className="dash-modal-close"
            onClick={onClose}
            aria-label="Tutup"
            title="Tutup"
          >
            <Icon name="close" size={16} strokeWidth={2.2} />
          </button>
        )}
      </div>

      {error && <div className="motor-alert-error" style={{ marginTop: 10 }}>{error}</div>}

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
          marginTop: 12,
          marginBottom: 8,
        }}
      >
        <div style={{ fontSize: 13, color: '#334155' }}>
          Default semua unit berstatus <strong>{canConfirm ? cfg.accDesc : cfg.rejectDesc}</strong>.
          Ubah ke <strong>{cfg.rejectLabel}</strong> dan isi alasan jika ada unit yang bermasalah.
        </div>
        {canConfirm && summary.rejectCount > 0 && (
          <button
            type="button"
            className="dash-btn outline sm"
            onClick={resetAllAcc}
            disabled={submitting}
          >
            Reset ke ACC Semua
          </button>
        )}
      </div>

      {loading ? (
        <Loading rows={4} />
      ) : rows.length === 0 ? (
        <p className="dash-empty">{cfg.emptyMsg}</p>
      ) : (
        <>
          <MotorFilterToolbar
            style={{ marginBottom: 10 }}
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Cari nama motor, warna, kode, rangka, atau mesin..."
            searchTestId="input-dist-confirm-search"
            marketFilter={marketFilter}
            marketOptions={marketOptions}
            onMarketChange={setMarketFilter}
            marketTestId="select-dist-confirm-market"
            colorFilter={colorFilter}
            colorOptions={colorOptions}
            onColorChange={setColorFilter}
            colorTestId="select-dist-confirm-color"
          />

          {filteredRows.length === 0 ? (
            <p className="dash-empty">Unit motor tidak ditemukan.</p>
          ) : (
            <div className="dash-table-wrap" style={{ maxHeight: 340, overflowY: 'auto' }}>
              <table className="dash-table">
                <thead>
                  <tr>
                    <th style={{ width: 44, textAlign: 'center' }}>No</th>
                    <th>Motor & Warna</th>
                    <th>No. Rangka / Mesin</th>
                    {cfg.showReturnReason && <th>Alasan Retur</th>}
                    <th style={{ width: 175, textAlign: 'center' }}>Keputusan</th>
                    {summary.rejectCount > 0 && <th style={{ width: 220 }}>Alasan {cfg.rejectLabel}</th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((u, idx) => {
                    const unit = u.unit ?? u;
                    const motor = unit.motor ?? u.motor ?? {};
                    const unitId = getUnitId(u, idx);
                    const dec = decisions[unitId] ?? { id: unitId, action: defaultAction, note: '' };
                    const isReject = dec.action === cfg.rejectAction;
                    const itemCode = unit.item_code || u.item_code || '-';
                    const marketName = motor.market_name || itemCode;
                    const colorDesc = motor.color_description || '';
                    const noRangka = unit.nomor_rangka || '-';
                    const noMesin = unit.nomor_mesin || '-';

                    return (
                      <tr key={u.id ?? unitId ?? idx}>
                        <td style={{ textAlign: 'center' }} className="acc-muted">{idx + 1}</td>
                        <td>
                          <div><strong>{marketName}</strong></div>
                          <div className="acc-muted motor-subtext">
                            {itemCode}
                            {colorDesc ? ` · ${colorDesc}` : ''}
                          </div>
                        </td>
                        <td>
                          <div className="motor-nowrap">Rangka: <strong>{noRangka}</strong></div>
                          <div className="acc-muted motor-subtext motor-nowrap">Mesin: {noMesin}</div>
                        </td>
                        {cfg.showReturnReason && (
                          <td>
                            <div className="dash-cell-clamp">{u.return_reason || u.catatan || '-'}</div>
                          </td>
                        )}
                        <td>
                          <div style={{ display: 'flex', justifyContent: 'center', gap: 6 }}>
                            {canConfirm && (
                              <button
                                type="button"
                                data-testid={`btn-unit-acc-${unitId}`}
                                className={`dash-btn sm ${!isReject ? 'ok' : 'ok-outline'}`}
                                disabled={submitting}
                                onClick={() => setUnitDecision(unitId, { action: 'ACC', note: '' })}
                              >
                                ACC
                              </button>
                            )}
                            {canReturn && (
                              <button
                                type="button"
                                data-testid={`btn-unit-return-${unitId}`}
                                className={`dash-btn sm ${isReject ? 'danger' : 'danger-outline'}`}
                                disabled={submitting}
                                onClick={() => setUnitDecision(unitId, { action: cfg.rejectAction })}
                              >
                                {cfg.rejectLabel}
                              </button>
                            )}
                          </div>
                        </td>
                        {summary.rejectCount > 0 && (
                          <td>
                            {isReject ? (
                              <input
                                type="text"
                                data-testid={`input-unit-note-${unitId}`}
                                className="dash-input"
                                style={{ marginBottom: 0, padding: '5px 8px', fontSize: 12.5 }}
                                maxLength={255}
                                value={dec.note}
                                disabled={submitting}
                                placeholder={cfg.notePlaceholder}
                                onChange={(e) => setUnitDecision(unitId, { note: e.target.value })}
                              />
                            ) : (
                              <span className="acc-muted">-</span>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <div className="dash-field" style={{ marginTop: 12, marginBottom: 0 }}>
        <label htmlFor="motor-dist-confirm-note">Catatan Batch (Opsional)</label>
        <textarea
          id="motor-dist-confirm-note"
          data-testid="input-motor-dist-confirm-note"
          className="dash-input"
          style={{ marginBottom: 0 }}
          rows={2}
          maxLength={255}
          value={batchNote}
          disabled={submitting}
          onChange={(e) => setBatchNote(e.target.value)}
          placeholder="Catatan batch secara keseluruhan (opsional)..."
        />
      </div>

      <div
        className="dash-modal-actions"
        style={{
          marginTop: 14,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div style={{ fontSize: 12.5, color: '#475569' }}>
          ACC: <strong>{summary.accCount}</strong> · {cfg.rejectLabel}:{' '}
          <strong style={{ color: summary.rejectCount > 0 ? '#b91c1c' : undefined }}>
            {summary.rejectCount}
          </strong>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            data-testid="btn-motor-dist-confirm-cancel"
            className="dash-btn outline"
            onClick={onClose}
            disabled={submitting}
          >
            Batal
          </button>
          <button
            type="button"
            data-testid="btn-motor-dist-confirm-submit"
            className={`dash-btn ${summary.rejectCount > 0 && summary.accCount === 0 ? 'danger' : 'ok'}`}
            disabled={submitting || (mode === 'return' && rows.length === 0)}
            onClick={submitConfirm}
          >
            {submitting ? (
              <Spin />
            ) : summary.rejectCount > 0 ? (
              `Konfirmasi (${summary.accCount} ACC, ${summary.rejectCount} ${cfg.rejectLabel})`
            ) : (
              'ACC Semua & Konfirmasi'
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
}
