import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ThemeService } from '../services/theme.service';
import { NgxIcon } from 'ngx-icons-extra';

@Component({
  selector: 'app-theme-toggle',
  imports: [MatButtonModule, MatIconModule, MatTooltipModule, NgxIcon],
  template: `
    <button
      mat-icon-button
      type="button"
      class="theme-toggle-btn"
      (click)="themeService.toggleTheme()"
      [attr.aria-label]="themeService.isDarkMode() ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'"
      matTooltip="Cambiar tema"
      matTooltipPosition="below"
    >
      <mat-icon>
        @if (themeService.isDarkMode()) {
        <ngx-icon collection="line-md" icon="moon-alt-to-sunny-outline-loop-transition" />
        } @else {
        <ngx-icon collection="line-md" icon="sunny-outline-to-moon-loop-transition"></ngx-icon>
        }
      </mat-icon>
    </button>
  `,
  styles: [
    `
      .theme-toggle-btn {
        transition: transform 0.2s ease;
      }

      .theme-toggle-btn:hover {
        transform: scale(1.06);
      }

      .theme-toggle-btn:active {
        transform: scale(0.95);
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThemeToggle {
  readonly themeService = inject(ThemeService);
}
