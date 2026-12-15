import { useEffect, useMemo, useState } from 'react';
import {
  createPenjualan,
  errorMessage,
  getMotorUnitsPage,
} from '../../../api/authServices';
import { useKonsumenMaster } from '../../konsumen/form/useKonsumenMaster';
import { toForm } from '../../konsumen/form/konsumenFormConfig';
import SaleKonsumenStep from './sale-flow/SaleKonsumenStep';
import SaleStnkStep from './sale-flow/SaleStnkStep';
import SaleUnitPaymentStep from './sale-flow/SaleUnitPaymentStep';
import MotorUnitPickerModal from './sale-flow/MotorUnitPickerModal';
import '../styles/sales.css';

const STEPS = [
  { key: 1, label: '1. Data Konsumen' },
  { key: 2, label: '2. Data STNK' },
  { key: 3, label: '3. Unit & Pembayaran' },
];

const EMPTY_STNK = {
  stnk_nik: '',
  stnk_name: '',
  stnk_address: '',
  stnk_rt: '',
  stnk_rw: '',
  stnk_fk_provinsi: '',
  stnk_fk_kabupaten_kota: '',
  stnk_fk_kecamatan: '',
  stnk_fk_kelurahan: '',
  stnk_phone: '',
  stnk_relation: '',
};

const stnkFromKonsumen = (kData) => ({
  stnk_nik: kData?.nik ?? '',
  stnk_name: kData?.konsumen_name ?? '',
  stnk_address: kData?.ktp_address ?? '',
  stnk_rt: kData?.rt ?? '',
  stnk_rw: kData?.rw ?? '',
  stnk_fk_provinsi: kData?.fk_provinsi ?? '',
  stnk_fk_kabupaten_kota: kData?.fk_kabupaten_kota ?? '',
  stnk_fk_kecamatan: kData?.fk_kecamatan ?? '',
  stnk_fk_kelurahan: kData?.fk_kelurahan ?? '',
  stnk_phone: kData?.phone ?? '',
  stnk_relation: '',
});

const INITIAL_SALE = {
  fk_motor_unit: '',
  jenis_bbn: 'HITAM',
  diskon: '',
  catatan: '',
};

