"use client";

export default function PrintButton() {
  return (
    <button onClick={() => window.print()} className="text-xs font-semibold text-slate-700 border border-slate-300 rounded-md px-3 py-1.5 hover:bg-slate-100 cursor-pointer">
      Print / Save as PDF
    </button>
  );
}
