export function KpiCard({ titulo, valor, variacion }) {
  const card = document.createElement('div');
  card.className = 'kpi-card';

  const hasVariation = Number.isFinite(Number(variacion));
  const esPositivo = Number(variacion) >= 0;
  const badgeClass = esPositivo ? 'badge-up' : 'badge-down';
  const signo = esPositivo ? '+' : '';

  card.innerHTML = `
    <div class="kpi-title">${titulo}</div>
    <div class="kpi-value">${valor}</div>
    ${hasVariation ? `<span class="kpi-badge ${badgeClass}">${signo}${variacion}% vs anterior</span>` : ''}
  `;
  return card;
}
