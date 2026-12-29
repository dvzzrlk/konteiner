import { cn } from "@/lib/utils";

const DESENHO =
	"M12 18V82M12 50L32 18M12 50L32 82M44 18H66M55 18V82M78 82V18L102 82V18";

export function Logo({
	tamanho = 32,
	brilho = false,
	tracando = false,
	className,
	titulo = "Konteiner",
}: {
	tamanho?: number;
	brilho?: boolean;
	tracando?: boolean;
	className?: string;
	titulo?: string;
}) {
	return (
		<svg
			viewBox="0 0 120 100"
			width={tamanho}
			height={tamanho}
			role={titulo ? "img" : undefined}
			aria-label={titulo || undefined}
			aria-hidden={titulo ? undefined : true}
			className={cn(
				"block shrink-0 text-primary",
				brilho && "drop-shadow-[0_0_18px_var(--brilho)]",
				tracando && "logo-traco",
				className
			)}
		>
			<path
				d={DESENHO}
				pathLength={1}
				fill="none"
				stroke="currentColor"
				strokeWidth={8}
				strokeLinecap="square"
				strokeLinejoin="miter"
			/>
		</svg>
	);
}

export function Marca({
	tamanho = 32,
	className,
}: { tamanho?: number; className?: string }) {
	return (
		<span className={cn("inline-flex items-center gap-2", className)}>
			<Logo tamanho={tamanho} titulo="" />
			<span className="font-sans text-base font-bold leading-none tracking-tight text-foreground">
				Konteiner
			</span>
		</span>
	);
}
