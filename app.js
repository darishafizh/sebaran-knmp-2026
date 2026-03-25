/* =============================================
   DASHBOARD SEBARAN LOKASI KNMP 2026
   Application Logic — Light KKP Theme
   ============================================= */

// ===== STATE =====
let filteredData = [...KNMP_DATA];
let currentPage = 1;
const pageSize = 25;
let sortField = 'no';
let sortDir = 'asc';
let map, markerCluster;
let chartProvinsi, chartKlaster, chartStatus, chartFungsi;

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  populateFilters();
  initMap();
  updateDashboard();

  ['filterProvinsi', 'filterKlaster', 'filterStatus', 'filterFungsi'].forEach(id => {
    document.getElementById(id).addEventListener('change', applyFilters);
  });
});

// ===== FILTERS =====
function populateFilters() {
  const provinsiSet = new Set();
  const klasterSet = new Set();
  const statusSet = new Set();
  const fungsiSet = new Set();

  KNMP_DATA.forEach(d => {
    if (d.provinsi) provinsiSet.add(d.provinsi);
    if (d.klaster) klasterSet.add(d.klaster);
    if (d.status) statusSet.add(d.status);
    if (d.fungsi) fungsiSet.add(d.fungsi);
  });

  fillSelect('filterProvinsi', [...provinsiSet].sort(), 'Semua Provinsi');
  fillSelect('filterKlaster', [...klasterSet].sort(), 'Semua Klaster');
  fillSelect('filterStatus', [...statusSet].sort(), 'Semua Status');
  fillSelect('filterFungsi', [...fungsiSet].sort(), 'Semua Fungsi');
}

function fillSelect(id, items, defaultLabel) {
  const el = document.getElementById(id);
  el.innerHTML = `<option value="">${defaultLabel}</option>`;
  items.forEach(item => {
    el.innerHTML += `<option value="${item}">${item}</option>`;
  });
}

