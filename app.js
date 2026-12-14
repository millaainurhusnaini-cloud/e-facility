const INITIAL_FACILITIES = [
  {
    id: 'lab-komputer',
    name: 'Lab Komputer',
    description: 'Fasilitas praktikum komputer kampus untuk kegiatan belajar, pemrograman, dan ujian.',
    specNote: 'Kampus UNPAM • Kapasitas 40 PC',
    totalUnits: 1,
    availableUnits: 1,
    unitLabel: 'Ruangan'
  },
  {
    id: 'ruang-diskusi',
    name: 'Ruang Diskusi',
    description: 'Ruangan diskusi kelompok dan rapat mahasiswa yang nyaman.',
    specNote: 'Kampus UNPAM • Kapasitas 12 Orang',
    totalUnits: 1,
    availableUnits: 1,
    unitLabel: 'Ruangan'
  },
  {
    id: 'proyektor',
    name: 'Proyektor',
    description: 'Perangkat proyektor untuk presentasi perkuliahan, seminar, dan diskusi kelas.',
    specNote: 'Sarpras UNPAM • 5 Unit Tersedia',
    totalUnits: 5,
    availableUnits: 5,
    unitLabel: 'Unit'
  }
];

const KEY_FAC = 'unpam_portal_fac_v1';
const KEY_BKG = 'unpam_portal_bkg_v1';
const KEY_DFT = 'unpam_portal_dft_v1';

function cloneData(data) {
  return JSON.parse(JSON.stringify(data));
}

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : cloneData(fallback);
  } catch {
    return cloneData(fallback);
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Abaikan jika penyimpanan dibatasi browser
  }
}

let facilities = readStorage(KEY_FAC, INITIAL_FACILITIES);
let bookings = readStorage(KEY_BKG, []);
let currentFilter = 'all';
let searchText = '';
let lastReceiptText = '';

function saveData() {
  writeStorage(KEY_FAC, facilities);
  writeStorage(KEY_BKG, bookings);
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* Statistik */
function setupStats() {
  const elJenis = document.getElementById('stat-jenis');
  const elTersedia = document.getElementById('stat-tersedia');
  const elDipinjam = document.getElementById('stat-dipinjam');
  if (!elJenis || !elTersedia || !elDipinjam) return;

  const tersedia = facilities.reduce((sum, item) => sum + item.availableUnits, 0);
  const dipinjam = bookings
    .filter((b) => b.status === 'Dipinjam')
    .reduce((sum, b) => sum + b.jumlah, 0);

  elJenis.textContent = String(facilities.length);
  elTersedia.textContent = String(tersedia);
  elDipinjam.textContent = String(dipinjam);
}

/* Katalog */
function setupCatalog() {
  const grid = document.getElementById('catalog-grid');
  if (!grid) return null;

  function render() {
    grid.innerHTML = '';
    const list = facilities.filter((item) => {
      const tersedia = item.availableUnits > 0;
      const okFilter =
        currentFilter === 'all' ||
        (currentFilter === 'tersedia' && tersedia) ||
        (currentFilter === 'dipinjam' && !tersedia);
      const okSearch =
        item.name.toLowerCase().includes(searchText.toLowerCase()) ||
        item.description.toLowerCase().includes(searchText.toLowerCase());
      return okFilter && okSearch;
    });

    if (!list.length) {
      grid.innerHTML = '<div class="box card-item empty-cell">Fasilitas tidak ditemukan.</div>';
      return;
    }

    list.forEach((item) => {
      const tersedia = item.availableUnits > 0;
      const badge = tersedia
        ? `<span class="badge badge-ok">Tersedia (${item.availableUnits}/${item.totalUnits} ${esc(item.unitLabel)})</span>`
        : `<span class="badge badge-warn">Dipinjam (0/${item.totalUnits} ${esc(item.unitLabel)})</span>`;

      const card = document.createElement('article');
      card.className = 'box card-item';
      card.innerHTML = `
        <div>
          <div class="card-top">
            <strong>${esc(item.unitLabel)}</strong>
            ${badge}
          </div>
          <h3>${esc(item.name)}</h3>
          <p>${esc(item.description)}</p>
          <div class="meta-note">${esc(item.specNote)}</div>
        </div>
        <div class="quick-box">
          <div class="quick-row">
            <input
              type="text"
              id="q-name-${esc(item.id)}"
              placeholder="Nama peminjam..."
              ${!tersedia ? 'disabled' : ''}
            />
            <input
              type="number"
              id="q-qty-${esc(item.id)}"
              min="1"
              max="${Math.max(1, item.availableUnits)}"
              value="1"
              ${!tersedia ? 'disabled' : ''}
            />
          </div>
          <button
            type="button"
            class="btn btn-navy btn-sm btn-full"
            data-pinjam="${esc(item.id)}"
            ${!tersedia ? 'disabled' : ''}
          >
            ${tersedia ? 'Pinjam & Isi Form' : 'Sedang Dipinjam'}
          </button>
        </div>
      `;
      grid.appendChild(card);
    });

    document.querySelectorAll('[data-pinjam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-pinjam');
        const fac = facilities.find((f) => f.id === id);
        if (!fac || fac.availableUnits <= 0) return;

        const nameInput = document.getElementById(`q-name-${id}`);
        const qtyInput = document.getElementById(`q-qty-${id}`);
        const nama = nameInput ? nameInput.value.trim() : '';
        const qtyRaw = qtyInput ? parseInt(qtyInput.value, 10) : 1;
        const qty = Math.min(Math.max(1, Number.isNaN(qtyRaw) ? 1 : qtyRaw), fac.availableUnits);

        writeStorage(KEY_DFT, { nama, facilityId: fac.id, jumlah: qty });

        const formSec = document.getElementById('form-section');
        const inpNama = document.getElementById('input-nama');
        const selFac = document.getElementById('select-fasilitas');
        const inpQty = document.getElementById('input-jumlah');

        if (formSec && inpNama && selFac && inpQty) {
          if (nama) inpNama.value = nama;
          selFac.value = fac.id;
          inpQty.max = String(fac.availableUnits);
          inpQty.value = String(qty);
          formSec.scrollIntoView({ behavior: 'smooth' });
        } else {
          window.location.href = 'pinjam.html';
        }
      });
    });
  }

  document.getElementById('search-input')?.addEventListener('input', (e) => {
    searchText = e.target.value;
    render();
  });

  document.querySelectorAll('.chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      currentFilter = chip.getAttribute('data-filter') || 'all';
      render();
    });
  });

  render();
  return render;
}

