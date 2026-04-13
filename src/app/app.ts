import { Component, signal, inject, viewChild } from '@angular/core';
import { SurahList } from './components/surah-list/surah-list';
import { SurahViewer } from './components/surah-viewer/surah-viewer';
import { AudioPlayer } from './components/audio-player/audio-player';
import { ThemeService } from './services/theme.service';

@Component({
  selector: 'app-root',
  imports: [SurahList, SurahViewer, AudioPlayer],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  private themeService = inject(ThemeService);

  selectedSurah = signal<number | null>(null);
  sidebarOpen = signal(true); // visible by default on desktop

  viewer = viewChild(SurahViewer);

  onSurahSelected(surahNumber: number) {
    this.selectedSurah.set(surahNumber);
    // On mobile, close sidebar after selection
    if (window.innerWidth <= 768) {
      this.sidebarOpen.set(false);
    }
  }

  toggleSidebar() {
    this.sidebarOpen.update(v => !v);
  }

  closeSidebar() {
    this.sidebarOpen.set(false);
  }

  onPrevPage() {
    this.viewer()?.prevPage();
  }

  onNextPage() {
    this.viewer()?.nextPage();
  }
}
