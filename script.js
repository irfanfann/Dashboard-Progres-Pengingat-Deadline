// 1. Ambil data tersimpan dari browser (kalau belum ada, mulai dengan array kosong)
let daftarProgres = JSON.parse(localStorage.getItem('progresSaya') || '[]');
let daftarDeadline = JSON.parse(localStorage.getItem('deadlineSaya') || '[]');
let modeFilter = 'month'; // 'month', 'year', atau 'all'

// 2. Ambil tanggal & jam sekarang (Waktu Indonesia / WIB)
function ambilWaktuWIB() {
  const sekarang = new Date();

  const tanggal = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(sekarang); // contoh: "2026-11-27"

  const jam = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(sekarang); // contoh: "09:51"

  return { tanggal, jam };
}

const waktuAwal = ambilWaktuWIB();
const hariIniWIB = waktuAwal.tanggal;
const [tahunAwal, bulanAwal] = hariIniWIB.split('-');

// 3. Ambil elemen-elemen HTML
const filterMonth = document.getElementById('filterMonth');
const filterYear = document.getElementById('filterYear');
const activeFilterLabel = document.getElementById('activeFilterLabel');
const historyHint = document.getElementById('historyHint');

const statCount = document.getElementById('statCount');
const statMinutes = document.getElementById('statMinutes');
const statPendingDeadlines = document.getElementById('statPendingDeadlines');

const progressForm = document.getElementById('progressForm');
const progDate = document.getElementById('progDate');
const progCategory = document.getElementById('progCategory');
const progTitle = document.getElementById('progTitle');
const progMinutes = document.getElementById('progMinutes');
const progNotes = document.getElementById('progNotes');
const progressListEl = document.getElementById('progressList');

const deadlineForm = document.getElementById('deadlineForm');
const deadlineTitle = document.getElementById('deadlineTitle');
const deadlineDate = document.getElementById('deadlineDate');
const deadlineTime = document.getElementById('deadlineTime');
const deadlineListEl = document.getElementById('deadlineList');

const reminderBanner = document.getElementById('reminderBanner');
const reminderSummary = document.getElementById('reminderSummary');
const enableNotifBtn = document.getElementById('enableNotifBtn');
const dismissBannerBtn = document.getElementById('dismissBannerBtn');

// Isi nilai awal tanggal di form & filter
if (filterMonth) filterMonth.value = bulanAwal;
if (filterYear) filterYear.value = tahunAwal;
if (progDate) progDate.value = hariIniWIB;
if (deadlineDate) deadlineDate.value = hariIniWIB;

// 4. Fungsi bantu untuk menyimpan ke localStorage
function simpanKeBrowser() {
  localStorage.setItem('progresSaya', JSON.stringify(daftarProgres));
  localStorage.setItem('deadlineSaya', JSON.stringify(daftarDeadline));
}

// 5. Bunyi notifikasi pakai file MP3
function bunyiNotif() {
  try {
    const audio = new Audio('Sound_Notif.mp3'); // Sesuaikan nama & lokasi file
    audio.volume = 0.7; // Volume dari 0.0 sampai 1.0
    audio.play();
  } catch (e) {
    // Abaikan jika gagal diputar
  }
}

