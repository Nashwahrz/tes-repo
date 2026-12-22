import { useEffect, useState } from 'react';
import { getMasterByKode } from '../../../api/authServices';
import DetailModal from '../../../shared/components/DetailModal';
import { googleMapsUrl } from '../../../shared/utils/maps';
import { tglLahirOf } from '../../konsumen/form/konsumenFormConfig';

const EMPTY_STNK_GEO = {
  provinsi: '',
  kabupaten: '',
  kecamatan: '',
  kelurahan: '',
};

const lookup = (path, kode) =>
  kode
    ? getMasterByKode(path, kode)
        .then((res) => res?.name ?? String(kode))
        .catch(() => String(kode))
    : Promise.resolve('');

export default function PenjualanInfoModals({
  refLabel,
  pembeli,
  motorUnit,
  stnk,
  showKonsumen,
  showMotor,
  showStnk,
  onCloseKonsumen,
  onCloseMotor,
  onCloseStnk,
}) {
  const [stnkGeo, setStnkGeo] = useState(EMPTY_STNK_GEO);

  useEffect(() => {
    if (!showStnk || !stnk) {
      setStnkGeo(EMPTY_STNK_GEO);
      return undefined;
    }
    let active = true;
    Promise.all([
      lookup('/provinsis', stnk.fk_provinsi),
      lookup('/kabupaten-kotas', stnk.fk_kabupaten_kota),
      lookup('/kecamatans', stnk.fk_kecamatan),
      lookup('/kelurahans', stnk.fk_kelurahan),
    ]).then(([provinsi, kabupaten, kecamatan, kelurahan]) => {
      if (active) setStnkGeo({ provinsi, kabupaten, kecamatan, kelurahan });
    });
    return () => {
      active = false;
    };
  }, [showStnk, stnk]);

  const motor = motorUnit?.motor ?? null;

  return (
    <>
      {showKonsumen && pembeli && (
        <DetailModal
          title={`Detail Data Konsumen — ${refLabel}`}
          items={[
            ['Nama Lengkap', pembeli.konsumen_name],
            ['NIK', pembeli.nik, false],
            ['No. Telp', pembeli.phone, false],
            ['Email', pembeli.email, false],
            [
              'Tempat / Tgl Lahir',
              [pembeli.fk_temp_lahir, tglLahirOf(pembeli.birth_date)]
                .filter(Boolean)
                .join(', '),
              false,
            ],
            ['Jenis Kelamin', pembeli.gender, false],
            ['Status Perkawinan', pembeli.marital_status, false],
            ['Agama', pembeli.fk_agama, false],
            ['Pekerjaan', pembeli.fk_pekerjaan, false],
            ['Kewarganegaraan', pembeli.nationality, false],
            ['Alamat KTP', pembeli.ktp_address, false],
            ['RT / RW', `${pembeli.rt} / ${pembeli.rw}`, false],
            ['Kelurahan / Desa', pembeli.fk_kelurahan, false],
            ['Kecamatan', pembeli.fk_kecamatan, false],
            ['Kabupaten / Kota', pembeli.fk_kabupaten_kota, false],
            ['Provinsi', pembeli.fk_provinsi, false],
            ['Alamat Domisili', pembeli.domicile_address, false],
            ...(pembeli.latitude && pembeli.longitude
              ? [
                  [
                    'Koordinat',
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <span>{pembeli.latitude}, {pembeli.longitude}</span>
                      <a
                        className="dash-btn sm outline"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, textDecoration: 'none' }}
                        href={googleMapsUrl(pembeli.latitude, pembeli.longitude)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Buka di Maps
                      </a>
                    </span>,
                    false,
                  ],
                ]
              : []),
          ]}
          onClose={onCloseKonsumen}
        />
      )}

      {showMotor && motorUnit && (
        <DetailModal
          title={`Detail Unit Motor — ${refLabel}`}
          items={[
            ['Nama Pasar', motor?.market_name ?? '-'],
            ['Kode Item', motorUnit.item_code, false],
            ['Tipe', motor?.type_code ? `${motor.type_code} · ${motor.type_description}` : motor?.type_description ?? '-', false],
            ['Warna', motor?.color_code ? `${motor.color_code} · ${motor.color_description}` : motor?.color_description ?? '-', false],
            ...(motor?.class ? [['Class', motor.class, false]] : []),
            ['Tahun Produksi', motorUnit.tahun_produksi, false],
            ['No. Rangka', motorUnit.nomor_rangka, false],
            ['No. Mesin', motorUnit.nomor_mesin, false],
            ...(motorUnit.status ? [['Status Unit', motorUnit.status, false]] : []),
            ...(motorUnit.kode_do ? [['Kode DO', motorUnit.kode_do, false]] : []),
            ...(motorUnit.no_surat_jalan ? [['No. Surat Jalan', motorUnit.no_surat_jalan, false]] : []),
            ...(motorUnit.tgl_surat_jalan ? [['Tgl Surat Jalan', motorUnit.tgl_surat_jalan, false]] : []),
            ...(motorUnit.no_polisi ? [['No. Polisi', motorUnit.no_polisi, false]] : []),
            ...(motorUnit.kode_negara ? [['Kode Negara', motorUnit.kode_negara, false]] : []),
            ...(motorUnit.dealer_name ? [['Asal Unit', motorUnit.dealer_name, false]] : []),
          ]}
          onClose={onCloseMotor}
        />
      )}

      {showStnk && stnk && (
        <DetailModal
          title={`Detail Data STNK — ${refLabel}`}
          items={[
            ['Nama di STNK', stnk.nama],
            ['NIK STNK', stnk.nik, false],
            ['No. Telp', stnk.phone, false],
            ['Hubungan', stnk.relation, false],
            ['Alamat STNK', stnk.alamat, false],
            ['RT / RW', `${stnk.rt} / ${stnk.rw}`, false],
            ['Kelurahan / Desa', stnkGeo.kelurahan || stnk.fk_kelurahan, false],
            ['Kecamatan', stnkGeo.kecamatan || stnk.fk_kecamatan, false],
            ['Kabupaten / Kota', stnkGeo.kabupaten || stnk.fk_kabupaten_kota, false],
            ['Provinsi', stnkGeo.provinsi || stnk.fk_provinsi, false],
          ]}
          onClose={onCloseStnk}
        />
      )}
    </>
  );
}
