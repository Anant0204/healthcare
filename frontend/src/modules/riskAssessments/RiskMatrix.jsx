import React from 'react';
import { RISK_MATRIX, riskLevelLabel } from '@/utils/riskMatrix';
import { cn } from '@/utils/cn';

const CELL_COLOURS = {
  LOW: 'bg-green-300',
  LOW_MEDIUM: 'bg-yellow-200',
  MEDIUM_HIGH: 'bg-orange-300',
  HIGH: 'bg-red-300',
};

/** 5x5 risk matrix. Pass onSelect to let the user pick a box. */
export function RiskMatrix({ likelihood, effect, onSelect }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[420px] max-w-2xl border-collapse text-center text-xs text-navy-900">
        <caption className="pb-2 text-left text-xs font-medium text-slate-500">Risk Assessment Matrix</caption>
        <tbody>
          {[5, 4, 3, 2, 1].map((l) => (
            <tr key={l}>
              <th scope="row" className="w-24 border border-slate-300 bg-slate-50 px-2 font-semibold">
                Likelihood {l}
              </th>
              {RISK_MATRIX[l].map((level, i) => {
                const e = i + 1;
                const selected = Number(likelihood) === l && Number(effect) === e;
                const label = riskLevelLabel(level);
                return (
                  <td
                    key={e}
                    className={cn(
                      'border border-slate-300 p-0',
                      CELL_COLOURS[level],
                      selected && 'font-bold ring-2 ring-inset ring-navy-900'
                    )}
                  >
                    {onSelect ? (
                      <button
                        type="button"
                        className="min-h-[44px] w-full px-1"
                        aria-pressed={selected}
                        aria-label={`Likelihood ${l}, effect ${e}: ${label}`}
                        onClick={() => onSelect(l, e)}
                      >
                        {label}
                      </button>
                    ) : (
                      <span className="block px-1 py-3">{label}</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
          <tr>
            <td />
            {[1, 2, 3, 4, 5].map((e) => (
              <th key={e} scope="col" className="border border-slate-300 bg-slate-50 px-1 py-2 font-semibold">
                Effect {e}
              </th>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
