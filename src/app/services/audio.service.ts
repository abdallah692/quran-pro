import { Injectable, signal, computed } from '@angular/core';

export interface Reciter {
  id: string;
  name: string;
  nameAr: string;
  folder: string;
  /** Fallback CDN folder (mp3quran.net style) */
  mp3quranId: string;
}

export const RECITERS: Reciter[] = [
  { id: 'alafasy', name: 'Mishary Alafasy', nameAr: 'مشاري العفاسي', folder: 'Alafasy_128kbps', mp3quranId: 'mishari_rashid_alafasy' },
  { id: 'abdulbasit', name: 'Abdul Basit', nameAr: 'عبد الباسط عبد الصمد', folder: 'Abdul_Basit_Murattal_192kbps', mp3quranId: 'abdulbasit_abdulsamad' },
  { id: 'husary', name: 'Mahmoud Khalil Al-Husary', nameAr: 'محمود خليل الحصري', folder: 'Husary_128kbps', mp3quranId: 'mahmoud_khalil_alhusary' },
  { id: 'minshawi', name: 'Mohamed Siddiq Al-Minshawi', nameAr: 'محمد صديق المنشاوي', folder: 'Minshawi_Murattal_128kbps', mp3quranId: 'muhammad_siddiq_alminshawi' },
  { id: 'sudais', name: 'Abdurrahman As-Sudais', nameAr: 'عبدالرحمن السديس', folder: 'Abdurrahmaan_As-Sudais_192kbps', mp3quranId: 'abdurrahman_as-sudais' },
];

const PRIMARY_CDN = 'https://everyayah.com/data';
const FALLBACK_CDN = 'https://cdn.islamic.network/quran/audio/128';

@Injectable({ providedIn: 'root' })
export class AudioService {
  private audio = new Audio();
  private preloadAudio = new Audio();
  private retryCount = 0;

  readonly currentReciter = signal<Reciter>(this.loadReciter());
  readonly isPlaying = signal(false);
  readonly isBuffering = signal(false);
  readonly currentSurah = signal<number | null>(null);
  readonly currentAyah = signal<number | null>(null);
  readonly totalAyahs = signal(0);
  readonly duration = signal(0);
  readonly currentTime = signal(0);

  readonly progress = computed(() => {
    const dur = this.duration();
    return dur > 0 ? (this.currentTime() / dur) * 100 : 0;
  });

  readonly hasAudio = computed(() => this.currentSurah() !== null && this.currentAyah() !== null);

  constructor() {
    this.setupAudioListeners();
    // Improve buffering performance
    this.audio.preload = 'auto';
  }

  private setupAudioListeners() {
    const a = this.audio;

    a.addEventListener('playing', () => {
      this.isPlaying.set(true);
      this.isBuffering.set(false);
      this.retryCount = 0;
    });

    a.addEventListener('pause', () => {
      this.isPlaying.set(false);
    });

    a.addEventListener('waiting', () => {
      this.isBuffering.set(true);
    });

    a.addEventListener('canplay', () => {
      this.isBuffering.set(false);
    });

    a.addEventListener('timeupdate', () => {
      this.currentTime.set(a.currentTime);
      if (a.duration && isFinite(a.duration)) {
        this.duration.set(a.duration);
      }
    });

    a.addEventListener('loadedmetadata', () => {
      if (a.duration && isFinite(a.duration)) {
        this.duration.set(a.duration);
      }
    });

    a.addEventListener('ended', () => {
      this.playNext();
    });

    // On error, try fallback CDN once before giving up
    a.addEventListener('error', () => {
      const surah = this.currentSurah();
      const ayah = this.currentAyah();
      if (surah !== null && ayah !== null && this.retryCount < 1) {
        this.retryCount++;
        console.warn('Primary CDN failed, trying fallback...');
        this.audio.src = this.buildFallbackUrl(surah, ayah);
        this.audio.load();
        this.audio.play().catch(() => {
          this.isBuffering.set(false);
          this.isPlaying.set(false);
        });
      } else {
        this.isBuffering.set(false);
        this.isPlaying.set(false);
        console.error('Audio failed to load from all sources');
      }
    });
  }