/* Form Peminjaman */
function setupForm(onUpdate) {
  const form = document.getElementById('booking-form');
  if (!form) return null;

  const selFac = document.getElementById('select-fasilitas');
  const inpNama = document.getElementById('input-nama');
  const inpNim = document.getElementById('input-nim');
  const inpKelas = document.getElementById('input-kelas');
  const inpQty = document.getElementById('input-jumlah');
  const inpTgl = document.getElementById('input-tanggal');
  const inpWkt = document.getElementById('input-waktu');
  const inpKet = document.getElementById('input-keterangan');
  const alertEl = document.getElementById('form-alert');
  const modal = document.getElementById('receipt-modal');
  const receiptContent = document.getElementById('receipt-content');

  function showErr(msg) {
    if (!alertEl) return;
    alertEl.textContent = msg;
    alertEl.className = 'alert alert-err';
    alertEl.classList.remove('hidden');
  }

  function hideAlert() {
    alertEl?.classList.add('hidden');
  }

  function syncQuantityLimit() {
    const chosen = facilities.find((f) => f.id === selFac.value);
    const maxVal = chosen && chosen.availableUnits > 0 ? chosen.availableUnits : 1;
    inpQty.max = String(maxVal);
    const currentVal = parseInt(inpQty.value, 10) || 1;
    if (currentVal > maxVal) inpQty.value = String(maxVal);
    if (currentVal < 1) inpQty.value = '1';
  }

  function setToday() {
    const now = new Date();
    const offsetMs = now.getTimezoneOffset() * 60000;
    const today = new Date(now.getTime() - offsetMs).toISOString().split('T')[0];
    inpTgl.value = today;
    inpTgl.min = today;
    if (!inpWkt.value) inpWkt.value = '09:00';
  }

  function renderOptions() {
    const prev = selFac.value;
    selFac.innerHTML = '<option value="">-- Pilih Fasilitas --</option>';
    facilities.forEach((f) => {
      const opt = document.createElement('option');
      opt.value = f.id;
      opt.textContent = f.availableUnits > 0
        ? `${f.name} — Tersedia (${f.availableUnits} ${f.unitLabel})`
        : `${f.name} — Dipinjam`;
      selFac.appendChild(opt);
    });
    if (prev && facilities.some((f) => f.id === prev)) {
      selFac.value = prev;
    }
    syncQuantityLimit();
  }

  function loadDraft() {
    const d = readStorage(KEY_DFT, null);
    if (!d || typeof d !== 'object') return;
    if (d.nama) inpNama.value = d.nama;
    if (d.facilityId && facilities.some((x) => x.id === d.facilityId)) {
      selFac.value = d.facilityId;
      syncQuantityLimit();
      const maxAllowed = parseInt(inpQty.max, 10) || 1;
      const desiredQty = parseInt(d.jumlah, 10) || 1;
      inpQty.value = String(Math.min(Math.max(1, desiredQty), maxAllowed));
    }
  }

  selFac.addEventListener('change', syncQuantityLimit);

  document.getElementById('btn-demo-fill')?.addEventListener('click', () => {
    const avail = facilities.find((f) => f.availableUnits > 0) || facilities[0];
    inpNama.value = "Milla Ai'nurhusnaini";
    inpNim.value = '241091700650';
    inpKelas.value = '05SIFE002';
    selFac.value = avail.id;
    syncQuantityLimit();
    inpQty.value = '1';
    setToday();
    inpKet.value = `Peminjaman ${avail.name} untuk kegiatan kampus UNPAM.`;
    hideAlert();
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    hideAlert();

    const nama = inpNama.value.trim();
    const nim = inpNim.value.trim();
    const kelas = inpKelas.value.trim();
    const facilityId = selFac.value;
    const jumlah = parseInt(inpQty.value, 10);
    const tanggal = inpTgl.value;
    const waktu = inpWkt.value;
    const keterangan = inpKet.value.trim();

    if (!nama || !nim || !kelas || !facilityId || !tanggal || !waktu || !keterangan) {
      showErr('Harap isi semua kolom formulir terlebih dahulu.');
      return;
    }

    const fac = facilities.find((f) => f.id === facilityId);
    if (!fac || fac.availableUnits <= 0) {
      showErr('Fasilitas sedang dipinjam atau unit tidak tersedia.');
      return;
    }

    if (Number.isNaN(jumlah) || jumlah < 1 || jumlah > fac.availableUnits) {
      showErr(`Jumlah pinjam harus antara 1 sampai ${fac.availableUnits} ${fac.unitLabel}.`);
      return;
    }

    const bentrok = bookings.some(
      (b) =>
        b.status === 'Dipinjam' &&
        b.facilityId === facilityId &&
        b.tanggal === tanggal &&
        b.waktu === waktu &&
        fac.totalUnits === 1
    );
    if (bentrok) {
      showErr('Jadwal bentrok pada tanggal dan waktu tersebut.');
      return;
    }

    const kode = `UNPAM-${Math.floor(100 + Math.random() * 900)}`;
    const record = {
      kode,
      nama,
      nim,
      kelas,
      facilityId: fac.id,
      facilityName: fac.name,
      unitLabel: fac.unitLabel,
      jumlah,
      tanggal,
      waktu,
      keterangan,
      status: 'Dipinjam'
    };

    fac.availableUnits -= jumlah;
    bookings.unshift(record);

    try {
      localStorage.removeItem(KEY_DFT);
    } catch {
      // Abaikan jika dibatasi
    }

    saveData();
    renderOptions();
    if (typeof onUpdate === 'function') onUpdate();

    if (receiptContent) {
      receiptContent.innerHTML = `
        <div class="receipt-line"><span>Kode</span><strong>${esc(record.kode)}</strong></div>
        <div class="receipt-line"><span>Nama</span><strong>${esc(record.nama)}</strong></div>
        <div class="receipt-line"><span>NIM / Kelas</span><strong>${esc(record.nim)} (${esc(record.kelas)})</strong></div>
        <div class="receipt-line"><span>Fasilitas</span><strong>${esc(record.facilityName)} (${record.jumlah} ${esc(record.unitLabel)})</strong></div>
        <div class="receipt-line"><span>Jadwal</span><strong>${esc(record.tanggal)} • ${esc(record.waktu)}</strong></div>
        <div class="receipt-line"><span>Keterangan</span><strong>${esc(record.keterangan)}</strong></div>
      `;
    }

    lastReceiptText = `Bukti E-Facility UNPAM (${record.kode}) - ${record.nama} (${record.nim}, ${record.kelas}) - ${record.facilityName} (${record.jumlah} ${record.unitLabel}) - ${record.tanggal} ${record.waktu} - ${record.keterangan}`;

    modal?.classList.remove('hidden');
    modal?.setAttribute('aria-hidden', 'false');
    form.reset();
    setToday();
    syncQuantityLimit();
  });

  function closeModal() {
    modal?.classList.add('hidden');
    modal?.setAttribute('aria-hidden', 'true');
  }

  document.getElementById('close-modal')?.addEventListener('click', closeModal);
  document.getElementById('done-modal-btn')?.addEventListener('click', closeModal);
  document.getElementById('copy-receipt-btn')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(lastReceiptText);
    } catch {
      window.prompt('Salin teks bukti peminjaman:', lastReceiptText);
    }
  });

  setToday();
  renderOptions();
  loadDraft();
  return renderOptions;
}

