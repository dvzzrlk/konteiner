import { cn } from "@/lib/utils";
import type { CSSProperties } from "react";

type Peca = { n: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8; x: number; y: number; s: number; o: number };

const CENAS = {
	entrada: [
		{ n: 5, x: 10, y: 80, s: 40, o: 0.16 },
		{ n: 3, x: 26, y: 24, s: 18, o: 0.08 },
		{ n: 7, x: 50, y: 6, s: 20, o: 0.07 },
		{ n: 1, x: 74, y: 88, s: 22, o: 0.09 },
		{ n: 6, x: 92, y: 26, s: 38, o: 0.15 },
	],
	topo: [
		{ n: 2, x: 98, y: 16, s: 46, o: 0.15 },
		{ n: 5, x: 62, y: 84, s: 26, o: 0.09 },
		{ n: 7, x: 40, y: 8, s: 18, o: 0.07 },
		{ n: 4, x: 2, y: 72, s: 24, o: 0.08 },
	],
	chamada: [
		{ n: 1, x: 5, y: 40, s: 46, o: 0.12 },
		{ n: 8, x: 34, y: 92, s: 22, o: 0.07 },
		{ n: 2, x: 95, y: 58, s: 46, o: 0.12 },
	],
	vazio: [{ n: 5, x: 50, y: 50, s: 60, o: 0.1 }],
	erro: [
		{ n: 6, x: 20, y: 46, s: 50, o: 0.15 },
		{ n: 5, x: 80, y: 54, s: 50, o: 0.15 },
	],
} satisfies Record<string, Peca[]>;

export function FundoMovimento({ cena = "entrada", className }: { cena?: keyof typeof CENAS; className?: string }) {
	return (
		<div aria-hidden className={cn("fundo-movimento", className)}>
			{(["branco", "preto"] as const).map((tom) =>
				(CENAS[cena] as Peca[]).map((p) => (
					<span
						key={`${tom}${p.n}`}
						className={cn("fundo-marca", tom === "branco" ? "light:hidden" : "hidden light:block")}
						style={{ left: `${p.x}%`, top: `${p.y}%`, "--s": p.s, "--o": p.o } as CSSProperties}
					>
						KTN
					</span>
				)),
			)}
		</div>
	);
}
