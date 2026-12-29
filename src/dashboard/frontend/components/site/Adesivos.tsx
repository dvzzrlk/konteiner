"use client";

import { useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { cn } from "@/lib/utils";

type Adesivo = { emoji: string; titulo: string; texto: string; giro: number; cheio?: boolean; perto: [string, string]; longe: [string, string]; soGrande?: boolean };

const ADESIVOS: Adesivo[] = [
	{ emoji: "protecao", titulo: "Raid barrada", texto: "às 03:14, com a staff dormindo", giro: -5, perto: ["2%", "4%"], longe: ["62%", "9%"] },
	{ emoji: "heart", titulo: "Alyson + Leo", texto: "tem primeira-dama nova", giro: 6, cheio: true, perto: ["34%", "28%"], longe: ["79%", "25%"] },
	{ emoji: "msg", titulo: "Chegou um anônimo", texto: "será que é o crush?", giro: -3, perto: ["4%", "56%"], longe: ["58%", "42%"] },
	{ emoji: "trofeu", titulo: "152h em call", texto: "Alyson, vai dormir", giro: 4, perto: ["48%", "78%"], longe: ["80%", "54%"] },
	{ emoji: "relogio", titulo: "Castigo: 1 hora", texto: "leo floodou de novo", giro: -7, cheio: true, soGrande: true, perto: ["0%", "0%"], longe: ["61%", "71%"] },
	{ emoji: "star", titulo: "VIP renovado", texto: "mais 30 dias", giro: 8, soGrande: true, perto: ["0%", "0%"], longe: ["81%", "82%"] },
];

function Peca({ a, ordem, aoPegar }: { a: Adesivo; ordem: number; aoPegar: () => number }) {
	const [lugar, setLugar] = useState({ x: 0, y: 0 });
	const [camada, setCamada] = useState(ordem);
	const [pego, setPego] = useState(false);
	const inicio = useRef({ x: 0, y: 0 });

	const pegar = (e: PointerEvent<HTMLDivElement>) => {
		if (e.button !== 0) return;
		e.currentTarget.setPointerCapture(e.pointerId);
		inicio.current = { x: e.clientX - lugar.x, y: e.clientY - lugar.y };
		setCamada(aoPegar());
		setPego(true);
	};
	const mover = (e: PointerEvent<HTMLDivElement>) => {
		if (pego) setLugar({ x: e.clientX - inicio.current.x, y: e.clientY - inicio.current.y });
	};
	const soltar = () => setPego(false);

	return (
		<div
			className={cn("pointer-events-auto absolute left-[var(--px)] top-[var(--py)] lg:left-[var(--lx)] lg:top-[var(--ly)]", a.soGrande && "hidden lg:block")}
			style={{ "--px": a.perto[0], "--py": a.perto[1], "--lx": a.longe[0], "--ly": a.longe[1], zIndex: camada, transform: `translate(${lugar.x}px, ${lugar.y}px)` } as CSSProperties}
		>
			<div className="adesivo-entra" style={{ animationDelay: `${300 + ordem * 90}ms` }}>
				<div
					onPointerDown={pegar}
					onPointerMove={mover}
					onPointerUp={soltar}
					onPointerCancel={soltar}
					className={cn(
						"flex cursor-grab touch-pan-y select-none items-center gap-3 border px-3.5 py-2.5 transition-transform duration-200 active:cursor-grabbing sm:px-4 sm:py-3",
						a.cheio ? "border-primary bg-primary text-primary-foreground" : "border-forte bg-card",
					)}
					style={{ transform: pego ? "rotate(0deg) scale(1.06)" : `rotate(${a.giro}deg)` }}
				>
					<img src={`/site/emojis/${a.emoji}.png`} alt="" draggable={false} className={cn("h-7 w-7 shrink-0 object-contain sm:h-8 sm:w-8", a.cheio && "brightness-0 light:invert")} />
					<span className="whitespace-nowrap leading-tight">
						<span className="block text-sm font-extrabold tracking-tight sm:text-base">{a.titulo}</span>
						<span className={cn("block text-xs", a.cheio ? "opacity-75" : "text-muted-foreground")}>{a.texto}</span>
					</span>
				</div>
			</div>
		</div>
	);
}

export function Adesivos({ className }: { className?: string }) {
	const topo = useRef(ADESIVOS.length);
	return (
		<div aria-hidden className={cn("pointer-events-none", className)}>
			{ADESIVOS.map((a, i) => (
				<Peca key={a.titulo} a={a} ordem={i} aoPegar={() => ++topo.current} />
			))}
		</div>
	);
}
