const fs = require('fs');
let code = fs.readFileSync('src/billing/pages/POSPage.jsx', 'utf8');

// 1. Header: 72px -> 52px
code = code.replace(
  'h-[72px] bg-white border-b border-[#E8EAF0] px-6 flex items-center justify-between shrink-0 sticky top-0 z-[40]',
  'h-[52px] bg-white border-b border-[#E8EAF0] px-4 flex items-center justify-between shrink-0 sticky top-0 z-[40]'
);

// 2. Title: text-xl -> text-sm
code = code.replace(
  'text-xl font-bold text-slate-900 tracking-tight',
  'text-sm font-bold text-slate-900 tracking-tight'
);

// 3. Online badge: shrink
code = code.replace(
  'gap-1.5 bg-[#E6F4EA] text-[#137333] text-xs font-bold px-2.5 py-1 rounded-full',
  'gap-1 bg-[#E6F4EA] text-[#137333] text-[10px] font-bold px-2 py-0.5 rounded-full'
);

// 4. Shortcut bar gap
code = code.replace('hidden md:flex items-center gap-3">', 'hidden md:flex items-center gap-1.5">');

// 5. F-key buttons
code = code.replace(
  /gap-1\.5 px-3 py-1\.5 border border-\[#E8EAF0\] rounded-xl text-xs font-semibold/g,
  'gap-1 px-2.5 py-1 border border-[#E8EAF0] rounded-lg text-[11px] font-semibold'
);

// 6. Avatar panel
code = code.replace('gap-3 border-l border-[#E8EAF0] pl-6">', 'gap-2 border-l border-[#E8EAF0] pl-4">');
code = code.replace('w-10 h-10 rounded-full object-cover border border-slate-100"', 'w-7 h-7 rounded-full object-cover border border-slate-100"');
code = code.replace('text-sm font-bold text-slate-800">Admin', 'text-xs font-bold text-slate-800">Admin');
code = code.replace('text-[11px] text-slate-400 font-medium">Cashier', 'text-[10px] text-slate-400 font-medium">Cashier');

// 7. Left sidebar width
code = code.replace('w-[320px] bg-white border-r', 'w-[260px] bg-white border-r');

// 8. Sidebar inner scroll container
code = code.replace(
  'flex-1 overflow-y-auto p-4 space-y-4 min-h-0 select-none pb-12">',
  'flex-1 overflow-y-auto p-3 space-y-2.5 min-h-0 select-none pb-8">'
);

// 9. Order type buttons: py-3 -> py-1.5, gap-1.5 -> gap-1
code = code.replace(
  /py-3 rounded-xl flex flex-col items-center justify-center gap-1\.5/g,
  'py-1.5 rounded-lg flex flex-col items-center justify-center gap-1'
);

// 10. Table card compact
code = code.replace(
  'rounded-xl p-3 flex items-center justify-between cursor-pointer hover:bg-slate-50 transition">',
  'rounded-lg p-2 flex items-center justify-between cursor-pointer hover:bg-slate-50 transition">'
);

// 11. Quick cash buttons
code = code.replace(
  /py-2\.5 border border-\[#E8EAF0\] bg-white text-slate-700 font-bold text-xs rounded-xl/g,
  'py-1.5 border border-[#E8EAF0] bg-white text-slate-700 font-bold text-[10px] rounded-lg'
);
code = code.replace(
  /py-2\.5 border border-\[#E8EAF0\] bg-white text-slate-500 font-bold text-xs rounded-xl/g,
  'py-1.5 border border-[#E8EAF0] bg-white text-slate-500 font-bold text-[10px] rounded-lg'
);

// 12. Keypad display
code = code.replace(
  'rounded-xl p-3 bg-slate-50 text-right font-mono text-base font-black',
  'rounded-lg px-2 py-1.5 bg-slate-50 text-right font-mono text-sm font-black'
);

// 13. Keypad button grid + height
code = code.replace('grid grid-cols-4 gap-1.5">', 'grid grid-cols-4 gap-1">');
code = code.replace(/h-11 rounded-xl text-xs font-bold transition flex items-center justify-center/g,
  'h-8 rounded-lg text-[11px] font-bold transition flex items-center justify-center');

// 14. Action shortcut buttons
code = code.replace(
  /py-2\.5 border border-\[#E8EAF0\] bg-white rounded-xl flex flex-col items-center justify-center hover:bg-slate-50 transition active:scale-95 group/g,
  'py-1.5 border border-[#E8EAF0] bg-white rounded-lg flex flex-col items-center justify-center hover:bg-slate-50 transition active:scale-95 group'
);

// 15. Low stock alert
code = code.replace(
  'bg-[#FEF2F2] border border-[#FEE2E2] rounded-xl p-3 flex items-center justify-between">',
  'bg-[#FEF2F2] border border-[#FEE2E2] rounded-lg p-2 flex items-center justify-between">'
);

// 16. Orange footer height
code = code.replace(
  'h-10 bg-[#F97316] px-4 flex items-center justify-between text-white text-[10px] font-bold shrink-0 absolute bottom-0 left-0 right-0 z-10',
  'h-7 bg-[#F97316] px-3 flex items-center justify-between text-white text-[9px] font-bold shrink-0 absolute bottom-0 left-0 right-0 z-10'
);

// 17. Center main padding
code = code.replace(
  'flex-1 flex flex-col overflow-hidden p-6 gap-4">',
  'flex-1 flex flex-col overflow-hidden p-3 gap-2">'
);

// 18. Search bar
code = code.replace(
  'w-full pl-11 pr-12 border border-[#E8EAF0] rounded-xl py-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-orange-500/20 bg-white',
  'w-full pl-9 pr-4 border border-[#E8EAF0] rounded-xl py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-orange-500/20 bg-white'
);

// 19. Category pills
code = code.replace(
  /px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap/g,
  'px-2.5 py-1 rounded-lg text-[10px] font-bold transition whitespace-nowrap'
);
code = code.replace(
  /\bpx-4 py-2 rounded-xl text-xs font-bold transition\b/g,
  'px-2.5 py-1 rounded-lg text-[10px] font-bold transition'
);

// 20. Product grid columns
code = code.replace(
  'grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">',
  'grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5">'
);

// 21. Product card compact
code = code.replace(
  'bg-white border rounded-2xl p-4 flex flex-col items-center cursor-pointer transition-all duration-300 relative select-none hover:-translate-y-1',
  'bg-white border rounded-xl p-2.5 flex flex-col items-center cursor-pointer transition-all duration-200 relative select-none'
);

// 22. Product image
code = code.replace(
  'w-20 h-20 rounded-full shadow-inner overflow-hidden border border-slate-100 flex items-center justify-center mb-4 bg-slate-50 shrink-0">',
  'w-14 h-14 rounded-full shadow-inner overflow-hidden border border-slate-100 flex items-center justify-center mb-2 bg-slate-50 shrink-0">'
);

// 23. Product name
code = code.replace(
  'font-bold text-slate-800 text-xs leading-tight line-clamp-2 h-7 mb-1.5 flex items-center justify-center">',
  'font-bold text-slate-800 text-[10px] leading-tight line-clamp-2 mb-1 text-center">'
);

// 24. Right panel: 420px -> 340px
code = code.replace(
  'w-[420px] bg-white border-l border-[#E8EAF0] flex flex-col shrink-0 overflow-hidden relative shadow-2xl',
  'w-[340px] bg-white border-l border-[#E8EAF0] flex flex-col shrink-0 overflow-hidden relative shadow-xl'
);

// 25. Right panel customer section padding
code = code.replace('px-5 pt-5 pb-3 border-b border-[#E8EAF0] space-y-3 shrink-0">', 'px-3 pt-3 pb-2 border-b border-[#E8EAF0] space-y-2 shrink-0">');

// 26. Cart header row
code = code.replace('px-5 py-3 border-b border-[#E8EAF0] flex justify-between items-center shrink-0">', 'px-3 py-2 border-b border-[#E8EAF0] flex justify-between items-center shrink-0">');

// 27. Checkout panel padding
code = code.replace('px-5 py-4 border-t border-[#E8EAF0] bg-slate-50 space-y-2.5 shrink-0">', 'px-3 py-3 border-t border-[#E8EAF0] bg-slate-50 space-y-2 shrink-0">');

fs.writeFileSync('src/billing/pages/POSPage.jsx', code);
console.log('Done! Lines:', code.split('\n').length);
