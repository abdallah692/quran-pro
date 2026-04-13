import { Injectable, signal } from '@angular/core';

export interface Bookmark {
  surah: number;
  ayah: number;
  surahName: string;
  surahNameAr: string;
  timestamp: number;
}

export interface LastRead {
  surah: number;
  ayah: number;
}

const BOOKMARKS_KEY = 'quran-bookmarks';
const LAST_READ_KEY = 'quran-last-read';

@Injectable({ providedIn: 'root' })
export class BookmarkService {
  readonly bookmarks = signal<Bookmark[]>(this.loadBookmarks());
  readonly lastRead = signal<LastRead | null>(this.loadLastRead());

  /** Toggle bookmark for a specific ayah */
  toggleBookmark(surah: number, ayah: number, surahName: string, surahNameAr: string) {
    const current = this.bookmarks();
    const exists = current.findIndex(b => b.surah === surah && b.ayah === ayah);

    let updated: Bookmark[];
    if (exists >= 0) {
      updated = current.filter((_, i) => i !== exists);
    } else {
      updated = [...current, { surah, ayah, surahName, surahNameAr, timestamp: Date.now() }];
    }

    this.bookmarks.set(updated);
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(updated));
  }

  /** Check if an ayah is bookmarked */
  isBookmarked(surah: number, ayah: number): boolean {
    return this.bookmarks().some(b => b.surah === surah && b.ayah === ayah);
  }

  /** Save last read position */
  saveLastRead(surah: number, ayah: number) {
    const lr: LastRead = { surah, ayah };
    this.lastRead.set(lr);
    localStorage.setItem(LAST_READ_KEY, JSON.stringify(lr));
  }

  private loadBookmarks(): Bookmark[] {
    try {
      return JSON.parse(localStorage.getItem(BOOKMARKS_KEY) || '[]');
    } catch {
      return [];
    }
  }

  private loadLastRead(): LastRead | null {
    try {
      return JSON.parse(localStorage.getItem(LAST_READ_KEY) || 'null');
    } catch {
      return null;
    }
  }
}
