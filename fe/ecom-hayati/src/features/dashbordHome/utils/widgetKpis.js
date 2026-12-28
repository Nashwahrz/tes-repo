import {
  MENU_ACC,
  MENU_DEALER,
  MENU_KONSUMEN,
  MENU_KWITANSI,
  MENU_MOTOR,
  MENU_PENJUALAN,
} from '../../dashboard/utils/menuPaths';
import { compactRupiah, numFmt, rupiah, unwrap } from './widgetFormatters';
//KPI (kotak angka ringkasan)
export function buildPenjualanKpis(widgets, canWidget) {
  return [
    canWidget('totalTransaksiPenjualan') && (() => {
      const d = unwrap(widgets.totalTransaksiPenjualan) ?? {};
      const val = Number(d.total_penjualan ?? 0);
      return {
        label: 'Total Transaksi',
        value: numFmt(val),
        fullValue: `${numFmt(val)} transaksi`,
        hint: `Total Harga Otr (Belum diskon) ${compactRupiah(d.total_harga ?? 0)}`,
        desc: 'Jumlah total transaksi penjualan sesuai filter dealer dan periode tanggal yang dipilih.',
        icon: 'chart',
        tone: 'orange',
        target: MENU_PENJUALAN,
        infoItems: [
          ['Total Penjualan', `${numFmt(d.total_penjualan ?? 0)} transaksi`],
          ['Total Harga OTR', rupiah(d.total_harga ?? 0), false],
        ],
      };
    })(),
    canWidget('totalOmzet') && (() => {
      const d = unwrap(widgets.totalOmzet) ?? {};
      const val = Number(d.total_semua ?? 0);
      return {
        label: 'Total Omzet',
        value: compactRupiah(val),
        fullValue: rupiah(val),
        hint: `${numFmt(d.total_unit ?? 0)} unit terjual`,
        desc: 'Rincian omzet penjualan berdasarkan harga kosong, BBN Hitam, BBN Merah, dan diskon.',
        icon: 'dollar',
        tone: 'green',
        target: MENU_PENJUALAN,
        infoItems: [
          ['Total Unit', `${numFmt(d.total_unit ?? 0)} unit`],
          ['Total Harga Kosong', rupiah(d.total_harga_kosong ?? 0), false],
          ['Total BBN Hitam', rupiah(d.total_bbn_hitam ?? 0), false],
          ['Total BBN Merah', rupiah(d.total_bbn_merah ?? 0), false],
          ['Total Diskon', rupiah(d.total_diskon ?? 0), false],
          ['Total Omzet Bersih', rupiah(val)],
        ],
      };
    })(),
    canWidget('diskon') && (() => {
      const d = unwrap(widgets.diskon) ?? {};
      const val = Number(d.total_diskon ?? 0);
      return {
        label: 'Total Diskon',
        value: compactRupiah(val),
        fullValue: rupiah(val),
        hint: `${numFmt(d.transaksi_dengan_diskon ?? 0)} dari ${numFmt(d.total_transaksi ?? 0)} transaksi`,
        desc: 'Akumulasi dan rata-rata diskon yang diberikan pada transaksi penjualan.',
        icon: 'dollar',
        tone: 'blue',
        target: MENU_PENJUALAN,
        infoItems: [
          ['Total Transaksi', numFmt(d.total_transaksi ?? 0), false],
          ['Transaksi Dengan Diskon', numFmt(d.transaksi_dengan_diskon ?? 0), false],
          ['Total Diskon', rupiah(val)],
          ['Rata-rata Diskon (Semua)', rupiah(d.rata_rata_diskon ?? 0), false],
          ['Rata-rata Diskon Diberikan', rupiah(d.rata_rata_diskon_diberikan ?? 0), false],
        ],
      };
    })(),
  ].filter(Boolean);
}

export function buildPembayaranKpis(widgets, canWidget) {
  return [
    canWidget('totalKwitansi') && (() => {
      const d = unwrap(widgets.totalKwitansi) ?? {};
      const tersedia = Number(d.tersedia ?? 0);
      const terpakai = Number(d.terpakai ?? 0);
      const total = Number(d.total ?? 0);
      return {
        label: 'Nomor Kwitansi',
        value: numFmt(tersedia),
        fullValue: `${numFmt(tersedia)} tersedia dari ${numFmt(total)} nomor`,
        hint: `tersedia dari ${numFmt(total)}`,
        desc: 'Jumlah nomor kwitansi yang masih tersedia, terpakai, dan total nomor terdaftar.',
        icon: 'file',
        tone: 'blue',
        target: MENU_KWITANSI,
        infoItems: [
          ['Tersedia', numFmt(tersedia)],
          ['Terpakai', numFmt(terpakai), false],
          ['Total Nomor', numFmt(total), false],
        ],
      };
    })(),
  ].filter(Boolean);
}