// 6. Tampilkan daftar progres & hitung ringkasan
function tampilkanProgres() {
  const blnDipilih = (filterMonth && filterMonth.value) || bulanAwal;
  const thnDipilih = (filterYear && filterYear.value) || tahunAwal;

  const hasilFilter = [];

  for (let i = 0; i < daftarProgres.length; i++) {
    const item = daftarProgres[i];

    if (modeFilter === 'month' && item.date.startsWith(thnDipilih + '-' + blnDipilih)) {
      hasilFilter.push({ data: item, indexAsli: i });
    } else if (modeFilter === 'year' && item.date.startsWith(thnDipilih + '-')) {
      hasilFilter.push({ data: item, indexAsli: i });
    } else if (modeFilter === 'all') {
      hasilFilter.push({ data: item, indexAsli: i });
    }
  }

  // Update label info periode
  if (modeFilter === 'month') {
    activeFilterLabel.textContent = 'Rekap bulan: ' + thnDipilih + '-' + blnDipilih;
    historyHint.textContent = 'Bulan ' + thnDipilih + '-' + blnDipilih;
  } else if (modeFilter === 'year') {
    activeFilterLabel.textContent = 'Rekap tahun: ' + thnDipilih;
    historyHint.textContent = 'Tahun ' + thnDipilih;
  } else {
    activeFilterLabel.textContent = 'Semua histori progres';
    historyHint.textContent = 'Semua histori';
  }

  // Hitung jumlah & total menit
  let totalMenit = 0;
  for (let i = 0; i < hasilFilter.length; i++) {
    totalMenit += Number(hasilFilter[i].data.minutes || 0);
  }
  statCount.textContent = hasilFilter.length;
  statMinutes.textContent = totalMenit + ' mnt';

  // Tampilkan isi list
  progressListEl.innerHTML = '';
  if (hasilFilter.length === 0) {
    progressListEl.innerHTML = '<li class="empty">Belum ada progres pada periode ini.</li>';
    return;
  }

  for (let i = 0; i < hasilFilter.length; i++) {
    const item = hasilFilter[i].data;
    const idx = hasilFilter[i].indexAsli;

    progressListEl.innerHTML += `
      <li>
        <div>
          <div><span class="badge">${item.category}</span><span class="item-title">${item.title}</span></div>
          <div class="item-meta">Tanggal: ${item.date} • Durasi: ${item.minutes} menit</div>
          ${item.notes ? `<div class="item-notes">${item.notes}</div>` : ''}
        </div>
        <button type="button" class="del-btn" onclick="hapusProgres(${idx})">✕</button>
      </li>
    `;
  }
}

function hapusProgres(index) {
  daftarProgres.splice(index, 1);
  simpanKeBrowser();
  tampilkanProgres();
}

// 7. Tampilkan daftar deadline & cek pengingat WIB
function tampilkanDeadline() {
  const { tanggal: tglWIB, jam: jamWIB } = ambilWaktuWIB();
  deadlineListEl.innerHTML = '';

  let jumlahBelumSelesai = 0;
  const tugasJatuhTempo = [];
  let adaNotifBaru = false;

  for (let i = 0; i < daftarDeadline.length; i++) {
    const item = daftarDeadline[i];
    const jamTarget = item.time || '09:00';

    if (!item.done) {
      jumlahBelumSelesai++;
    }

    // Tentukan badge status
    let badge = '<span class="badge">Mendatang</span>';
    const sudahLewatJamHariIni = (item.date === tglWIB && jamWIB >= jamTarget);

    if (item.done) {
      badge = '<span class="badge badge-done">Selesai</span>';
    } else if (item.date < tglWIB || sudahLewatJamHariIni) {
      badge = '<span class="badge badge-overdue">Terlewat / Jatuh Tempo</span>';
    } else if (item.date === tglWIB) {
      badge = '<span class="badge badge-due-today">Hari Ini</span>';
    }

    // Cek apakah sudah waktunya diingatkan
    if (!item.done && (item.date < tglWIB || sudahLewatJamHariIni)) {
      tugasJatuhTempo.push(item.title + ' (' + jamTarget + ' WIB)');

      const kunciNotif = tglWIB + '_' + jamTarget;
      if (item.lastNotif !== kunciNotif) {
        item.lastNotif = kunciNotif;
        adaNotifBaru = true;
      }
    }

    deadlineListEl.innerHTML += `
      <li class="deadline-item ${item.done ? 'completed' : ''}">
        <div>
          <div>${badge}<span class="item-title">${item.title}</span></div>
          <div class="item-meta">Tanggal: ${item.date} • Jam: ${jamTarget} WIB</div>
        </div>
        <div class="item-actions">
          <button type="button" class="btn-sm btn-secondary" onclick="ubahStatusDeadline(${i})">
            ${item.done ? 'Buka' : 'Selesai'}
          </button>
          <button type="button" class="del-btn" onclick="hapusDeadline(${i})">✕</button>
        </div>
      </li>
    `;
  }

  statPendingDeadlines.textContent = jumlahBelumSelesai;

  if (daftarDeadline.length === 0) {
    deadlineListEl.innerHTML = '<li class="empty">Belum ada deadline yang dijadwalkan.</li>';
  }

  // Tampilkan banner & bunyikan notif jika ada tugas jatuh tempo
  if (tugasJatuhTempo.length > 0) {
    reminderSummary.textContent = tugasJatuhTempo.length + ' tugas jatuh tempo (' + jamWIB + ' WIB): ' + tugasJatuhTempo.join(', ');
    reminderBanner.classList.remove('hidden');

    if (adaNotifBaru) {
      simpanKeBrowser();
      bunyiNotif();
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('Pengingat Deadline (WIB)', { body: tugasJatuhTempo.join(', ') });
      }
    }
  } else {
    reminderBanner.classList.add('hidden');
  }
}