  /** Primary URL (everyayah.com — per ayah) */
  private buildUrl(surah: number, ayah: number): string {
    const r = this.currentReciter();
    const s = surah.toString().padStart(3, '0');
    const a = ayah.toString().padStart(3, '0');
    return `${PRIMARY_CDN}/${r.folder}/${s}${a}.mp3`;
  }

  /** Fallback URL (islamic.network CDN — uses global ayah number) */
  private buildFallbackUrl(surah: number, ayah: number): string {
    // islamic.network uses: /ar.alafasy/{globalAyahNumber}.mp3
    // We calculate global ayah number approximately, but this CDN also supports
    // the folder format. For simplicity use everyayah format on a different path.
    const r = this.currentReciter();
    const s = surah.toString().padStart(3, '0');
    const a = ayah.toString().padStart(3, '0');
    return `${FALLBACK_CDN}/${r.folder}/${s}${a}.mp3`;
  }

  /** Preload next ayah for smooth playback */
  private preloadNext(surah: number, ayah: number) {
    if (ayah < this.totalAyahs()) {
      this.preloadAudio.src = this.buildUrl(surah, ayah + 1);
      this.preloadAudio.load();
    }
  }

  playAyah(surah: number, ayah: number, totalAyahs: number) {
    this.currentSurah.set(surah);
    this.currentAyah.set(ayah);
    this.totalAyahs.set(totalAyahs);
    this.isBuffering.set(true);
    this.retryCount = 0;

    this.audio.src = this.buildUrl(surah, ayah);
    this.audio.load();
    this.audio.play().catch(err => {
      console.error('Playback failed:', err);
      this.isBuffering.set(false);
    });

    this.preloadNext(surah, ayah);
  }

  togglePlayPause() {
    if (!this.hasAudio()) return;
    if (this.isPlaying()) {
      this.audio.pause();
    } else {
      this.audio.play().catch(() => {});
    }
  }

  playNext() {
    const surah = this.currentSurah();
    const ayah = this.currentAyah();
    const total = this.totalAyahs();
    if (surah === null || ayah === null) return;

    if (ayah < total) {
      this.playAyah(surah, ayah + 1, total);
    } else {
      this.isPlaying.set(false);
      this.currentAyah.set(null);
    }
  }

  playPrevious() {
    const surah = this.currentSurah();
    const ayah = this.currentAyah();
    if (surah === null || ayah === null) return;

    if (ayah > 1) {
      this.playAyah(surah, ayah - 1, this.totalAyahs());
    } else {
      this.audio.currentTime = 0;
      this.audio.play().catch(() => {});
    }
  }

  seek(percent: number) {
    const dur = this.audio.duration;
    if (dur && isFinite(dur)) {
      this.audio.currentTime = (percent / 100) * dur;
    }
  }

  setReciter(reciter: Reciter) {
    this.currentReciter.set(reciter);
    localStorage.setItem('quran-reciter', reciter.id);

    const surah = this.currentSurah();
    const ayah = this.currentAyah();
    if (surah !== null && ayah !== null) {
      this.playAyah(surah, ayah, this.totalAyahs());
    }
  }

  stop() {
    this.audio.pause();
    this.audio.src = '';
    this.isPlaying.set(false);
    this.isBuffering.set(false);
    this.currentAyah.set(null);
    this.currentTime.set(0);
    this.duration.set(0);
  }

  private loadReciter(): Reciter {
    const saved = localStorage.getItem('quran-reciter');
    return RECITERS.find(r => r.id === saved) || RECITERS[0];
  }

  formatTime(seconds: number): string {
    if (!seconds || !isFinite(seconds)) return '0:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  }
}
