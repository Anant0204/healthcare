import React from 'react';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

function split(value) {
  const [date = '', time = ''] = (value || '').split('T');
  const [h = '0', m = '00'] = time.split(':');
  const hour24 = Number(h) || 0;
  return {
    date,
    hour: String(hour24 % 12 || 12),
    minute: m.slice(0, 2).padStart(2, '0'),
    period: hour24 >= 12 ? 'PM' : 'AM',
  };
}

function join({ date, hour, minute, period }) {
  let h = Number(hour) % 12;
  if (period === 'PM') h += 12;
  return `${date}T${String(h).padStart(2, '0')}:${minute}`;
}

/**
 * Date picker plus Hour / Minute / AM-PM dropdowns.
 * Value is the same "YYYY-MM-DDTHH:mm" string a datetime-local input uses.
 */
export function DateTimeField({ id, value, onChange, required = false, disabled = false }) {
  const parts = split(value);
  const update = (patch) => onChange(join({ ...parts, ...patch }));

  return (
    <div className="flex flex-wrap gap-2">
      <Input
        id={id}
        type="date"
        className="min-w-[150px] flex-1"
        value={parts.date}
        onChange={(e) => update({ date: e.target.value })}
        required={required}
        disabled={disabled}
      />
      <div className="flex gap-2">
        <Select
          aria-label="Hour"
          className="w-[72px]"
          value={parts.hour}
          onChange={(e) => update({ hour: e.target.value })}
          disabled={disabled}
        >
          {HOURS.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Minute"
          className="w-[76px]"
          value={parts.minute}
          onChange={(e) => update({ minute: e.target.value })}
          disabled={disabled}
        >
          {MINUTES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </Select>
        <Select
          aria-label="AM or PM"
          className="w-[80px]"
          value={parts.period}
          onChange={(e) => update({ period: e.target.value })}
          disabled={disabled}
        >
          <option value="AM">AM</option>
          <option value="PM">PM</option>
        </Select>
      </div>
    </div>
  );
}
