export const formatRp = (val) =>
  `Rp ${new Intl.NumberFormat('id-ID').format(Number(val) || 0)}`;

export const formatThousands = (digits) => {
  if (digits === '' || digits == null) return '';
  return new Intl.NumberFormat('id-ID').format(Number(digits));
};

export const isMainDealer = (dealer) =>
  !dealer?.dealer_name || String(dealer.dealer_name).trim().toLowerCase() === 'main dealer';
