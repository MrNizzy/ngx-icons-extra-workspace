import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ThemeToggle } from './components/theme-toggle';
import { NgxIcon } from 'ngx-icons-extra';

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    RouterLink,
    ThemeToggle,
    MatToolbarModule,
    MatIconModule,
    MatButtonModule,
    MatTooltipModule,
    NgxIcon,
  ],
  template: `
    <header class="app-toolbar">
      <mat-toolbar>
        <a routerLink="/" class="brand" aria-label="NGX-ICON, ir al inicio">
          <mat-icon><ngx-icon collection="material-symbols" icon="apps" /></mat-icon>
          <span>NGX-ICON</span>
        </a>
        <span class="flex-1"></span>
        <a
          mat-icon-button
          href="https://github.com/MrNizzy/ngx-icons-extra-workspace"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Ver el código en GitHub (abre en una pestaña nueva)"
          matTooltip="Ver en GitHub"
          matTooltipPosition="below"
        >
          <mat-icon><ngx-icon collection="mdi" icon="github" /></mat-icon>
        </a>
        <app-theme-toggle />
      </mat-toolbar>
    </header>
    <router-outlet />
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .app-toolbar {
        position: sticky;
        top: 0;
        z-index: 1000;
      }

      .app-toolbar mat-toolbar {
        background: var(--mat-sys-surface-container);
        color: var(--mat-sys-on-surface);
        border-bottom: 1px solid var(--mat-sys-outline-variant);
      }

      .brand {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        color: inherit;
        text-decoration: none;
        font-weight: 600;
        letter-spacing: 0.02em;
        border-radius: 0.5rem;
        padding: 0.25rem 0.5rem;
      }

      .brand:focus-visible {
        outline: 2px solid var(--mat-sys-primary);
        outline-offset: 2px;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppRoot {}
