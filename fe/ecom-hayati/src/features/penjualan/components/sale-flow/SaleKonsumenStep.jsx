import { useState } from 'react';
import { ktpUrl } from '../../../../api/authServices';
import ImagePreviewModal from '../../../../shared/components/ImagePreviewModal';
import { nameOf } from '../../../konsumen/form/konsumenFormConfig';

const findPekerjaanName = (nodes = [], target) => {
  if (!target) return '';
  for (const node of nodes) {
    if (String(node.pekerjaan_code ?? node.kode ?? node.id) === String(target)) {
      return node.pekerjaan_name ?? node.name ?? '';
    }
    if (Array.isArray(node.children) && node.children.length > 0) {
      const found = findPekerjaanName(node.children, target);
      if (found) return found;
    }
  }
  return '';
};

export default function SaleKonsumenStep({
  takeFrom,
  konsumenForm,
  master,
  onClose,
  onNext,
}) {
  const [ktpPreviewOpen, setKtpPreviewOpen] = useState(false);

  return (
    <div className="dash-form">
      <div className="dash-card-head">
        <h3>1. Data Konsumen</h3>
        <button
          id="btn-sale-konsumen-back"
          data-testid="button-sale-konsumen-back"
          type="button"
          className="dash-btn outline sm"
          onClick={onClose}
        >
          ← Kembali
        </button>
      </div>

      <p className="dash-alert dash-alert-big yellow konsumen-sale-banner" role="status">
        <strong>✓</strong>{' '}
        <span>
          Data konsumen {konsumenForm.konsumen_name ||  '-'} diambil untuk transaksi penjualan.
        </span>
      </p>

      {ktpUrl(takeFrom) && (
        <div className="konsumen-sale-ktp-wrap">
          <img
            className="dash-ktp-big konsumen-sale-ktp-img"
            src={ktpUrl(takeFrom)}
            alt="Foto KTP Konsumen"
            title="Klik untuk memperbesar foto KTP"
            onClick={() => setKtpPreviewOpen(true)}
          />
          <small className="acc-muted konsumen-sale-ktp-hint">
            Klik foto untuk membuka zoom in / zoom out.
          </small>
        </div>
      )}

      <dl className="dash-detail konsumen-sale-detail">
        <div><dt>NIK</dt><dd><strong>{konsumenForm.nik || '-'}</strong></dd></div>
        <div><dt>Nama Lengkap</dt><dd><strong>{konsumenForm.konsumen_name || '-'}</strong></dd></div>
        <div><dt>No. Telp</dt><dd>{konsumenForm.phone || '-'}</dd></div>
        <div><dt>Email</dt><dd>{konsumenForm.email || '-'}</dd></div>
        <div>
          <dt>Tempat / Tgl Lahir</dt>
          <dd>
            {nameOf(master.tempatLahir, konsumenForm.fk_temp_lahir) || konsumenForm.fk_temp_lahir || '-'}
            {konsumenForm.birth_date ? `, ${konsumenForm.birth_date}` : ''}
          </dd>
        </div>
        <div><dt>Jenis Kelamin</dt><dd>{konsumenForm.gender || '-'}</dd></div>
        <div><dt>Status Perkawinan</dt><dd>{konsumenForm.marital_status || '-'}</dd></div>
        <div>
          <dt>Pekerjaan</dt>
          <dd>{findPekerjaanName(master.pekerjaanTree, konsumenForm.fk_pekerjaan) || takeFrom?.pekerjaan?.pekerjaan_name || takeFrom?.pekerjaan?.name || konsumenForm.fk_pekerjaan || '-'}</dd>
        </div>
        <div><dt>Kewarganegaraan</dt><dd>{konsumenForm.nationality || '-'}</dd></div>
        <div><dt>Alamat Sesuai KTP</dt><dd>{konsumenForm.ktp_address || '-'}</dd></div>
        <div><dt>Alamat Domisili</dt><dd>{konsumenForm.domicile_address || '-'}</dd></div>
        <div>
          <dt>RT / RW</dt>
          <dd>{konsumenForm.rt || '-'} / {konsumenForm.rw || '-'}</dd>
        </div>
        <div>
          <dt>Provinsi</dt>
          <dd>{nameOf(master.provinsi, konsumenForm.fk_provinsi) || konsumenForm.fk_provinsi || '-'}</dd>
        </div>
        <div>
          <dt>Kabupaten / Kota</dt>
          <dd>{nameOf(master.kabupaten, konsumenForm.fk_kabupaten_kota) || konsumenForm.fk_kabupaten_kota || '-'}</dd>
        </div>
        <div>
          <dt>Kecamatan</dt>
          <dd>{nameOf(master.kecamatan, konsumenForm.fk_kecamatan) || konsumenForm.fk_kecamatan || '-'}</dd>
        </div>
        <div>
          <dt>Kelurahan / Desa</dt>
          <dd>{nameOf(master.kelurahan, konsumenForm.fk_kelurahan) || konsumenForm.fk_kelurahan || '-'}</dd>
        </div>
      </dl>

      <div className="dash-modal-actions">
        <button
          id="btn-sale-konsumen-cancel"
          data-testid="button-sale-konsumen-cancel"
          type="button"
          className="dash-btn outline"
          onClick={onClose}
        >
          Batal
        </button>
        <button
          id="btn-konsumen-next"
          data-testid="btn-konsumen-next"
          type="button"
          className="dash-btn solid"
          onClick={onNext}
        >
          Next →
        </button>
      </div>

      {ktpPreviewOpen && ktpUrl(takeFrom) && (
        <ImagePreviewModal
          src={ktpUrl(takeFrom)}
          alt="Foto KTP Konsumen"
          title={`Foto KTP — ${konsumenForm.konsumen_name || konsumenForm.nik || 'Konsumen'}`}
          onClose={() => setKtpPreviewOpen(false)}
        />
      )}
    </div>
  );
}
