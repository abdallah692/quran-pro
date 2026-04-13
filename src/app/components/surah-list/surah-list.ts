import { Component, inject, signal, output, input } from '@angular/core';
import { QuranService, Surah } from '../../services/quran.service';
import { BookmarkService } from '../../services/bookmark.service';
import { ThemeService } from '../../services/theme.service';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-surah-list',
  imports: [FormsModule],
  templateUrl: './surah-list.html',
  styleUrl: './surah-list.css',
})
export class SurahList {
  private quranService = inject(QuranService);
  bookmarkService = inject(BookmarkService);
  themeService = inject(ThemeService);

  surahs = signal<Surah[]>([]);
  filteredSurahs = signal<Surah[]>([]);
  searchQuery = signal('');
  selectedNumber = signal<number | null>(null);
  showBookmarks = signal(false);

  // Mobile sidebar open/close controlled by parent
  isOpen = input(false);
  surahSelected = output<number>();
  closeSidebar = output<void>();

  constructor() {
    this.quranService.getSurahList().subscribe(list => {
      this.surahs.set(list);
      this.filteredSurahs.set(list);
    });
  }

  onSearch(query: string) {
    this.searchQuery.set(query);
    this.showBookmarks.set(false);
    const q = query.toLowerCase().trim();
    if (!q) {
      this.filteredSurahs.set(this.surahs());
      return;
    }
    this.filteredSurahs.set(
      this.surahs().filter(s =>
        s.englishName.toLowerCase().includes(q) ||
        s.name.includes(q) ||
        s.number.toString() === q ||
        s.englishNameTranslation.toLowerCase().includes(q)
      )
    );
  }

  selectSurah(surahNumber: number) {
    this.selectedNumber.set(surahNumber);
    this.surahSelected.emit(surahNumber);
    this.closeSidebar.emit();
  }

  toggleBookmarksView() {
    this.showBookmarks.update(v => !v);
  }

  goToBookmark(surah: number) {
    this.selectSurah(surah);
  }

  /** Resume from last read position */
  resumeLastRead() {
    const lr = this.bookmarkService.lastRead();
    if (lr) {
      this.selectSurah(lr.surah);
    }
  }

  toggleTheme() {
    this.themeService.toggle();
  }
}
