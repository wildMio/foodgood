import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DisplaySettingsService } from '../../service/display-settings.service';

/** 外觀與字級設定面板（原生 popover，由 popovertarget="display-settings" 的按鈕開關） */
@Component({
  selector: 'app-display-settings',
  templateUrl: './display-settings.component.html',
  styleUrl: './display-settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { id: 'display-settings', popover: '' },
})
export class DisplaySettingsComponent {
  protected readonly settings = inject(DisplaySettingsService);
}
