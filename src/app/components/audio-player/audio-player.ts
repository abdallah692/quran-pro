import { Component, inject, output } from '@angular/core';
import { AudioService, RECITERS, Reciter } from '../../services/audio.service';

@Component({
  selector: 'app-audio-player',
  templateUrl: './audio-player.html',
  styleUrl: './audio-player.css',
})
export class AudioPlayer {
  audio = inject(AudioService);
  reciters = RECITERS;
  showReciterDropdown = false;

  // Page navigation events emitted to parent
  prevPage = output<void>();
  nextPage = output<void>();

  togglePlay() {
    this.audio.togglePlayPause();
  }

  next() {
    this.audio.playNext();
  }

  previous() {
    this.audio.playPrevious();
  }

  onSeek(event: MouseEvent, bar: HTMLElement) {
    const rect = bar.getBoundingClientRect();
    const percent = ((event.clientX - rect.left) / rect.width) * 100;
    this.audio.seek(Math.max(0, Math.min(100, percent)));
  }

  selectReciter(reciter: Reciter) {
    this.audio.setReciter(reciter);
    this.showReciterDropdown = false;
  }

  toggleReciterDropdown() {
    this.showReciterDropdown = !this.showReciterDropdown;
  }
}
