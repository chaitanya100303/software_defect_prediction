import { ShieldCheck } from 'lucide-react';

export default function BrandMark() {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="h-8 w-8 rounded-lg flex items-center justify-center bg-blue-600 text-white shadow-sm">
        <ShieldCheck className="h-4.5 w-4.5" />
      </div>
      <div className="leading-tight">
        <span className="font-semibold tracking-tight text-base text-slate-900">
          DefectLens
        </span>
      </div>
    </div>
  );
}
