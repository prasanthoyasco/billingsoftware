import React from 'react';
import { Utensils } from 'lucide-react';

const tableColors = {
  Available: 'bg-white hover:bg-emerald-50/30 border-slate-200 hover:border-emerald-300 text-emerald-600 hover:shadow-emerald-100/50',
  Occupied: 'bg-white hover:bg-amber-50/30 border-slate-200 hover:border-amber-300 text-amber-600 hover:shadow-amber-100/50',
  Billing: 'bg-white hover:bg-blue-50/30 border-slate-200 hover:border-blue-300 text-blue-600 hover:shadow-blue-100/50',
  Cleaning: 'bg-white hover:bg-purple-50/30 border-slate-200 hover:border-purple-300 text-purple-600 hover:shadow-purple-100/50',
  Reserved: 'bg-white hover:bg-rose-50/30 border-slate-200 hover:border-rose-300 text-rose-600 hover:shadow-rose-100/50'
};

const badgeColors = {
  Available: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  Occupied: 'bg-amber-50 text-amber-700 border-amber-100',
  Billing: 'bg-blue-50 text-blue-700 border-blue-100',
  Cleaning: 'bg-purple-50 text-purple-700 border-purple-100',
  Reserved: 'bg-rose-50 text-rose-700 border-rose-100'
};

export default function SeatingLayoutMap({ tables, onSelectTable }) {
  return (
    <div className="w-full">
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {tables.map(table => {
          const colorClass = tableColors[table.status] || tableColors.Available;
          const badgeClass = badgeColors[table.status] || badgeColors.Available;

          return (
            <div
              key={table.id}
              onClick={() => onSelectTable(table)}
              className={`border rounded-2xl p-4 flex flex-col items-center justify-between cursor-pointer transition-all duration-300 hover:-translate-y-1 hover:shadow-lg active:scale-95 select-none ${colorClass}`}
            >
              {/* Table Header Info */}
              <div className="w-full flex justify-between items-center mb-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {table.seating_capacity} Pax
                </span>
                <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full border ${badgeClass}`}>
                  {table.status}
                </span>
              </div>

              {/* Table Center Graphic */}
              <div className="my-3 flex flex-col items-center gap-1.5">
                <div className="w-12 h-12 rounded-full border border-slate-100 flex items-center justify-center relative bg-slate-50 shadow-inner group-hover:scale-105 transition-transform">
                  <Utensils size={18} className="text-slate-500" />
                </div>
                <h3 className="font-extrabold text-sm tracking-tight text-slate-800">{table.table_number}</h3>
              </div>

              {/* Action Prompt */}
              <span className="text-[9px] font-black uppercase tracking-widest text-indigo-600 mt-1 opacity-90 hover:opacity-100">
                {table.status === 'Available' ? 'Tap to Seat' : 'View Order'}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
