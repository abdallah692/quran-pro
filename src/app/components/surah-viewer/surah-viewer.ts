import { Component, inject, input, signal, effect, computed, output, HostListener, ElementRef, viewChild, afterNextRender } from '@angular/core';
import { QuranService, SurahDetail, Ayah } from '../../services/quran.service';
import { AudioService } from '../../services/audio.service';
import { BookmarkService } from '../../services/bookmark.service';

interface Page {
  number: number;
  ayahs: Ayah[];
}

const DUAL_PAGE_MIN_WIDTH = 1024;

@Component({
  selector: 'app-surah-viewer',
  templateUrl: './surah-viewer.html',
  styleUrl: './surah-viewer.css',
})
export class SurahViewer {
  private quranService = inject(QuranService);
  audio = inject(AudioService);
  bookmarks = inject(BookmarkService);

  surahNumber = input<number | null>(null);
  surah = signal<SurahDetail | null>(null);
  loading = signal(false);
  error = signal('');

  currentPageIndex = signal(0);
  pageTransition = signal<'none' | 'flip-next' | 'flip-prev'>('none');
  private isAnimating = false;

  isDualPage = signal(window.innerWidth >= DUAL_PAGE_MIN_WIDTH);

  /** Pages split by actual DOM measurement — not character guessing */
  pages = signal<Page[]>([]);

  totalPages = computed(() => this.pages().length);

  currentPage = computed(() => {
    const p = this.pages();
    const idx = this.currentPageIndex();
    return p[idx] ?? null;
  });

  secondPage = computed(() => {
    if (!this.isDualPage()) return null;
    const p = this.pages();
    const idx = this.currentPageIndex() + 1;
    return p[idx] ?? null;
  });

  pageChanged = output<{ current: number; total: number }>();

  /** Reference to the measuring container */
  measureRef = viewChild<ElementRef>('measureContainer');

  @HostListener('window:resize')
  onResize() {
    const dual = window.innerWidth >= DUAL_PAGE_MIN_WIDTH;
    this.isDualPage.set(dual);
    // Re-measure pages when screen size changes
    const s = this.surah();
    if (s) {
      this.currentPageIndex.set(0);
      // Small delay so the DOM updates with new dimensions first
      requestAnimationFrame(() => this.measureAndSplit(s));
    }
  }

  constructor() {
    effect(() => {
      const num = this.surahNumber();
      if (num !== null && num >= 1 && num <= 114) {
        this.loadSurah(num);
      }
    });

    // Auto-navigate to the page containing the playing ayah
    effect(() => {
      const playingAyah = this.audio.currentAyah();
      const playingSurah = this.audio.currentSurah();
      const currentSurah = this.surahNumber();
      if (playingAyah && playingSurah === currentSurah) {
        const targetPage = this.findPageForAyah(playingAyah);
        if (targetPage >= 0) {
          const spreadStart = this.isDualPage() ? Math.floor(targetPage / 2) * 2 : targetPage;
          if (spreadStart !== this.currentPageIndex()) {
            this.goToPage(spreadStart);
          }
        }
      }
    });
  }

  private loadSurah(num: number) {
    this.loading.set(true);
    this.error.set('');
    this.surah.set(null);
    this.pages.set([]);
    this.currentPageIndex.set(0);
    this.pageTransition.set('none');
    this.isAnimating = false;

    this.quranService.getSurah(num).subscribe({
      next: data => {
        this.surah.set(data);
        this.loading.set(false);
        this.bookmarks.saveLastRead(num, 1);
        // Wait for DOM to render the measure container, then split
        requestAnimationFrame(() => {
          requestAnimationFrame(() => this.measureAndSplit(data));
        });
      },
      error: () => {
        this.error.set('Failed to load surah. Please try again.');
        this.loading.set(false);
      }
    });
  }