function applyFilters() {
  const provinsi = document.getElementById('filterProvinsi').value;
  const klaster = document.getElementById('filterKlaster').value;
  const status = document.getElementById('filterStatus').value;
  const fungsi = document.getElementById('filterFungsi').value;
  const search = document.getElementById('searchInput').value.toLowerCase();

  filteredData = KNMP_DATA.filter(d => {
    if (provinsi && d.provinsi !== provinsi) return false;
    if (klaster && d.klaster !== klaster) return false;
    if (status && d.status !== status) return false;
    if (fungsi && d.fungsi !== fungsi) return false;
    if (search) {
      const haystack = [d.desa, d.kecamatan, d.kabkota, d.provinsi, d.klaster, d.sumber].join(' ').toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });

  currentPage = 1;
  updateDashboard();
}

function resetFilters() {
  document.getElementById('filterProvinsi').value = '';
  document.getElementById('filterKlaster').value = '';
  document.getElementById('filterStatus').value = '';
  document.getElementById('filterFungsi').value = '';
  document.getElementById('searchInput').value = '';
  applyFilters();
}

function handleSearch() {
  applyFilters();
}

// ===== UPDATE ALL =====
function updateDashboard() {
  updateSummaryCards();
  updateMap();
  updateCharts();
  updateTable();
}

// ===== SUMMARY CARDS =====
function updateSummaryCards() {
  const total = filteredData.length;
  const provSet = new Set(filteredData.map(d => d.provinsi));
  const hub = filteredData.filter(d => d.fungsi === 'CALON HUB').length;
  const penyangga = filteredData.filter(d => d.fungsi === 'CALON PENYANGGA').length;
  const survei = filteredData.filter(d => d.status === 'Survei').length;
  const belum = filteredData.filter(d => d.status === 'Belum Survei').length;

  animateValue('cardTotal', total);
  animateValue('cardProvinsi', provSet.size);
  animateValue('cardHub', hub);
  animateValue('cardPenyangga', penyangga);
  animateValue('cardSurvei', survei);
  animateValue('cardBelum', belum);

  document.getElementById('totalBadge').textContent = `${total.toLocaleString('id-ID')} Lokasi`;
}

function animateValue(id, endVal) {
  const el = document.getElementById(id);
  const startVal = parseInt(el.textContent.replace(/\./g, '')) || 0;
  if (startVal === endVal) {
    el.textContent = endVal.toLocaleString('id-ID');
    return;
  }
  const duration = 600;
  const startTime = performance.now();

  function tick(now) {
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = Math.round(startVal + (endVal - startVal) * eased);
    el.textContent = current.toLocaleString('id-ID');
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

// ===== MAP =====
function initMap() {
  map = L.map('map', {
    center: [-2.5, 118],
    zoom: 5,
    zoomControl: true,
    scrollWheelZoom: true,
  });

  // Light tile layer matching KKP theme
  L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>',
    subdomains: 'abcd',
    maxZoom: 19,
  }).addTo(map);

  markerCluster = L.markerClusterGroup({
    maxClusterRadius: 50,
    spiderfyOnMaxZoom: true,
    showCoverageOnHover: false,
    zoomToBoundsOnClick: true,
  });
  map.addLayer(markerCluster);
}

function updateMap() {
  markerCluster.clearLayers();

  const withCoords = filteredData.filter(d => d.lon !== null && d.lat !== null);

  withCoords.forEach(d => {
    const isHub = d.fungsi === 'CALON HUB';
    const isSurvei = d.status === 'Survei';

    const markerColor = isHub ? '#d97706' : '#059669';

    const icon = L.divIcon({
      html: `<div style="
        width: 12px; height: 12px;
        background: ${markerColor};
        border-radius: 50%;
        border: 2px solid #ffffff;
        box-shadow: 0 1px 4px rgba(0,0,0,0.3);
      "></div>`,
      className: '',
      iconSize: [12, 12],
      iconAnchor: [6, 6],
    });

    const statusBadge = isSurvei
      ? '<span class="popup-badge survei">Survei</span>'
      : '<span class="popup-badge belum">Belum Survei</span>';

    const fungsiBadge = isHub
      ? '<span class="popup-badge hub">Calon Hub</span>'
      : '<span class="popup-badge penyangga">Calon Penyangga</span>';

    const popup = `
      <div class="popup-title">${d.desa}</div>
      <div class="popup-row"><span class="popup-label">Kecamatan</span><span class="popup-value">${d.kecamatan}</span></div>
      <div class="popup-row"><span class="popup-label">Kab/Kota</span><span class="popup-value">${d.kabkota}</span></div>
      <div class="popup-row"><span class="popup-label">Provinsi</span><span class="popup-value">${d.provinsi}</span></div>
      <div class="popup-row"><span class="popup-label">Klaster</span><span class="popup-value">${d.klaster}</span></div>
      <div class="popup-row"><span class="popup-label">Status</span><span class="popup-value">${statusBadge}</span></div>
      <div class="popup-row"><span class="popup-label">Fungsi</span><span class="popup-value">${fungsiBadge}</span></div>
      <div class="popup-row"><span class="popup-label">Sumber</span><span class="popup-value">${d.sumber}</span></div>
    `;

    const marker = L.marker([d.lon, d.lat], { icon }).bindPopup(popup, { maxWidth: 300 });
    markerCluster.addLayer(marker);
  });

  if (withCoords.length > 0) {
    try {
      const group = L.featureGroup(markerCluster.getLayers());
      if (group.getBounds().isValid()) {
        map.fitBounds(group.getBounds().pad(0.1));
      }
    } catch (e) {
      map.setView([-2.5, 118], 5);
    }
  }
}

// ===== CHARTS =====
const CHART_COLORS = [
  '#0369a1', '#0e7490', '#059669', '#d97706', '#e11d48', '#7c3aed',
  '#0284c7', '#0891b2', '#10b981', '#f59e0b', '#f43f5e', '#8b5cf6',
  '#38bdf8', '#06b6d4', '#34d399', '#fbbf24', '#fb7185', '#a78bfa',
  '#7dd3fc', '#22d3ee', '#6ee7b7', '#fcd34d', '#fda4af', '#c4b5fd',
  '#bae6fd', '#a5f3fc', '#a7f3d0', '#fde68a', '#fecdd3', '#ddd6fe',
  '#e0f2fe', '#cffafe', '#d1fae5', '#fef3c7', '#ffe4e6', '#ede9fe',
  '#f0f9ff',
];

// Tooltip style for light theme
const tooltipStyle = {
  backgroundColor: 'rgba(255, 255, 255, 0.97)',
  titleColor: '#0f172a',
  bodyColor: '#475569',
  titleFont: { family: 'Inter', weight: '600' },
  bodyFont: { family: 'Inter' },
  borderColor: '#e2e8f0',
  borderWidth: 1,
  padding: 12,
  cornerRadius: 8,
};

function updateCharts() {
  updateProvinsiChart();
  updateKlasterChart();
  updateStatusChart();
  updateFungsiChart();
}

function updateProvinsiChart() {
  const counts = {};
  filteredData.forEach(d => {
    counts[d.provinsi] = (counts[d.provinsi] || 0) + 1;
  });

  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const labels = sorted.map(s => s[0]);
  const data = sorted.map(s => s[1]);

  if (chartProvinsi) chartProvinsi.destroy();

  chartProvinsi = new Chart(document.getElementById('chartProvinsi'), {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Jumlah Lokasi',
        data,
        backgroundColor: CHART_COLORS.slice(0, labels.length),
        borderRadius: 4,
        borderSkipped: false,
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: tooltipStyle,
      },
      scales: {
        x: {
          grid: { color: 'rgba(0,0,0,0.04)' },
          ticks: { color: '#475569', font: { family: 'Inter', size: 11 } },
        },
        y: {
          grid: { display: false },
          ticks: { color: '#0f172a', font: { family: 'Inter', size: 11, weight: '500' } },
        }
      }
    }
  });

  // Set canvas container height based on data count for full area usage
  const canvas = document.getElementById('chartProvinsi');
  canvas.parentElement.style.height = Math.max(400, labels.length * 28) + 'px';
  canvas.style.maxHeight = 'none';
}

