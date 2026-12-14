import { inject, Pipe, PipeTransform } from '@angular/core';
import { SignalFieldOption } from '../../core/model/signal-field.model';
import { SystemTimeZoneService } from '../../core/services/system-time-zone.service';
import { DEFAULT_DATE_TIME_FORMAT, formatDateTime } from './date-time';

@Pipe({
  name: 'fileSize',
})
export class FileSizePipe implements PipeTransform {
  transform(value: number): string {
    if (value === 0 || value === undefined || value === null) return '0 KB';

    const sizes = ['KB', 'MB', 'GB', 'TB'];
    let i = Math.floor(Math.log(value) / Math.log(1024));

    const fileSize = (value / Math.pow(1024, i)).toFixed(3);

    return `${fileSize} ${sizes[i - 1]}`;
  }
}

@Pipe({
  name: 'replaceValue',
})
export class ReplaceValuePipe implements PipeTransform {
  transform(value: string, obj: any): string {
    if (!value || !obj) {
      return value;
    }

    // 使用正則表達式來替換 ${key} 的字串
    return value.replace(/\$\{(.*?)\}/g, (match, key) => {
      return obj[key.trim()] || match;
    });
  }
}

@Pipe({
  name: 'enumKeys',
})
export class EnumKeysPipe implements PipeTransform {
  transform(value: object): string[] {
    return Object.keys(value);
  }
}

@Pipe({
  name: 'enumOptions',
})
export class EnumOptionsPipe implements PipeTransform {
  transform(
    values: Record<string, string>,
    prefix = '',
    uppercase = false
  ): SignalFieldOption[] {
    return Object.values(values).map(value => ({
      value,
      label: prefix
        ? `${prefix}.${value}`
        : uppercase
          ? value.toUpperCase()
          : value,
    }));
  }
}

/**
 * 以系統時區顯示後端時間點（帶 Z 或 ±hh:mm 的字串）；不帶 offset 的值照原樣依格式輸出。
 * 系統時區修改後需重新顯示，因此設為 impure，並快取上次結果避免重複格式化。
 */
@Pipe({
  name: 'dateTime',
  pure: false,
})
export class DateTimePipe implements PipeTransform {
  private readonly systemTimeZone = inject(SystemTimeZoneService);
  private lastArgs: unknown[] = [];
  private lastResult: string | null = null;

  transform(
    value: string | number | Date | null | undefined,
    pattern = DEFAULT_DATE_TIME_FORMAT
  ): string | null {
    const timeZone = this.systemTimeZone.intlTimeZone();
    const args = [value, pattern, timeZone];
    if (args.some((arg, i) => arg !== this.lastArgs[i])) {
      this.lastArgs = args;
      this.lastResult = formatDateTime(value, timeZone, pattern);
    }
    return this.lastResult;
  }
}
