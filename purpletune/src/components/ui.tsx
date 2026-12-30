"use client";
import clsx from "clsx";
import { LoaderCircle, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";

const variants = {
  primary: "btn-gradient text-white font-semibold shadow-[0_6px_24px_-10px_#8b5cf6] active:scale-[0.98]",
  outline: "border border-primary/45 text-ink hover:border-primary hover:bg-primary/10",
  ghost: "text-light hover:bg-primary/12 hover:text-ink",
  danger: "bg-pink/15 text-[#f9a8d4] hover:bg-pink/25",
};
const base = "inline-flex items-center justify-center gap-2 rounded-xl text-sm font-medium transition disabled:opacity-45 disabled:shadow-none whitespace-nowrap";

export function Button({ variant = "outline", icon: Icon, busy, className, children, ...rest }: ComponentProps<"button"> & { variant?: keyof typeof variants; icon?: LucideIcon; busy?: boolean }) {
  return (
    <button type="button" {...rest} disabled={rest.disabled || busy} className={clsx(base, variants[variant], "min-h-11 px-4", className)}>
      {busy ? <LoaderCircle className="size-4 animate-spin" /> : Icon && <Icon className="size-4 shrink-0" />}
      {children}
    </button>
  );
}

const iconBase = "inline-grid size-10 shrink-0 place-items-center rounded-full transition disabled:opacity-35";
export function IconButton({ label, icon: Icon, solid, className, iconClass, ...rest }: ComponentProps<"button"> & { label: string; icon: LucideIcon; solid?: boolean; iconClass?: string }) {
  return (
    <button type="button" aria-label={label} title={label} {...rest}
      className={clsx(iconBase, solid ? "bg-[#7c3aed] text-white hover:bg-primary active:scale-95" : "text-light hover:bg-primary/15 hover:text-ink", className)}>
      <Icon className={clsx("size-[18px]", iconClass)} />
    </button>
  );
}
export function IconLink({ label, icon: Icon, className, ...rest }: ComponentProps<"a"> & { label: string; icon: LucideIcon }) {
  return (
    <a aria-label={label} title={label} target="_blank" rel="noopener" {...rest} className={clsx(iconBase, "text-light hover:bg-primary/15 hover:text-ink", className)}>
      <Icon className="size-[18px]" />
    </a>
  );
}

export const Card = ({ className, ...rest }: ComponentProps<"section">) => (
  <section {...rest} className={clsx("rounded-2xl border border-line bg-surface", className)} />
);

export function EmptyState({ icon: Icon, title, body, children }: { icon: LucideIcon; title: string; body: string; children?: ReactNode }) {
  return (
    <div className="flex animate-rise flex-col items-center px-6 py-14 text-center">
      <span className="mb-4 grid size-14 place-items-center rounded-2xl bg-card text-secondary"><Icon className="size-6" /></span>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 max-w-sm text-pretty text-sm text-muted">{body}</p>
      {children && <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}

export const LinkButton = ({ href, primary, children }: { href: string; primary?: boolean; children: ReactNode }) => (
  <Link href={href} className={clsx(base, variants[primary ? "primary" : "outline"], "min-h-11 px-4")}>{children}</Link>
);

export function RowSkeletons({ count = 5 }: { count?: number }) {
  return (
    <div aria-busy="true" aria-label="Memuat" className="space-y-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex gap-4 p-2">
          <div className="skeleton aspect-video w-36 shrink-0 rounded-xl sm:w-44" />
          <div className="flex-1 space-y-2.5 py-1">
            <div className="skeleton h-4 w-4/5 rounded" /><div className="skeleton h-3.5 w-2/5 rounded" /><div className="skeleton h-3 w-1/4 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Native dialog: focus trapping, Escape and inert background come from the browser. */
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (!el.open) el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={title}
      onCancel={(e) => { if (e.target === ref.current) { e.preventDefault(); onClose(); } }}
      onMouseDown={(e) => e.target === ref.current && onClose()}
      className={clsx("m-auto w-[calc(100%-2rem)] rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl", wide ? "max-w-xl" : "max-w-md")}>
      <div className="p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <IconButton label="Tutup" icon={X} onClick={onClose} className="-mr-2" />
        </div>
        {children}
      </div>
    </dialog>
  );
}

export const inputClass =
  "min-h-11 w-full rounded-xl border border-line bg-card px-3.5 text-sm text-ink placeholder:text-muted transition focus:border-primary focus:outline-none";

export function Thumb({ src, className, children }: { src: string; className?: string; children?: ReactNode }) {
  return (
    <span className={clsx("relative block aspect-video shrink-0 overflow-hidden rounded-xl bg-card", className)}>
      {src && <img src={src} alt="" loading="lazy" className="size-full object-cover" />}
      {children}
    </span>
  );
}

export function PageTitle({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted sm:text-base">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
