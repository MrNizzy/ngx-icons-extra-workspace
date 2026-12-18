import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class ClipboardService {
  async copy(text: string): Promise<boolean> {
    try {
      if (!navigator.clipboard?.writeText) {
        return false;
      }
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }
}
