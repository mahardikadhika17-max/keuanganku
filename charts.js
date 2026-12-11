(function (global) {
  const ns = (global.KeuanganKu = global.KeuanganKu || {});

  function renderImpulsiveDonutSVG(breakdown) {
    const formatRupiah = ns.format.formatRupiah;
    const { impulsivePct, nonImpulsivePct, total, impulsiveTotal, nonImpulsiveTotal } = breakdown;

    if (total === 0) {
      return `
        <div class="chart-empty">
          <svg viewBox="0 0 140 140" class="donut-svg" aria-hidden="true">
            <circle cx="70" cy="70" r="52" fill="none" stroke="#e2e8f0" stroke-width="18" />
            <text x="70" y="67" text-anchor="middle" class="donut-center-value">0%</text>
            <text x="70" y="84" text-anchor="middle" class="donut-center-sub">Belum ada data</text>
          </svg>
        </div>
      `;
    }

    const radius = 52;
    const circumference = 2 * Math.PI * radius;
    const nonImpDash = (nonImpulsiveTotal / total) * circumference;
    const impDash = (impulsiveTotal / total) * circumference;
    const impOffset = -nonImpDash;

    return `
      <div class="donut-wrap">
        <svg viewBox="0 0 140 140" class="donut-svg" role="img" aria-label="Perbandingan Pengeluaran Impulsif ${impulsivePct}% dan Kebutuhan ${nonImpulsivePct}%">
          <circle cx="70" cy="70" r="${radius}" fill="none" stroke="#f1f5f9" stroke-width="18" />
          ${
            nonImpulsiveTotal > 0
              ? `<circle cx="70" cy="70" r="${radius}" fill="none" stroke="#0d9488" stroke-width="18"
                  stroke-dasharray="${nonImpDash.toFixed(2)} ${circumference.toFixed(2)}"
                  stroke-dashoffset="0"
                  transform="rotate(-90 70 70)" stroke-linecap="butt" />`
              : ''
          }
          ${
            impulsiveTotal > 0
              ? `<circle cx="70" cy="70" r="${radius}" fill="none" stroke="#f97316" stroke-width="18"
                  stroke-dasharray="${impDash.toFixed(2)} ${circumference.toFixed(2)}"
                  stroke-dashoffset="${impOffset.toFixed(2)}"
                  transform="rotate(-90 70 70)" stroke-linecap="butt" />`
              : ''
          }
          <text x="70" y="66" text-anchor="middle" class="donut-center-value">${impulsivePct}%</text>
          <text x="70" y="84" text-anchor="middle" class="donut-center-sub">Impulsif</text>
        </svg>

        <div class="donut-legend">
          <div class="legend-item">
            <div class="legend-head">
              <span class="dot dot-need"></span>
              <span class="legend-label">Kebutuhan</span>
              <strong class="legend-pct">${nonImpulsivePct}%</strong>
            </div>
            <div class="legend-amount">${formatRupiah(nonImpulsiveTotal)}</div>
          </div>
          <div class="legend-item">
            <div class="legend-head">
              <span class="dot dot-impulse"></span>
              <span class="legend-label">Impulsif</span>
              <strong class="legend-pct text-impulse">${impulsivePct}%</strong>
            </div>
            <div class="legend-amount">${formatRupiah(impulsiveTotal)}</div>
          </div>
        </div>
      </div>
    `;
  }

  ns.charts = { renderImpulsiveDonutSVG };
})(window);