function updateKlasterChart() {
  const counts = {};
  filteredData.forEach(d => {
    counts[d.klaster] = (counts[d.klaster] || 0) + 1;
  });

  const labels = Object.keys(counts);
  const data = Object.values(counts);

  if (chartKlaster) chartKlaster.destroy();

  chartKlaster = new Chart(document.getElementById('chartKlaster'), {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: ['#0369a1', '#0e7490', '#059669', '#d97706', '#e11d48', '#7c3aed'],
        borderWidth: 2,
        borderColor: '#ffffff',
        hoverOffset: 8,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      cutout: '50%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: '#475569',
            font: { family: 'Inter', size: 11 },
            padding: 14,
            usePointStyle: true,
            pointStyleWidth: 10,
          }
        },
        tooltip: {
          ...tooltipStyle,
          callbacks: {
            label: (ctx) => {
              const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
              const pct = ((ctx.raw / total) * 100).toFixed(1);
              return ` ${ctx.label}: ${ctx.raw} (${pct}%)`;
            }
          }
        }
      }
    }
  });
}

function updateStatusChart() {
  const counts = {};
  filteredData.forEach(d => {
    counts[d.status] = (counts[d.status] || 0) + 1;
  });

  const labels = Object.keys(counts);
  const data = Object.values(counts);

  if (chartStatus) chartStatus.destroy();

  chartStatus = new Chart(document.getElementById('chartStatus'), {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: ['#cbd5e1', '#0e7490'],
        borderWidth: 2,
        borderColor: '#ffffff',
        hoverOffset: 8,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      cutout: '50%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: '#475569',
            font: { family: 'Inter', size: 11 },
            padding: 14,
            usePointStyle: true,
            pointStyleWidth: 10,
          }
        },
        tooltip: {
          ...tooltipStyle,
          callbacks: {
            label: (ctx) => {
              const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
              const pct = ((ctx.raw / total) * 100).toFixed(1);
              return ` ${ctx.label}: ${ctx.raw} (${pct}%)`;
            }
          }
        }
      }
    }
  });
}

