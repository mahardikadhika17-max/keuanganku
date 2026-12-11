(function (global) {
  const ns = (global.KeuanganKu = global.KeuanganKu || {});

  function formatRupiah(amount) {
    const num = Math.round(Number(amount) || 0);
    const formatted = Math.abs(num)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return num < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
  }

  function formatCompactRupiah(amount) {
    const num = Math.abs(Number(amount) || 0);
    if (num >= 1_000_000_000) {
      return `Rp ${(num / 1_000_000_000).toFixed(1).replace('.0', '').replace('.', ',')} M`;
    }
    if (num >= 1_000_000) {
      return `Rp ${(num / 1_000_000).toFixed(1).replace('.0', '').replace('.', ',')} jt`;
    }
    if (num >= 100_000) {
      return `Rp ${Math.round(num / 1_000)} rb`;
    }
    return formatRupiah(num);
  }

  function parseRupiahInput(raw) {
    const digits = String(raw || '').replace(/[^\d]/g, '');
    return digits ? parseInt(digits, 10) : 0;
  }

  function formatDigitsInput(raw) {
    const digits = String(raw || '').replace(/[^\d]/g, '');
    if (!digits) return '';
    return parseInt(digits, 10)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function toLocalISODate(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseISODateLocal(iso) {
    const [y, m, d] = String(iso).split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  }

  const MONTHS_SHORT = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
  ];

  const DAYS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

  function formatDateID(isoDate, referenceISO = toLocalISODate()) {
    if (!isoDate) return '-';
    if (isoDate === referenceISO) return 'Hari Ini';

    const refDate = parseISODateLocal(referenceISO);
    const yesterday = new Date(refDate);
    yesterday.setDate(refDate.getDate() - 1);
    if (isoDate === toLocalISODate(yesterday)) return 'Kemarin';

    const dt = parseISODateLocal(isoDate);
    return `${DAYS_SHORT[dt.getDay()]}, ${dt.getDate()} ${MONTHS_SHORT[dt.getMonth()]} ${dt.getFullYear()}`;
  }

  function escapeHTML(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  ns.format = {
    formatRupiah,
    formatCompactRupiah,
    parseRupiahInput,
    formatDigitsInput,
    toLocalISODate,
    parseISODateLocal,
    formatDateID,
    escapeHTML
  };
})(window);