/* Status Peminjaman */
function setupStatus(onUpdate) {
  const tbody = document.getElementById('booking-list');
  if (!tbody) return null;

  const stAlert = document.getElementById('status-alert');

  function showStAlert(msg) {
    if (!stAlert) return;
    stAlert.textContent = msg;
    stAlert.className = 'alert alert-ok';
    stAlert.classList.remove('hidden');
  }

  function render() {
    if (!bookings.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-cell">Belum ada data peminjaman.</td></tr>';
      return;
    }

    tbody.innerHTML = '';
    bookings.forEach((b) => {
      const aktif = b.status === 'Dipinjam';
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${esc(b.kode)}</strong></td>
        <td><strong>${esc(b.nama)}</strong><br /><small>${esc(b.nim)} • ${esc(b.kelas)}</small></td>
        <td>${esc(b.facilityName)} (${b.jumlah} ${esc(b.unitLabel)})</td>
        <td>${esc(b.tanggal)}<br /><small>${esc(b.waktu)}</small></td>
        <td>${esc(b.keterangan)}</td>
        <td><span class="badge ${aktif ? 'badge-warn' : 'badge-done'}">${esc(b.status)}</span></td>
        <td>
          ${
            aktif
              ? `<button type="button" class="btn btn-outline btn-sm" data-kembali="${esc(b.kode)}">Kembalikan</button>`
              : '<small style="color:#15803d;font-weight:700;">Selesai</small>'
          }
        </td>
      `;
      tbody.appendChild(tr);
    });

    document.querySelectorAll('[data-kembali]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kode = btn.getAttribute('data-kembali');
        const item = bookings.find((x) => x.kode === kode);
        if (!item || item.status !== 'Dipinjam') return;

        item.status = 'Dikembalikan';
        const fac = facilities.find((f) => f.id === item.facilityId);
        if (fac) fac.availableUnits = Math.min(fac.totalUnits, fac.availableUnits + item.jumlah);

        saveData();
        render();
        if (typeof onUpdate === 'function') onUpdate();
        showStAlert(`Fasilitas ${item.facilityName} (${kode}) sudah dikembalikan.`);
      });
    });
  }

  document.getElementById('btn-reset-all')?.addEventListener('click', () => {
    facilities = cloneData(INITIAL_FACILITIES);
    bookings = [];
    try {
      localStorage.removeItem(KEY_DFT);
    } catch {
      // Abaikan jika dibatasi
    }
    saveData();
    render();
    if (typeof onUpdate === 'function') onUpdate();
    showStAlert('Data berhasil di-reset.');
  });

  render();
  return render;
}

let reCat = null;
let reOpt = null;
let reBkg = null;

function syncAll() {
  setupStats();
  if (typeof reCat === 'function') reCat();
  if (typeof reOpt === 'function') reOpt();
  if (typeof reBkg === 'function') reBkg();
}

setupStats();
reCat = setupCatalog();
reOpt = setupForm(syncAll);
reBkg = setupStatus(syncAll);