function updateFungsiChart() {
  const counts = {};
  filteredData.forEach(d => {
    counts[d.fungsi] = (counts[d.fungsi] || 0) + 1;
  });

  const labels = Object.keys(counts);
  const data = Object.values(counts);

  if (chartFungsi) chartFungsi.destroy();

  chartFungsi = new Chart(document.getElementById('chartFungsi'), {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: ['#d97706', '#059669'],
        borderWidth: 2,
        borderColor: '#ffffff',
        hoverOffset: 8,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      cutout: '50%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: '#475569',
            font: { family: 'Inter', size: 11 },
            padding: 14,
            usePointStyle: true,
            pointStyleWidth: 10,
          }
        },
        tooltip: {
          ...tooltipStyle,
          callbacks: {
            label: (ctx) => {
              const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
              const pct = ((ctx.raw / total) * 100).toFixed(1);
              return ` ${ctx.label}: ${ctx.raw} (${pct}%)`;
            }
          }
        }
      }
    }
  });
}

// ===== TABLE =====
function updateTable() {
  // Sort
  const sorted = [...filteredData].sort((a, b) => {
    let va = a[sortField] ?? '';
    let vb = b[sortField] ?? '';
    if (typeof va === 'string') va = va.toLowerCase();
    if (typeof vb === 'string') vb = vb.toLowerCase();
    if (va < vb) return sortDir === 'asc' ? -1 : 1;
    if (va > vb) return sortDir === 'asc' ? 1 : -1;
    return 0;
  });

  // Pagination
  const totalPages = Math.ceil(sorted.length / pageSize);
  if (currentPage > totalPages) currentPage = totalPages || 1;
  const startIdx = (currentPage - 1) * pageSize;
  const pageData = sorted.slice(startIdx, startIdx + pageSize);

  // Render rows
  const tbody = document.getElementById('tableBody');
  tbody.innerHTML = '';

  pageData.forEach((d, i) => {
    const statusClass = d.status === 'Survei' ? 'survei' : 'belum-survei';
    const fungsiClass = d.fungsi === 'CALON HUB' ? 'hub' : 'penyangga';
    const fungsiLabel = d.fungsi === 'CALON HUB' ? 'Hub' : 'Penyangga';

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${startIdx + i + 1}</td>
      <td>${d.klaster}</td>
      <td>${d.provinsi}</td>
      <td>${d.kabkota}</td>
      <td>${d.kecamatan}</td>
      <td>${d.desa}</td>
      <td>${d.sumber}</td>
      <td><span class="table-badge ${statusClass}">${d.status}</span></td>
      <td><span class="table-badge ${fungsiClass}">${fungsiLabel}</span></td>
    `;
    tbody.appendChild(tr);
  });

  // Table info
  document.getElementById('tableInfo').textContent =
    `Menampilkan ${startIdx + 1}–${Math.min(startIdx + pageSize, sorted.length)} dari ${sorted.length} data`;

  renderPagination(totalPages);
}

function renderPagination(totalPages) {
  const container = document.getElementById('pagination');
  container.innerHTML = '';

  if (totalPages <= 1) return;

  const prevBtn = document.createElement('button');
  prevBtn.textContent = '← Prev';
  prevBtn.disabled = currentPage === 1;
  prevBtn.onclick = () => { currentPage--; updateTable(); };
  container.appendChild(prevBtn);

  const range = getPageRange(currentPage, totalPages);
  range.forEach(p => {
    if (p === '...') {
      const span = document.createElement('span');
      span.textContent = '...';
      span.style.color = '#94a3b8';
      span.style.padding = '0 0.25rem';
      container.appendChild(span);
    } else {
      const btn = document.createElement('button');
      btn.textContent = p;
      btn.classList.toggle('active', p === currentPage);
      btn.onclick = () => { currentPage = p; updateTable(); };
      container.appendChild(btn);
    }
  });

  const nextBtn = document.createElement('button');
  nextBtn.textContent = 'Next →';
  nextBtn.disabled = currentPage === totalPages;
  nextBtn.onclick = () => { currentPage++; updateTable(); };
  container.appendChild(nextBtn);
}

function getPageRange(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);

  const pages = [];
  pages.push(1);
  if (current > 3) pages.push('...');
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i++) pages.push(i);
  if (current < total - 2) pages.push('...');
  pages.push(total);
  return pages;
}

function sortTable(field) {
  if (sortField === field) {
    sortDir = sortDir === 'asc' ? 'desc' : 'asc';
  } else {
    sortField = field;
    sortDir = 'asc';
  }
  updateTable();
}
