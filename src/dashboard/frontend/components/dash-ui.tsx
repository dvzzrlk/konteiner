import { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";
import { Logo } from "@/components/marca/Logo";

export function SectionLabel({
	children,
	className,
}: {
	children: ReactNode;
	className?: string;
}) {
	return (
		<h2
			className={cn(
				"rotulo text-muted-foreground",
				className,
			)}
		>
			<span aria-hidden>{"// "}</span>
			{children}
		</h2>
	);
}

export function Section({
	label,
	children,
	className,
}: {
	label?: string;
	children: ReactNode;
	className?: string;
}) {
	return (
		<section className={cn("space-y-3", className)}>
			{label && <SectionLabel>{label}</SectionLabel>}
			{children}
		</section>
	);
}

export function StatTile({
	icon: Icon,
	label,
	value,
	tone = "primary",
}: {
	icon: LucideIcon;
	label: string;
	value: ReactNode;
	tone?: "primary" | "amber" | "destructive" | "muted";
}) {
	const tones: Record<string, string> = {
		primary: "border-border text-foreground",
		amber: "border-forte text-foreground",
		destructive: "border-destructive text-destructive",
		muted: "border-border text-muted-foreground",
	};
	return (
		<div className="flex items-center gap-4 border border-border bg-card p-4">
			<span
				className={cn(
					"flex h-10 w-10 shrink-0 items-center justify-center border",
					tones[tone],
				)}
			>
				<Icon className="h-5 w-5" />
			</span>
			<div className="min-w-0">
				<div className="numero truncate text-2xl leading-none">{value}</div>
				<div className="mt-2 text-xs text-muted-foreground">
					{label}
				</div>
			</div>
		</div>
	);
}

export function GlassPanel({
	title,
	description,
	icon: Icon,
	action,
	children,
	className,
	bodyClassName,
}: {
	title?: string;
	description?: string;
	icon?: LucideIcon;
	action?: ReactNode;
	children: ReactNode;
	className?: string;
	bodyClassName?: string;
}) {
	return (
		<section
			className={cn(
				"border border-border bg-card",
				className,
			)}
		>
			{(title || action) && (
				<div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
					<div className="flex min-w-0 flex-1 basis-48 items-center gap-3">
						{Icon && (
							<span className="flex h-9 w-9 shrink-0 items-center justify-center border border-border text-foreground">
								<Icon className="h-4 w-4" />
							</span>
						)}
						<div className="min-w-0">
							{title && (
								<h3 className="font-bold tracking-tight">{title}</h3>
							)}
							{description && (
								<p className="text-xs leading-relaxed text-muted-foreground">
									{description}
								</p>
							)}
						</div>
					</div>
					{action && <div className="max-w-full shrink-0">{action}</div>}
				</div>
			)}
			<div className={cn("p-5", bodyClassName)}>{children}</div>
		</section>
	);
}

export function SettingRow({
	label,
	description,
	children,
	className,
}: {
	label: string;
	description?: string;
	children: ReactNode;
	className?: string;
}) {
	return (
		<div
			className={cn(
				"flex items-center justify-between gap-4 border border-border bg-background p-4 transition-colors hover:border-forte",
				className,
			)}
		>
			<div className="min-w-0 space-y-0.5">
				<span className="text-sm font-medium">{label}</span>
				{description && (
					<p className="text-sm leading-relaxed text-muted-foreground">
						{description}
					</p>
				)}
			</div>
			<div className="shrink-0">{children}</div>
		</div>
	);
}

export function StatusPill({
	active,
	activeLabel = "Ativo",
	inactiveLabel = "Inativo",
}: {
	active?: boolean;
	activeLabel?: string;
	inactiveLabel?: string;
}) {
	return (
		<span
			className={cn(
				"rotulo inline-flex items-center gap-2 border px-2.5 py-1.5",
				active
					? "border-forte text-foreground"
					: "border-border text-muted-foreground",
			)}
		>
			<span
				className={cn(
					"h-1.5 w-1.5",
					active ? "bg-primary" : "border border-muted-foreground",
				)}
			/>
			{active ? activeLabel : inactiveLabel}
		</span>
	);
}

export function EmptyState({
	icon: Icon,
	title,
	description,
	action,
	className,
}: {
	icon?: LucideIcon;
	title: string;
	description?: string;
	action?: ReactNode;
	className?: string;
}) {
	return (
		<div
			className={cn(
				"relative flex flex-col items-center justify-center overflow-hidden border border-dashed border-forte bg-background p-10 text-center",
				className,
			)}
		>
			{Icon && (
				<span className="relative mb-4 flex h-12 w-12 items-center justify-center border border-forte bg-background text-foreground">
					<Icon className="h-5 w-5" />
				</span>
			)}
			<p className="relative font-bold">{title}</p>
			{description && (
				<p className="relative mt-1 max-w-sm text-sm text-muted-foreground">
					{description}
				</p>
			)}
			{action && <div className="relative mt-5">{action}</div>}
		</div>
	);
}

export function Campo({
	label,
	ajuda,
	children,
	caixa = false,
	className,
}: {
	label: string;
	ajuda?: ReactNode;
	children: ReactNode;
	caixa?: boolean;
	className?: string;
}) {
	return (
		<div
			className={cn(
				"space-y-2",
				caixa && "border border-border bg-background p-4",
				className,
			)}
		>
			<div className="space-y-0.5">
				<span className="text-sm font-medium">{label}</span>
				{ajuda && <p className="text-xs leading-relaxed text-muted-foreground">{ajuda}</p>}
			</div>
			{children}
		</div>
	);
}

export function FotoUsuario({ src, className }: { src?: string | null; className?: string }) {
	const classe = cn("h-8 w-8 shrink-0 rounded-foto", className);
	return src ? <img src={src} alt="" className={cn(classe, "object-cover")} /> : <span className={cn(classe, "bg-muted")} />;
}

export function Carregando({ texto, className }: { texto?: string; className?: string }) {
	return (
		<div
			role="status"
			className={cn(
				"flex min-h-[40vh] flex-col items-center justify-center gap-3 text-sm text-muted-foreground",
				className,
			)}
		>
			<Logo tamanho={48} tracando titulo="" />
			{texto || <span className="sr-only">Carregando…</span>}
		</div>
	);
}

export function Abas<T extends string>({
	abas,
	valor,
	onChange,
	className,
}: {
	abas: { id: T; label: string; icone?: LucideIcon; ativo?: boolean; total?: number }[];
	valor: T;
	onChange: (id: T) => void;
	className?: string;
}) {
	return (
		<div role="tablist" className={cn("grid grid-cols-2 gap-px sm:flex sm:flex-wrap", className)}>
			{abas.map(({ id, label, icone: Icone, ativo, total }) => (
				<button
					key={id}
					type="button"
					role="tab"
					aria-selected={valor === id}
					onClick={() => onChange(id)}
					className={cn(
						"flex flex-1 items-center justify-center gap-2 whitespace-nowrap border px-3 py-2.5 text-sm font-medium transition-colors",
						valor === id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:border-forte hover:text-foreground",
					)}
				>
					{Icone && <Icone className="h-4 w-4 shrink-0" />}
					{label}
					{ativo !== undefined && <span className={cn("h-1.5 w-1.5", ativo ? "bg-current" : "border border-current ")} />}
					{!!total && <span className="numero border border-current px-1 text-[11px]">{total}</span>}
				</button>
			))}
		</div>
	);
}

export function Segmentos<T extends string>({ opcoes, valor, onChange, disabled }: { opcoes: { id: T; label: string }[]; valor: T; onChange: (id: T) => void; disabled?: boolean }) {
	return (
		<div role="radiogroup" className="flex w-fit max-w-full flex-wrap border border-border bg-card">
			{opcoes.map((o) => (
				<button
					key={o.id}
					type="button"
					role="radio"
					aria-checked={valor === o.id}
					disabled={disabled}
					onClick={() => onChange(o.id)}
					className={cn("px-3 py-2 text-xs font-medium transition-colors disabled:opacity-50", valor === o.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
				>
					{o.label}
				</button>
			))}
		</div>
	);
}

export function Opcoes<T extends string>({
	opcoes,
	valor,
	onChange,
	disabled,
	className,
}: {
	opcoes: { id: T; titulo: string; descricao: string; icone?: LucideIcon }[];
	valor: T;
	onChange: (id: T) => void;
	disabled?: boolean;
	className?: string;
}) {
	return (
		<div role="radiogroup" className={cn("grid gap-2 sm:grid-cols-2", className)}>
			{opcoes.map(({ id, titulo, descricao, icone: Icone }) => (
				<button
					key={id}
					type="button"
					role="radio"
					aria-checked={valor === id}
					disabled={disabled}
					onClick={() => onChange(id)}
					className={cn(
						"flex items-start gap-3 border p-3.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60",
						valor === id ? "border-primary bg-secondary" : "border-border bg-background hover:border-forte",
					)}
				>
					{Icone && <Icone className={cn("mt-0.5 h-4 w-4 shrink-0", valor === id ? "text-foreground" : "text-muted-foreground")} />}
					<span className="min-w-0">
						<span className={cn("block text-sm", valor === id ? "font-bold" : "font-medium")}>{titulo}</span>
						<span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{descricao}</span>
					</span>
				</button>
			))}
		</div>
	);
}