  /**
   * Measure actual DOM overflow to split ayahs into pages.
   * Uses a hidden container with the exact same dimensions as the real page card.
   */
  private measureAndSplit(data: SurahDetail) {
    const container = this.measureRef()?.nativeElement as HTMLElement;
    if (!container) {
      // Fallback: put all ayahs on one page
      this.pages.set([{ number: 1, ayahs: data.ayahs }]);
      return;
    }

    // Clear
    container.innerHTML = '';
    const pages: Page[] = [];
    let currentAyahs: Ayah[] = [];
    const maxHeight = container.clientHeight;

    // Create a flow div inside the container matching .ayahs-flow styles
    const flow = document.createElement('div');
    flow.style.cssText = `
      direction: rtl;
      text-align: justify;
      font-family: 'Amiri Quran', 'Noto Naskh Arabic', 'Amiri', serif;
      font-size: 1.375rem;
      line-height: 2.2;
      word-spacing: 0.125rem;
      overflow: hidden;
    `;
    container.appendChild(flow);

    // Account for header + bismillah on first page
    const isFirstPage = pages.length === 0;
    if (isFirstPage && data.number !== 1 && data.number !== 9) {
      // Simulate bismillah + surah header height
      const header = document.createElement('div');
      header.style.cssText = 'height: 8rem; flex-shrink: 0;';
      container.insertBefore(header, flow);
    } else if (isFirstPage) {
      const header = document.createElement('div');
      header.style.cssText = 'height: 5.5rem; flex-shrink: 0;';
      container.insertBefore(header, flow);
    }

    for (let i = 0; i < data.ayahs.length; i++) {
      const ayah = data.ayahs[i];

      // Create ayah span + number badge
      const span = document.createElement('span');
      span.textContent = ayah.text;
      const badge = document.createElement('span');
      badge.style.cssText = 'display:inline-flex;width:1.5rem;height:1.5rem;margin:0 0.0625rem;vertical-align:middle;';
      badge.textContent = String(ayah.numberInSurah);

      flow.appendChild(span);
      flow.appendChild(badge);

      // Check if content overflows
      if (container.scrollHeight > maxHeight && currentAyahs.length > 0) {
        // This ayah caused overflow — remove it and finalize page
        flow.removeChild(span);
        flow.removeChild(badge);

        pages.push({ number: pages.length + 1, ayahs: [...currentAyahs] });
        currentAyahs = [];

        // Reset container for next page (no header)
        container.innerHTML = '';
        const newFlow = flow.cloneNode(false) as HTMLElement;
        newFlow.innerHTML = '';
        container.appendChild(newFlow);

        // Re-add this ayah to the new page
        const span2 = document.createElement('span');
        span2.textContent = ayah.text;
        const badge2 = document.createElement('span');
        badge2.style.cssText = badge.style.cssText;
        badge2.textContent = String(ayah.numberInSurah);
        newFlow.appendChild(span2);
        newFlow.appendChild(badge2);

        // Update flow reference
        Object.assign(flow, {}); // keep variable reference
        container.replaceChild(newFlow, container.querySelector('div')!);
      }

      currentAyahs.push(ayah);
    }

    // Last page with remaining ayahs
    if (currentAyahs.length > 0) {
      pages.push({ number: pages.length + 1, ayahs: currentAyahs });
    }

    // Clean up
    container.innerHTML = '';

    this.pages.set(pages.length > 0 ? pages : [{ number: 1, ayahs: data.ayahs }]);
  }

  goToPage(index: number) {
    const total = this.totalPages();
    if (index < 0 || index >= total || this.isAnimating) return;

    const direction = index > this.currentPageIndex() ? 'flip-next' : 'flip-prev';
    this.isAnimating = true;
    this.pageTransition.set(direction);

    setTimeout(() => {
      this.currentPageIndex.set(index);
      this.pageTransition.set('none');
      this.isAnimating = false;
    }, 300);
  }

  nextPage() {
    const step = this.isDualPage() ? 2 : 1;
    const next = this.currentPageIndex() + step;
    if (next < this.totalPages()) {
      this.goToPage(next);
    }
  }

  prevPage() {
    const step = this.isDualPage() ? 2 : 1;
    const prev = this.currentPageIndex() - step;
    if (prev >= 0) {
      this.goToPage(prev);
    }
  }

  isFirstPage(pageIdx: number): boolean {
    return pageIdx === 0;
  }

  onAyahClick(ayahNumber: number) {
    const s = this.surah();
    if (!s) return;
    this.audio.playAyah(s.number, ayahNumber, s.numberOfAyahs);
    this.bookmarks.saveLastRead(s.number, ayahNumber);
  }

  isPlayingAyah(ayahNumber: number): boolean {
    return (
      this.audio.currentSurah() === this.surahNumber() &&
      this.audio.currentAyah() === ayahNumber
    );
  }

  toggleBookmark(event: Event, ayahNumber: number) {
    event.stopPropagation();
    const s = this.surah();
    if (!s) return;
    this.bookmarks.toggleBookmark(s.number, ayahNumber, s.englishName, s.name);
  }

  isBookmarked(ayahNumber: number): boolean {
    const num = this.surahNumber();
    if (num === null) return false;
    return this.bookmarks.isBookmarked(num, ayahNumber);
  }

  private findPageForAyah(ayahNumber: number): number {
    const p = this.pages();
    for (let i = 0; i < p.length; i++) {
      if (p[i].ayahs.some(a => a.numberInSurah === ayahNumber)) {
        return i;
      }
    }
    return -1;
  }

  showBismillah(): boolean {
    const num = this.surahNumber();
    return num !== null && num !== 1 && num !== 9;
  }
}
