import { createContext, useContext, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { tr, type Lang } from "@/lib/hcai";
export const LangCtx = createContext<Lang>("en");
export const useT = () => tr(useContext(LangCtx));
export const useLang = () => useContext(LangCtx);

/** Hash-based pseudo QR so every dossier gets a stable verification code. */
export function QR({ seed, size = 40 }: { seed: string; size?: number }) {
  let h = 2166136261; const cells: boolean[] = [];
  for (let i = 0; i < 121; i++) { h = Math.imul(h ^ seed.charCodeAt(i % seed.length) ^ i, 16777619) >>> 0; cells.push((h & 7) < 3); }
  const finder = (x: number, y: number) => <g key={`${x}${y}`}><rect x={x} y={y} width="3" height="3" className="fill-foreground" /><rect x={x + 0.6} y={y + 0.6} width="1.8" height="1.8" className="fill-card" /><rect x={x + 1.1} y={y + 1.1} width="0.8" height="0.8" className="fill-foreground" /></g>;
  return (
    <svg width={size} height={size} viewBox="-0.5 -0.5 12 12" aria-label="QR verification" className="rounded-sm bg-card">
      {cells.map((on, i) => { const x = i % 11, y = Math.floor(i / 11); if (!on || (x < 4 && y < 4) || (x > 6 && y < 4) || (x < 4 && y > 6)) return null; return <rect key={i} x={x} y={y} width="1" height="1" className="fill-foreground" />; })}
      {finder(0, 0)}{finder(8, 0)}{finder(0, 8)}
    </svg>
  );
}

export function Crest({ className, size = 44 }: { className?: string; size?: number }) {
  return (
    <svg width={size} height={size * 1.1} viewBox="0 0 100 110" role="img" aria-label="Rijksoverheid crest" className={className}>
      <path d="M30 22 L36 10 L43 20 L50 6 L57 20 L64 10 L70 22 Z" className="fill-crown stroke-gold" strokeWidth="1.5" />
      <circle cx="36" cy="9" r="3" className="fill-crown" /><circle cx="50" cy="5" r="3.5" className="fill-crown" /><circle cx="64" cy="9" r="3" className="fill-crown" />
      <rect x="29" y="22" width="42" height="6" rx="1.5" className="fill-gold" />
      <path d="M14 36 C6 46 6 62 12 74 L22 66 C18 56 18 46 22 40 Z" className="fill-crown stroke-gold" strokeWidth="1" />
      <path d="M86 36 C94 46 94 62 88 74 L78 66 C82 56 82 46 78 40 Z" className="fill-crown stroke-gold" strokeWidth="1" />
      <path d="M24 32 H76 V64 C76 82 64 92 50 98 C36 92 24 82 24 64 Z" className="fill-primary stroke-crown" strokeWidth="3" />
      {[[34, 42], [46, 40], [58, 42], [66, 52], [32, 58], [64, 70], [36, 76]].map(([x, y], i) => <rect key={i} x={x} y={y} width="4" height="6" className="fill-crown/70" />)}
      <path d="M42 50 L50 46 L58 52 L56 60 L60 70 L52 66 L54 80 L48 72 L42 80 L44 66 L38 62 L44 58 Z" className="fill-crown" />
      <path d="M10 92 Q50 108 90 92 L86 100 Q50 114 14 100 Z" className="fill-crown stroke-gold" strokeWidth="1" />
      <text x="50" y="102" textAnchor="middle" fontSize="6.5" fontWeight="700" className="fill-primary" letterSpacing="1">JE MAINTIENDRAI</text>
    </svg>
  );
}

/** Anonymised dossier seal shown instead of any applicant photo (identity-blind review). */
export function Avatar({ id, size = "md" }: { id: string; size?: "sm" | "md" | "lg" }) {
  const s = size === "sm" ? "h-10 w-10" : size === "lg" ? "h-16 w-16" : "h-12 w-12";
  return (
    <div className={cn(s, "relative grid shrink-0 place-items-center rounded-full bg-gradient-gold p-[2px] shadow-sm")} title={`Dossier ${id}`} aria-label={`Dossier ${id}`}>
      <div className="grid h-full w-full place-items-center rounded-full border border-dashed border-crown/60 bg-primary text-primary-foreground">
        <div className="text-center leading-none">
          <div className="text-[9px] font-semibold tracking-widest">{useT()("CASE", "ZAAK")}</div>
          <div className={cn("font-mono font-bold", size === "sm" ? "text-[11px]" : "text-xs")}>{id.slice(2)}</div>
        </div>
      </div>
    </div>
  );
}

export function SecuritySeal({ icon: Icon, label, sub, danger = false }: { icon: React.ComponentType<{ className?: string }>; label: string; sub?: string; danger?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2 rounded-lg border bg-card px-2.5 py-1.5 shadow-sm", danger ? "border-destructive/40 bg-destructive-soft" : "border-gold/40")}>
      <span className={cn("grid h-7 w-7 place-items-center rounded-full shadow-inner", danger ? "bg-destructive text-destructive-foreground" : "bg-gradient-gold text-primary")}><Icon className="h-3.5 w-3.5" /></span>
      <div className="leading-tight"><div className={cn("text-xs font-bold", danger ? "text-destructive-strong" : "text-primary")}>{label}</div>{sub && <div className="text-[11px] text-muted-foreground">{sub}</div>}</div>
    </div>
  );
}

export function Stamp({ children, tone = "success", className }: { children: ReactNode; tone?: "success" | "destructive" | "gold"; className?: string }) {
  const t = { success: "border-success text-success-strong", destructive: "border-destructive text-destructive-strong", gold: "border-gold text-gold-strong" }[tone];
  return <div className={cn("inline-block rotate-[-8deg] rounded-md border-[3px] border-double px-2 py-0.5 text-center text-[11px] font-black uppercase tracking-widest", t, className)}>{children}</div>;
}

export function Card({ className, children, "data-testid": testId }: { className?: string; children: ReactNode; "data-testid"?: string }) {
  return <section data-testid={testId} className={cn("civic-card p-5", className)}>{children}</section>;
}
export function CardTitle({ icon: Icon, children, right }: { icon?: React.ComponentType<{ className?: string }>; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 className="flex min-w-0 flex-1 items-center gap-2 text-[15px] font-bold text-foreground">
        {Icon && <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary-soft text-primary"><Icon className="h-4 w-4" /></span>}
        {children}
      </h2>
      {right}
    </div>
  );
}

const TONES = {
  0: "bg-success-soft text-success-strong border-success/40",
  1: "bg-warning-soft text-warning-strong border-warning/40",
  2: "bg-destructive-soft text-destructive-strong border-destructive/40",
  neutral: "bg-muted text-foreground/80 border-border",
  primary: "bg-primary-soft text-primary border-primary/20",
} as const;
export function Pill({ tone, children, className }: { tone: keyof typeof TONES; children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex max-w-full flex-wrap items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold", TONES[tone], className)}>{children}</span>;
}
export const bandText = ["text-success-strong", "text-warning-strong", "text-destructive-strong"] as const;

export function Btn({ variant = "primary", className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "outline" | "accent" }) {
  const v = {
    primary: "bg-primary text-primary-foreground hover:bg-primary-deep disabled:bg-muted-foreground/40",
    outline: "border border-primary/40 bg-card text-primary hover:bg-primary-soft",
    accent: "bg-accent text-accent-foreground hover:brightness-95",
  }[variant];
  return <button {...p} className={cn("inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold shadow-sm transition disabled:cursor-not-allowed disabled:shadow-none", v, className)} />;
}

export function Bar({ pct, tip, gradient = "bg-gradient-bar", h = "h-3" }: { pct: number; tip: string; gradient?: string; h?: string }) {
  return (
    <div className={cn("group relative rounded-full bg-muted", h)}>
      <div className={cn("animate-grow rounded-full transition-[width] duration-500", h, gradient)} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
      <div role="tooltip" className="pointer-events-none absolute -top-9 left-0 z-10 hidden w-44 whitespace-normal group-hover:block rounded-md bg-foreground px-2 py-1 text-xs font-medium text-background opacity-0 shadow-lg transition group-hover:opacity-100" style={{ left: `min(${Math.max(0, pct)}%, 60%)` }}>
        {tip}
      </div>
    </div>
  );
}

export function DocPreview({ title, meta, missing, missingLabel, seed = title, onOpen, backgroundImage }: { title: string; meta?: string | undefined; missing?: boolean; missingLabel?: string; seed?: string; onOpen?: () => void; backgroundImage?: string }) {
  const T = useT();
  const background = backgroundImage ? <img src={backgroundImage} alt="" aria-hidden="true" draggable={false} className="prototype-watermark" /> : null;
  return (
    <div>
      {missing ? (
        <div className="relative isolate grid h-44 place-items-center overflow-hidden rounded-lg border-2 border-dashed border-warning/50 bg-warning-soft px-2 text-center text-xs font-semibold text-warning-strong">{background}{missingLabel}</div>
      ) : (
        <button type="button" onClick={onOpen} aria-label={title} className="relative isolate block h-44 w-full overflow-hidden rounded-lg border bg-card text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
          {background}
          <div className="flex items-center gap-1.5 bg-primary px-2 py-1"><Crest size={10} /><span className="text-[9px] font-bold tracking-wide text-primary-foreground">BELASTINGDIENST</span><span className="ml-auto rounded bg-destructive px-1 text-[11px] font-bold text-destructive-foreground">PDF</span></div>
          <div className="p-2.5">
            <div className="mb-2 h-2 w-2/3 rounded bg-muted-foreground/30" />
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="mb-1.5 h-1.5 rounded bg-muted" style={{ width: `${95 - i * 9}%` }} />)}
            <div className="mt-2 flex items-end justify-between">
              <div className="h-7 w-16 rounded border border-dashed border-muted-foreground/40 p-0.5"><svg viewBox="0 0 60 20" className="h-full w-full stroke-primary" fill="none" strokeWidth="1.4"><path d="M2 14 C10 2 14 18 22 8 S34 16 40 6 S52 14 58 9" /></svg></div>
              <QR seed={seed} size={30} />
            </div>
          </div>
          <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,transparent_0_6px,var(--primary-soft)_6px_7px)] opacity-40" />
          <Stamp className="absolute left-4 top-12 bg-card/70">OCR<br />{T("Verified", "Gecontroleerd")}</Stamp>
        </button>
      )}
      <div className="mt-1.5 text-xs font-semibold">{title}</div>
      {meta && <div className="text-xs text-muted-foreground">{meta}</div>}
    </div>
  );
}

/** Semi-circular gauge built on recharts. */
export { Gauge } from "./Gauge";
