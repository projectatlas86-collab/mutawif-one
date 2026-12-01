// Bahasa Melayu (default language)
export const ms = {
  appName: 'Mutawif One',
  tagline: 'Peneman Umrah Anda',
  nav: {
    label: 'Navigasi utama',
    home: 'Utama',
    journey: 'Perjalanan',
    guide: 'Panduan',
    explore: 'Teroka',
    profile: 'Profil',
  },
  emergency: 'Kecemasan',
  language: { switchTo: 'English', label: 'Tukar bahasa ke English' },
  offline: 'Anda di luar talian. Kandungan yang disimpan masih boleh dibuka.',
  update: {
    ready: 'Versi baharu tersedia.',
    reload: 'Kemas kini sekarang',
    later: 'Nanti',
    offlineReady: 'Aplikasi sedia digunakan tanpa internet.',
    close: 'Tutup',
  },
  placeholder: {
    comingSoon: 'Skrin ini akan dibina dalam {{sprint}}.',
  },
  screens: {
    home: 'Utama',
    journey: 'Perjalanan Saya',
    guide: 'Panduan Umrah',
    explore: 'Teroka Makkah & Madinah',
    profile: 'Profil',
    emergency: 'Kecemasan',
    notFound: 'Halaman tidak dijumpai',
  },
  emergencyNotice:
    'Dalam kecemasan sebenar, hubungi perkhidmatan kecemasan tempatan. Aplikasi ini tidak menggantikan perkhidmatan kecemasan.',
  backHome: 'Kembali ke Utama',
  welcome: {
    title: 'Assalamualaikum',
    intro: 'Panduan, persediaan dan bantuan kecemasan untuk perjalanan Umrah anda, juga tanpa internet.',
    setup: 'Sediakan Perjalanan Umrah Saya',
    skip: 'Terus ke Utama',
    guestNote: 'Tiada pendaftaran diperlukan. Maklumat anda disimpan pada telefon ini sahaja.',
  },
  onboarding: {
    back: 'Kembali',
    stepOf: 'Langkah {{step}} daripada {{total}}',
    optional: 'Pilihan. Anda boleh langkau dan ubah kemudian.',
    next: 'Seterusnya',
    finish: 'Selesai',
    skipAll: 'Langkau dan terus ke Utama',
    travelType: {
      title: 'Bagaimana anda menunaikan Umrah?',
      agency: 'Bersama agensi / pakej',
      diy: 'Sendiri (DIY)',
      unsure: 'Belum pasti',
    },
    date: {
      title: 'Bila tarikh berlepas?',
      hint: 'Pilihan. Biarkan kosong jika belum ada tiket.',
      label: 'Tarikh berlepas',
      clear: 'Padam tarikh',
    },
    party: {
      title: 'Siapa yang pergi bersama anda?',
      alone: 'Sendirian',
      couple: 'Bersama pasangan',
      family: 'Bersama keluarga',
      group: 'Bersama rombongan',
    },
  },
  home: {
    greeting: 'Assalamualaikum',
    journey: {
      title: 'Perjalanan Umrah Saya',
      empty: 'Belum ada butiran perjalanan. Anda masih boleh guna semua panduan.',
      setup: 'Sediakan perjalanan',
      edit: 'Ubah butiran',
      daysLeft_one: '{{count}} hari lagi',
      daysLeft_other: '{{count}} hari lagi',
      today: 'Berlepas hari ini',
      past: 'Tarikh berlepas telah berlalu',
      departure: 'Berlepas',
    },
    quick: {
      title: 'Akses pantas',
      guide: 'Panduan Umrah',
      prepare: 'Persediaan',
      doa: 'Doa & Zikir',
      emergency: 'Kecemasan',
    },
    install: {
      title: 'Pasang aplikasi pada telefon',
      ios: 'Di Safari, tekan butang Kongsi (petak dengan anak panah), kemudian "Tambah ke Skrin Utama".',
      android: 'Di Chrome, tekan ⋮ kemudian "Pasang aplikasi" atau "Tambah ke skrin utama".',
      why: 'Aplikasi yang dipasang lebih mudah dibuka dan menyimpan data dengan lebih baik.',
    },
  },
  profile: {
    account: {
      title: 'Akaun',
      guest: 'Anda menggunakan Mod Tetamu.',
      later: 'Akaun pilihan untuk sandaran dan perjalanan keluarga akan datang kemudian.',
    },
    language: 'Bahasa',
    fontSize: {
      title: 'Saiz tulisan',
      normal: 'Biasa',
      large: 'Besar',
      xlarge: 'Lebih besar',
      hint: 'Tulisan seluruh aplikasi akan berubah.',
    },
    journey: { title: 'Perjalanan saya', edit: 'Ubah butiran perjalanan' },
    storageNote:
      'Data anda disimpan pada telefon ini. Simpanan pelayar bukan sandaran kekal; ciri sandaran akan ditambah kemudian.',
  },
}

export type Translation = typeof ms
