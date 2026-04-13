import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, shareReplay } from 'rxjs';

export interface Surah {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: string;
}

export interface Ayah {
  number: number;
  text: string;
  numberInSurah: number;
  juz: number;
  page: number;
}

export interface SurahDetail {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  revelationType: string;
  numberOfAyahs: number;
  ayahs: Ayah[];
}

// Match any Bismillah variation the API may return at the start of ayah 1.
// The API uses different diacritics (ۡ vs ْ, ی vs ي, etc.) so we match broadly.
const BISMILLAH_PATTERN = /^بِسۡ?مِ ٱللَّهِ ٱلرَّحۡ?مَـٰ?نِ ٱلرَّحِی?ي?مِ\s*/;

@Injectable({ providedIn: 'root' })
export class QuranService {
  private http = inject(HttpClient);
  private baseUrl = 'https://api.alquran.cloud/v1';
  private surahList$: Observable<Surah[]> | null = null;

  getSurahList(): Observable<Surah[]> {
    if (!this.surahList$) {
      this.surahList$ = this.http
        .get<{ data: Surah[] }>(`${this.baseUrl}/surah`)
        .pipe(
          map(res => res.data),
          shareReplay(1)
        );
    }
    return this.surahList$;
  }

  getSurah(number: number): Observable<SurahDetail> {
    return this.http
      .get<{ data: SurahDetail }>(`${this.baseUrl}/surah/${number}`)
      .pipe(
        map(res => {
          const data = res.data;
          // Strip Bismillah from ayah 1 text for surahs other than
          // Al-Fatiha (where it IS ayah 1) and At-Tawbah (no Bismillah).
          // We display Bismillah as a separate decorative element.
          if (data.number !== 1 && data.number !== 9 && data.ayahs.length > 0) {
            const cleaned = data.ayahs[0].text.replace(BISMILLAH_PATTERN, '').trim();
            if (cleaned) {
              data.ayahs[0].text = cleaned;
            }
          }
          return data;
        })
      );
  }
}
