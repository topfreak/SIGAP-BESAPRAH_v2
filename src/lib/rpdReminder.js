/**
 * SIGAP BESAPRAH - Engine Pengingat Pemutakhiran RPD Triwulanan (Setiap 3 Bulan)
 * Sesuai jadwal pemutakhiran Halaman III DIPA Kemenkeu:
 *  - Triwulan I  : 1–15 Januari
 *  - Triwulan II : 1–15 April
 *  - Triwulan III: 1–15 Juli
 *  - Triwulan IV : 1–15 Oktober
 */

export const QUARTER_WINDOWS = [
  { q: 1, monthIdx: 0, monthName: 'Januari', shortMonth: 'Jan', period: 'Jan–Mar', windowText: '1–15 Januari' },
  { q: 2, monthIdx: 3, monthName: 'April', shortMonth: 'Apr', period: 'Apr–Jun', windowText: '1–15 April' },
  { q: 3, monthIdx: 6, monthName: 'Juli', shortMonth: 'Jul', period: 'Jul–Sep', windowText: '1–15 Juli' },
  { q: 4, monthIdx: 9, monthName: 'Oktober', shortMonth: 'Okt', period: 'Okt–Des', windowText: '1–15 Oktober' },
];

/**
 * Evaluasi status pengingat RPD 3-bulanan berdasarkan tanggal berjalan & riwayat konfirmasi.
 */
export function getRpdReminderStatus(now = new Date(), confirmedMap = {}) {
  const year = now.getFullYear();
  const month = now.getMonth(); // 0..11
  const day = now.getDate();
  const todayMidnight = new Date(year, month, day);

  const qIdx = Math.floor(month / 3); // 0..3
  const currentQ = QUARTER_WINDOWS[qIdx];
  const currentQuarterKey = `${year}-TW${currentQ.q}`;
  const currentConfirmation = confirmedMap?.[currentQuarterKey] || null;

  const nextQIdx = (qIdx + 1) % 4;
  const nextYear = qIdx === 3 ? year + 1 : year;
  const nextQ = QUARTER_WINDOWS[nextQIdx];
  const nextQuarterKey = `${nextYear}-TW${nextQ.q}`;
  const nextWindowStart = new Date(nextYear, nextQ.monthIdx, 1);
  const nextWindowEnd = new Date(nextYear, nextQ.monthIdx, 15);

  const msPerDay = 24 * 60 * 60 * 1000;
  const daysUntilNextWindow = Math.max(0, Math.round((nextWindowStart - todayMidnight) / msPerDay));

  const isInsideOpenWindow = month % 3 === 0 && day <= 15;
  const daysLeftInWindow = isInsideOpenWindow ? Math.max(0, 15 - day) : 0;

  let phase = 'done';
  let headline = '';
  let detail = '';
  let alertTargetKey = currentQuarterKey;

  if (isInsideOpenWindow && !currentConfirmation) {
    phase = 'open';
    headline = `Masa Pemutakhiran RPD Triwulan ${currentQ.q} (${currentQ.windowText} ${year}) Sedang Dibuka!`;
    detail = `Tersisa ${daysLeftInWindow} hari lagi sebelum batas akhir penyesuaian Halaman III DIPA triwulan ini. Segera periksa jadwal tim kerja & cocokkan dengan SAKTI/BOS.`;
    alertTargetKey = currentQuarterKey;
  } else if (daysUntilNextWindow <= 14) {
    phase = 'upcoming';
    headline = `H-${daysUntilNextWindow} Menjelang Pemutakhiran RPD Triwulan ${nextQ.q} (${nextQ.windowText} ${nextYear})`;
    detail = `Siapkan usulan pergeseran jadwal kegiatan tiap tim kerja sebelum jendela update RPD Halaman III DIPA dibuka pada ${nextQ.windowText} ${nextYear}.`;
    alertTargetKey = nextQuarterKey;
  } else if (!currentConfirmation) {
    phase = 'pending';
    headline = `Update RPD Triwulan ${currentQ.q} (${currentQ.period} ${year}) Belum Dikonfirmasi`;
    detail = `Jadwal pemutakhiran rutin berikutnya: Triwulan ${nextQ.q} (${nextQ.windowText} ${nextYear}, H-${daysUntilNextWindow} hari lagi). Tandai selesai jika RPD triwulan berjalan sudah sesuai.`;
    alertTargetKey = currentQuarterKey;
  } else {
    phase = 'done';
    headline = `RPD Triwulan ${currentQ.q} (${currentQ.period} ${year}) Sudah Terkonfirmasi Aman`;
    detail = `Pemutakhiran rutin berikutnya dijadwalkan untuk Triwulan ${nextQ.q} pada ${nextQ.windowText} ${nextYear} (H-${daysUntilNextWindow} hari lagi).`;
    alertTargetKey = nextQuarterKey;
  }

  return {
    currentQuarterKey,
    currentQ,
    currentYear: year,
    currentConfirmation,
    isCurrentConfirmed: Boolean(currentConfirmation),
    nextQuarterKey,
    nextQ,
    nextYear,
    nextWindowStartText: `${nextQ.windowText} ${nextYear}`,
    nextWindowEndText: `15 ${nextQ.monthName} ${nextYear}`,
    daysUntilNextWindow,
    isInsideOpenWindow,
    daysLeftInWindow,
    phase, // 'open' | 'upcoming' | 'pending' | 'done'
    headline,
    detail,
    alertTargetKey,
    scheduleList: QUARTER_WINDOWS.map((qw) => {
      const targetYear = qw.q <= currentQ.q && month > qw.monthIdx + 2 ? year + 1 : year;
      const key = `${year}-TW${qw.q}`;
      return {
        ...qw,
        key,
        isCurrent: qw.q === currentQ.q,
        confirmedInfo: confirmedMap?.[key] || null,
        targetYear
      };
    })
  };
}

/**
 * Menghasilkan & mengunduh file kalender (.ics) pengingat otomatis setiap 3 bulan
 * (1 Januari, 1 April, 1 Juli, 1 Oktober + alarm H-7) untuk Google Calendar / Outlook.
 */
export function downloadRpdCalendarIcs(baseYear = new Date().getFullYear()) {
  const pad2 = (n) => String(n).padStart(2, '0');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

  const events = QUARTER_WINDOWS.map((qw) => {
    const startMonth = pad2(qw.monthIdx + 1);
    const dtStart = `${baseYear}${startMonth}01T080000`;
    const dtEnd = `${baseYear}${startMonth}01T090000`;
    const uid = `sigap-rpd-tw${qw.q}-${baseYear}@bps-sambas.local`;

    return [
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      'RRULE:FREQ=YEARLY',
      `SUMMARY:[BPS Sambas] Update RPD Hal. III DIPA Triwulan ${qw.q} (${qw.period})`,
      `DESCRIPTION:Pengingat rutin 3 bulanan untuk memeriksa dan memutakhirkan jadwal RPD Halaman III DIPA pada SIGAP BESAPRAH serta menyinkronkannya ke SAKTI/BOS (Batas waktu: ${qw.windowText}).`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:H-7 Persiapan Update RPD Triwulan ${qw.q} (${qw.period}) BPS Kab. Sambas`,
      'TRIGGER:-P7D',
      'END:VALARM',
      'END:VEVENT'
    ].join('\r\n');
  });

  const icsBody = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SIGAP BESAPRAH//BPS Kabupaten Sambas//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...events,
    'END:VCALENDAR'
  ].join('\r\n');

  const blob = new Blob([icsBody], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Pengingat_Update_RPD_3Bulanan_BPS_Sambas_${baseYear}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
