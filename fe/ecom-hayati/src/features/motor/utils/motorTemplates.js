async function downloadExcelTemplate({ filename, heads, notesTitle, notes }) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const head = heads.map((value) => ({ value, fontWeight: 'bold' }));
  const noteRows = [
    [{ value: notesTitle, fontWeight: 'bold' }],
    [`Isi data mulai baris ke-2 pada sheet "Data". Baris pertama adalah judul kolom (${heads.join(', ')}) dan jangan diubah.`],
    ...notes.map((line) => [line]),
  ];

  await writeXlsxFile([
    { sheet: 'Data', data: [head], columns: heads.map((h) => ({ width: Math.max(h.length + 4, 18) })) },
    { sheet: 'Petunjuk', data: noteRows, columns: [{ width: 95 }] },
  ]).toFile(filename);
}

export const downloadMotorUtcTemplate = () => {
  const sample = 'LA2BK;LA2;BEAT SPORTY CBS;BK;BLACK;BEAT SPORTY CBS;M;2025-01-01;\n';
  const blob = new Blob([sample], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'template_motor.utc';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

export const downloadMotorPriceTemplate = () =>
  downloadExcelTemplate({
    filename: 'template_harga_motor.xlsx',
    heads: ['item_code', 'tahun_produksi', 'harga_kosong', 'bbn_tnkb_hitam', 'bbn_tnkb_merah'],
    notesTitle: 'Petunjuk impor Harga Motor',
    notes: [
      'item_code: wajib, kode item motor yang sudah terdaftar di Master Motor (maks. 6 karakter).',
      'tahun_produksi: wajib, angka tahun antara 2000 sampai 2100.',
      'harga_kosong: wajib, angka nominal harga dasar (>= 0).',
      'bbn_tnkb_hitam: wajib, angka nominal BBN TNKB Hitam (>= 0).',
      'bbn_tnkb_merah: wajib, angka nominal BBN TNKB Merah (>= 0).',
      'Format .xlsx atau .xls, ukuran maksimal 2MB.',
      'Contoh baris: LA2BK  |  2025  |  16500000  |  2100000  |  2300000',
    ],
  });

export const downloadMotorUnitTemplate = () =>
  downloadExcelTemplate({
    filename: 'template_unit_motor.xlsx',
    heads: ['dealer_id', 'item_code', 'tahun_produksi', 'nomor_rangka', 'nomor_mesin', 'catatan'],
    notesTitle: 'Petunjuk impor Unit Motor',
    notes: [
      'dealer_id: wajib (atau sesuai hak akses dealer), ID dealer yang terdaftar.',
      'item_code: wajib, kode item motor yang sudah terdaftar di Master Motor (maks. 6 karakter).',
      'tahun_produksi: wajib, tahun produksi motor (4 digit).',
      'nomor_rangka: wajib, nomor rangka unik (maks. 50 karakter).',
      'nomor_mesin: wajib, nomor mesin unik (maks. 50 karakter).',
      'catatan: opsional, keterangan tambahan unit.',
      'Format .xlsx atau .xls, ukuran maksimal 2MB.',
      'Contoh baris: 1  |  LA2BK  |  2025  |  MH1JM123456789012  |  JM91E1234567  |  Stok baru',
    ],
  });
