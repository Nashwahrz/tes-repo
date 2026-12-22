import { useEffect, useState } from 'react';
import {
  cekFakturPembayaran,
  createPembayaran,
  errorMessage,
  getKonsumen,
} from '../../../api/authServices';
import ImagePreviewModal from '../../../shared/components/ImagePreviewModal';
import PenjualanInfoModals from './PenjualanInfoModals';
import FakturCheckStep from './flow/FakturCheckStep';
import PembayaranInputStep from './flow/PembayaranInputStep';

const STEPS = [
  { key: 1, label: '1. Cek Faktur' },
  { key: 2, label: '2. Pembayaran' },
];

export default function PembayaranFlow({
  canBayar = true,
  canLihatKonsumen = false,
  onClose,
  onSaved,
  onError,
}) {
  const [step, setStep] = useState(1);
  const [noFaktur, setNoFaktur] = useState('');
  const [checking, setChecking] = useState(false);
  const [fakturInfo, setFakturInfo] = useState(null);
  const [localError, setLocalError] = useState('');
  const [saving, setSaving] = useState(false);
  const [ktpUrlData, setKtpUrlData] = useState(null);
  const [ktpPreviewSrc, setKtpPreviewSrc] = useState('');
  const [showKonsumenModal, setShowKonsumenModal] = useState(false);
  const [showMotorModal, setShowMotorModal] = useState(false);
  const [showStnkModal, setShowStnkModal] = useState(false);

  const [payForm, setPayForm] = useState({
    metode_pembayaran: 'CASH',
    jumlah_bayar: '',
    bukti_transfer: null,
    catatan: '',
  });

  const penjualan = fakturInfo;
  const pembeli = penjualan?.pembeli ?? null;
  const stnk = penjualan?.konsumen_stnk ?? null;
  const motorUnit = penjualan?.motor_unit ?? null;
  const totalTagihan = Number(penjualan?.total_tagihan ?? 0);
  const siapBayar = Boolean(penjualan?.siap_bayar) && !penjualan?.pembayaran;

  useEffect(() => {
    setKtpUrlData(null);
    setKtpPreviewSrc('');
    setShowKonsumenModal(false);
    setShowMotorModal(false);
    setShowStnkModal(false);
    if (!canLihatKonsumen || !pembeli?.fk_konsumen || pembeli?.foto_ktp_url) return undefined;
    let active = true;
    getKonsumen(pembeli.fk_konsumen)
      .then((res) => {
        if (active && res) setKtpUrlData(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pembeli, canLihatKonsumen]);

  const handleCekFaktur = async (e) => {
    e?.preventDefault();
    const trimmed = noFaktur.trim();
    if (!trimmed) {
      setLocalError('Masukkan nomor faktur terlebih dahulu.');
      return;
    }
    setChecking(true);
    setLocalError('');
    onError?.('');
    try {
      const res = await cekFakturPembayaran({ no_faktur: trimmed });
      const data = res?.data ?? res;
      if (!data) {
        setFakturInfo(null);
        setLocalError('Data faktur tidak ditemukan.');
        return;
      }
      setFakturInfo(data);
      const defaultNominal = data.total_tagihan ?? '';
      const cleanNominal = defaultNominal
        ? String(Math.round(Number(defaultNominal) || 0)).replace(/^0+/, '')
        : '';
      setPayForm((prev) => ({
        ...prev,
        jumlah_bayar: cleanNominal,
      }));
      if (!data.siap_bayar || data.pembayaran) {
        setLocalError(
          data.pembayaran
            ? 'Faktur ini sudah memiliki data pembayaran.'
            : `Faktur berstatus ${data.status} dan belum siap dibayar.`,
        );
      }
    } catch (err) {
      setFakturInfo(null);
      const msg = errorMessage(err);
      setLocalError(msg);
      onError?.(msg);
    } finally {
      setChecking(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (payForm.jumlah_bayar === '' || Number.isNaN(Number(payForm.jumlah_bayar))) {
      setLocalError('Jumlah bayar wajib diisi.');
      return;
    }
    const nominal = Number(payForm.jumlah_bayar);
    if (nominal < 0) {
      setLocalError('Jumlah bayar tidak boleh kurang dari 0.');
      return;
    }

    setSaving(true);
    setLocalError('');
    onError?.('');
    try {
      const fakturCode = (penjualan?.no_faktur || noFaktur).trim();
      const catatanText = payForm.catatan.trim();
      let payload;
      if (payForm.bukti_transfer instanceof File) {
        payload = new FormData();
        payload.append('no_faktur', fakturCode);
        payload.append('metode_pembayaran', payForm.metode_pembayaran);
        payload.append('jumlah_bayar', String(nominal));
        payload.append('bukti_transfer', payForm.bukti_transfer);
        if (catatanText) payload.append('catatan', catatanText);
      } else {
        payload = {
          no_faktur: fakturCode,
          metode_pembayaran: payForm.metode_pembayaran,
          jumlah_bayar: nominal,
          ...(catatanText ? { catatan: catatanText } : {}),
        };
      }
      const res = await createPembayaran(payload);
      onSaved?.(res?.message || `Pembayaran untuk faktur ${fakturCode} berhasil disimpan.`);
    } catch (err) {
      const msg = errorMessage(err);
      setLocalError(msg);
      onError?.(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="dash-tabs wide konsumen-sale-steps">
        {STEPS.map((s) => (
          <button
            key={s.key}
            type="button"
            className={`dash-tab${step === s.key ? ' active' : ''}`}
            disabled={s.key > step}
            onClick={() => s.key < step && setStep(s.key)}
          >
            {s.label}
          </button>
        ))}
      </div>

      {localError && (
        <p className="dash-alert error konsumen-sale-alert" role="alert">
          {localError}
        </p>
      )}

      {step === 1 && (
        <FakturCheckStep
          noFaktur={noFaktur}
          onChangeNoFaktur={(val) => {
            setLocalError('');
            setNoFaktur(val);
          }}
          checking={checking}
          onCheck={handleCekFaktur}
          penjualan={penjualan}
          pembeli={pembeli}
          motorUnit={motorUnit}
          stnk={stnk}
          totalTagihan={totalTagihan}
          siapBayar={siapBayar}
          canBayar={canBayar}
          ktpUrlData={ktpUrlData}
          onPreviewKtp={setKtpPreviewSrc}
          onOpenKonsumen={() => setShowKonsumenModal(true)}
          onOpenStnk={() => setShowStnkModal(true)}
          onOpenMotor={() => setShowMotorModal(true)}
          onClose={onClose}
          onNext={() => {
            setLocalError('');
            setStep(2);
          }}
        />
      )}

      {step === 2 && (
        <PembayaranInputStep
          noFaktur={penjualan?.no_faktur || noFaktur}
          pembeliName={pembeli?.konsumen_name || '-'}
          sisaTagihan={totalTagihan}
          payForm={payForm}
          setPayForm={setPayForm}
          saving={saving}
          onErrorClear={() => setLocalError('')}
          onFileError={setLocalError}
          onBack={() => setStep(1)}
          onSubmit={handleSubmit}
        />
      )}

      {penjualan && (
        <PenjualanInfoModals
          refLabel={penjualan.no_faktur}
          pembeli={pembeli}
          motorUnit={motorUnit}
          stnk={stnk}
          showKonsumen={showKonsumenModal}
          showMotor={showMotorModal}
          showStnk={showStnkModal}
          onCloseKonsumen={() => setShowKonsumenModal(false)}
          onCloseMotor={() => setShowMotorModal(false)}
          onCloseStnk={() => setShowStnkModal(false)}
        />
      )}

      {ktpPreviewSrc && (
        <ImagePreviewModal
          src={ktpPreviewSrc}
          alt={`Foto KTP ${pembeli?.konsumen_name ?? ''}`}
          onClose={() => setKtpPreviewSrc('')}
        />
      )}
    </div>
  );
}
