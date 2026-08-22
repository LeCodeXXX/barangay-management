import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

interface FieldFrameProps {
  label: string;
  name: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}

export function FieldFrame({ label, name, required, hint, error, children }: FieldFrameProps) {
  const messageId = `${name}-${error ? "error" : "hint"}`;
  return (
    <div className="grid gap-1.5">
      <label htmlFor={name} className="text-sm font-medium text-slate-800">
        {label}{required ? <span className="text-red-700"> *</span> : null}
      </label>
      {children}
      {error ? <p id={messageId} role="alert" className="text-sm text-red-700">{error}</p> : null}
      {!error && hint ? <p id={messageId} className="text-xs text-slate-600">{hint}</p> : null}
    </div>
  );
}

export function Input({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 placeholder:text-slate-500 disabled:bg-slate-100 ${className}`} {...props} />;
}

export function Select({ className = "", ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={`min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 disabled:bg-slate-100 ${className}`} {...props} />;
}

export function Textarea({ className = "", ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`min-h-24 w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 placeholder:text-slate-500 disabled:bg-slate-100 ${className}`} {...props} />;
}