export default function KonsumenTakeSaleFlow({
  takeFrom,
  onClose,
  onSaved,
  onError,
}) {
  const [step, setStep] = useState(1);
  const konsumenForm = useMemo(() => toForm(takeFrom), [takeFrom]);
  const [stnkSame, setStnkSame] = useState(true);
  const [stnkForm, setStnkForm] = useState(EMPTY_STNK);
  const [saleForm, setSaleForm] = useState(INITIAL_SALE);

  const [units, setUnits] = useState([]);
  const [loadingUnits, setLoadingUnits] = useState(false);
  const [unitPickerOpen, setUnitPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState('');

  const activeStnk = useMemo(
    () => (stnkSame ? stnkFromKonsumen(konsumenForm) : stnkForm),
    [stnkSame, konsumenForm, stnkForm],
  );

  const geoForm = useMemo(
    () => ({
      fk_provinsi: step === 1 ? konsumenForm.fk_provinsi : activeStnk.stnk_fk_provinsi,
      fk_kabupaten_kota: step === 1 ? konsumenForm.fk_kabupaten_kota : activeStnk.stnk_fk_kabupaten_kota,
      fk_kecamatan: step === 1 ? konsumenForm.fk_kecamatan : activeStnk.stnk_fk_kecamatan,
      fk_kelurahan: step === 1 ? konsumenForm.fk_kelurahan : activeStnk.stnk_fk_kelurahan,
    }),
    [
      step,
      konsumenForm.fk_provinsi,
      konsumenForm.fk_kabupaten_kota,
      konsumenForm.fk_kecamatan,
      konsumenForm.fk_kelurahan,
      activeStnk.stnk_fk_provinsi,
      activeStnk.stnk_fk_kabupaten_kota,
      activeStnk.stnk_fk_kecamatan,
      activeStnk.stnk_fk_kelurahan,
    ],
  );
  const { master } = useKonsumenMaster(geoForm);

  useEffect(() => {
    if (step !== 3 || units.length > 0) return undefined;
    let active = true;
    setLoadingUnits(true);
    (async () => {
      try {
        const first = await getMotorUnitsPage({ status: 'AVAILABLE', per_page: 100, page: 1 });
        let all = first.rows ?? [];
        if (first.meta?.lastPage > 1) {
          const rest = await Promise.all(
            Array.from({ length: first.meta.lastPage - 1 }, (_, i) =>
              getMotorUnitsPage({ status: 'AVAILABLE', per_page: 100, page: i + 2 }),
            ),
          );
          all = [first, ...rest].flatMap((p) => p.rows ?? []);
        }
        if (active) setUnits(all);
      } catch (err) {
        if (active) setLocalError(errorMessage(err));
      } finally {
        if (active) setLoadingUnits(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [step, units.length]);

  const selectedUnit = useMemo(
    () => units.find((u) => String(u.id) === String(saleForm.fk_motor_unit)) ?? null,
    [units, saleForm.fk_motor_unit],
  );

  const bbnOptions = useMemo(() => {
    const allowed = (selectedUnit?.bbn_options ?? []).filter(
      (b) => b.jenis_bbn === 'HITAM' || b.jenis_bbn === 'MERAH',
    );
    if (allowed.length > 0) return allowed;
    return [
      { jenis_bbn: 'HITAM', label: 'BBN Hitam (Pribadi)' },
      { jenis_bbn: 'MERAH', label: 'BBN Merah (Dinas/Instansi)' },
    ];
  }, [selectedUnit]);

  const activeBbnPrice = useMemo(() => {
    if (!selectedUnit) return null;
    const opt = (selectedUnit.bbn_options ?? []).find((b) => b.jenis_bbn === saleForm.jenis_bbn);
    const mp = selectedUnit.motor_price ?? selectedUnit.motor_prices?.[0];
    const isMerah = saleForm.jenis_bbn === 'MERAH';
    const hargaKosong = opt?.harga_kosong ?? mp?.harga_kosong ?? null;
    const bbnAmount = opt?.bbn_amount ?? (isMerah ? mp?.bbn_tnkb_merah : mp?.bbn_tnkb_hitam) ?? null;
    const hargaOtr = opt?.harga_otr ?? (isMerah ? mp?.otr_merah : mp?.otr_hitam) ?? null;
    return { hargaKosong, bbnAmount, hargaOtr };
  }, [selectedUnit, saleForm.jenis_bbn]);

  const setStnkField = (key, val) => {
    setLocalError('');
    setStnkForm((prev) => {
      const next = { ...prev, [key]: val };
      if (key === 'stnk_fk_provinsi') {
        next.stnk_fk_kabupaten_kota = '';
        next.stnk_fk_kecamatan = '';
        next.stnk_fk_kelurahan = '';
      } else if (key === 'stnk_fk_kabupaten_kota') {
        next.stnk_fk_kecamatan = '';
        next.stnk_fk_kelurahan = '';
      } else if (key === 'stnk_fk_kecamatan') {
        next.stnk_fk_kelurahan = '';
      }
      return next;
    });
  };

  const handleNextFromStnk = () => {
    if (!stnkSame) {
      if (!stnkForm.stnk_nik.trim() || !stnkForm.stnk_name.trim() || !stnkForm.stnk_address.trim()) {
        setLocalError('NIK, Nama, dan Alamat STNK wajib diisi jika data STNK berbeda dengan KTP.');
        return;
      }
    }
    setLocalError('');
    setStep(3);
  };

  const handleSubmitSale = async (e) => {
    e.preventDefault();
    if (!saleForm.fk_motor_unit) {
      setLocalError('Pilih unit motor terlebih dahulu.');
      return;
    }

    const diskonNum = Number(saleForm.diskon) || 0;
    const maxOtr = activeBbnPrice?.hargaOtr ?? null;
    if (maxOtr != null && diskonNum > maxOtr) {
      setLocalError('Diskon tidak boleh melebihi Harga OTR.');
      return;
    }

    setSaving(true);
    setLocalError('');
    onError?.('');

    try {
      const payload = {
        fk_konsumen: Number(takeFrom.id),
        fk_motor_unit: Number(saleForm.fk_motor_unit),
        jenis_bbn: saleForm.jenis_bbn,
        diskon: diskonNum,
        catatan: saleForm.catatan.trim(),
        stnk_sama_dengan_ktp: Boolean(stnkSame),
        stnk_nik: String(activeStnk.stnk_nik ?? '').trim(),
        stnk_name: String(activeStnk.stnk_name ?? '').trim(),
        stnk_address: String(activeStnk.stnk_address ?? '').trim(),
        stnk_rt: String(activeStnk.stnk_rt ?? '').trim(),
        stnk_rw: String(activeStnk.stnk_rw ?? '').trim(),
        stnk_fk_provinsi: activeStnk.stnk_fk_provinsi || '',
        stnk_fk_kabupaten_kota: activeStnk.stnk_fk_kabupaten_kota || '',
        stnk_fk_kecamatan: activeStnk.stnk_fk_kecamatan || '',
        stnk_fk_kelurahan: activeStnk.stnk_fk_kelurahan || '',
        stnk_phone: String(activeStnk.stnk_phone ?? '').trim(),
        stnk_relation: stnkSame ? '' : String(activeStnk.stnk_relation ?? '').trim(),
      };

      const res = await createPenjualan(payload);
      onSaved?.(res?.message || `Penjualan untuk ${konsumenForm.konsumen_name || takeFrom.konsumen_name} berhasil disimpan.`);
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
        <SaleKonsumenStep
          takeFrom={takeFrom}
          konsumenForm={konsumenForm}
          master={master}
          onClose={onClose}
          onNext={() => setStep(2)}
        />
      )}

      {step === 2 && (
        <SaleStnkStep
          stnkSame={stnkSame}
          onToggleSame={() => {
            setLocalError('');
            setStnkSame((prev) => !prev);
          }}
          stnkForm={stnkForm}
          activeStnk={activeStnk}
          master={master}
          onChangeField={setStnkField}
          onBack={() => setStep(1)}
          onNext={handleNextFromStnk}
        />
      )}

      {step === 3 && (
        <SaleUnitPaymentStep
          saleForm={saleForm}
          setSaleForm={setSaleForm}
          selectedUnit={selectedUnit}
          bbnOptions={bbnOptions}
          activeBbnPrice={activeBbnPrice}
          loadingUnits={loadingUnits}
          saving={saving}
          onOpenUnitPicker={() => setUnitPickerOpen(true)}
          onBack={() => setStep(2)}
          onSubmit={handleSubmitSale}
        />
      )}

      {unitPickerOpen && (
        <MotorUnitPickerModal
          units={units}
          loading={loadingUnits}
          selectedUnitId={saleForm.fk_motor_unit}
          onSelect={(u) => {
            setLocalError('');
            setSaleForm((s) => ({ ...s, fk_motor_unit: String(u.id) }));
          }}
          onClose={() => setUnitPickerOpen(false)}
        />
      )}
    </div>
  );
}