export function buildStokKpis(widgets, canWidget) {
  return [
    canWidget('totalDistribusiUnit') && (() => {
      const d = unwrap(widgets.totalDistribusiUnit) ?? {};
      const val = Number(d.total ?? 0);
      return {
        label: 'Distribusi Unit',
        value: numFmt(val),
        fullValue: `${numFmt(val)} batch distribusi`,
        hint: `${numFmt(d.IN_TRANSIT ?? 0)} dalam perjalanan · ${numFmt(d.MENUNGGU_RETUR ?? 0)} retur`,
        desc: 'Ringkasan status batch distribusi unit motor antar main dealer dan cabang.',
        icon: 'truck',
        tone: 'orange',
        target: MENU_MOTOR,
        infoItems: [
          ['Sudah Sampai', numFmt(d.SUDAH_SAMPAI ?? 0), false],
          ['Dalam Perjalanan (In Transit)', numFmt(d.IN_TRANSIT ?? 0), false],
          ['Sebagian Sampai', numFmt(d.SEBAGIAN_SAMPAI ?? 0), false],
          ['Menunggu Konfirmasi Retur', numFmt(d.MENUNGGU_RETUR ?? 0), false],
          ['Retur', numFmt(d.RETUR ?? 0), false],
          ['Total Distribusi', numFmt(val)],
        ],
      };
    })(),
  ].filter(Boolean);
}

export function buildDealerKpis(widgets, canWidget) {
  return [
    canWidget('totalDealer') && (() => {
      const d = unwrap(widgets.totalDealer) ?? {};
      const val = Number(d.total_dealer ?? 0);
      return {
        label: 'Total Dealer',
        value: numFmt(val),
        fullValue: `${numFmt(val)} dealer`,
        hint: 'dealer terdaftar',
        desc: 'Jumlah dealer aktif yang terdaftar di dalam jaringan sistem.',
        icon: 'store',
        tone: 'orange',
        target: MENU_DEALER,
        infoItems: [['Total Dealer', numFmt(val)]],
      };
    })(),
  ].filter(Boolean);
}

export function buildKonsumenKpis(widgets, canWidget) {
  return [
    canWidget('totalKonsumen') && (() => {
      const d = unwrap(widgets.totalKonsumen) ?? {};
      const val = Number(d.total ?? 0);
      return {
        label: 'Total Konsumen',
        value: numFmt(val),
        fullValue: `${numFmt(val)} konsumen`,
        hint: `${numFmt(d.diterima ?? 0)} diterima · ${numFmt(d.menunggu ?? 0)} menunggu`,
        desc: 'Ringkasan jumlah konsumen berdasarkan status verifikasi.',
        icon: 'id',
        tone: 'blue',
        target: MENU_KONSUMEN,
        infoItems: [
          ['Menunggu Verifikasi', numFmt(d.menunggu ?? 0), false],
          ['Diterima', numFmt(d.diterima ?? 0), false],
          ['Revisi', numFmt(d.revisi ?? 0), false],
          ['Ditolak', numFmt(d.ditolak ?? 0), false],
          ['Total Konsumen', numFmt(val)],
        ],
      };
    })(),
  ].filter(Boolean);
}

export function buildAkunKpis(widgets, canWidget) {
  return [
    canWidget('totalAkun') && (() => {
      const d = unwrap(widgets.totalAkun) ?? {};
      const val = Number(d.total ?? 0);
      return {
        label: 'Total Akun',
        value: numFmt(val),
        fullValue: `${numFmt(val)} akun`,
        hint: `${numFmt(d.aktif ?? 0)} aktif · ${numFmt(d.pending ?? 0)} pending`,
        desc: 'Ringkasan status akun pengguna yang terdaftar di sistem.',
        icon: 'shield',
        tone: 'green',
        target: MENU_ACC,
        infoItems: [
          ['Aktif', numFmt(d.aktif ?? 0), false],
          ['Pending', numFmt(d.pending ?? 0), false],
          ['Nonaktif', numFmt(d.nonaktif ?? 0), false],
          ['Ditolak', numFmt(d.ditolak ?? 0), false],
          ['Total Akun', numFmt(val)],
        ],
      };
    })(),
  ].filter(Boolean);
}