function ubahStatusDeadline(index) {
  daftarDeadline[index].done = !daftarDeadline[index].done;
  if (!daftarDeadline[index].done) {
    daftarDeadline[index].lastNotif = '';
  }
  simpanKeBrowser();
  tampilkanDeadline();
}

function hapusDeadline(index) {
  daftarDeadline.splice(index, 1);
  simpanKeBrowser();
  tampilkanDeadline();
}

// 8. Aksi saat form progres dikirim
progressForm.addEventListener('submit', function (e) {
  e.preventDefault();

  daftarProgres.unshift({
    date: progDate.value || hariIniWIB,
    category: progCategory.value.trim() || 'Umum',
    title: progTitle.value.trim(),
    minutes: Number(progMinutes.value) || 0,
    notes: progNotes.value.trim()
  });

  simpanKeBrowser();
  progCategory.value = '';
  progTitle.value = '';
  progNotes.value = '';
  tampilkanProgres();
});

// 9. Aksi saat form deadline dikirim
deadlineForm.addEventListener('submit', function (e) {
  e.preventDefault();

  daftarDeadline.push({
    title: deadlineTitle.value.trim(),
    date: deadlineDate.value || hariIniWIB,
    time: deadlineTime.value || '09:00',
    done: false,
    lastNotif: ''
  });

  simpanKeBrowser();
  deadlineTitle.value = '';
  tampilkanDeadline();
});

// 10. Tombol filter & notifikasi
const viewMonthBtn = document.getElementById('viewMonthBtn');
const viewYearBtn = document.getElementById('viewYearBtn');
const viewHistoryBtn = document.getElementById('viewHistoryBtn');

if (viewMonthBtn) {
  viewMonthBtn.onclick = function () {
    modeFilter = 'month';
    tampilkanProgres();
  };
}

if (viewYearBtn) {
  viewYearBtn.onclick = function () {
    modeFilter = 'year';
    tampilkanProgres();
  };
}

if (viewHistoryBtn) {
  viewHistoryBtn.onclick = function () {
    modeFilter = 'all';
    tampilkanProgres();
  };
}

if (filterMonth) {
  filterMonth.onchange = function () {
    modeFilter = 'month';
    tampilkanProgres();
  };
}

if (filterYear) {
  filterYear.onchange = function () {
    modeFilter = 'year';
    tampilkanProgres();
  };
}

enableNotifBtn.onclick = async function () {
  bunyiNotif();
  if ('Notification' in window) {
    const izin = await Notification.requestPermission();
    if (izin === 'granted') {
      new Notification('Pengingat Aktif (WIB)', { body: 'Notifikasi waktu Indonesia sudah aktif.' });
    }
  }
};

dismissBannerBtn.onclick = function () {
  reminderBanner.classList.add('hidden');
};

// 11. Jalankan pertama kali & cek waktu setiap 30 detik
tampilkanProgres();
tampilkanDeadline();
setInterval(tampilkanDeadline, 30000);