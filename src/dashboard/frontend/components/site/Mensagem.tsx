"use client";

import { ChevronDown, Eye } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { NomeCena } from "@/components/site/dados";
import respostas from "@/components/site/respostas.json";
import { Logo } from "@/components/marca/Logo";
import { cn } from "@/lib/utils";

export type Imagem = { src: string; largura: number; altura: number };
type Botao = { tipo: "botao"; estilo: number; texto: string; emoji: string; inativo: boolean };
type Bloco =
	| { tipo: "caixa"; cor: string | null; itens: Bloco[] }
	| { tipo: "texto"; texto: string }
	| { tipo: "linha" }
	| ({ tipo: "imagem" } & Imagem)
	| { tipo: "botoes"; itens: Botao[] }
	| { tipo: "menu"; texto: string; opcoes: { nome: string; descricao: string }[] };

const CENAS_REAIS = respostas.cenas as unknown as Record<NomeCena, { so_voce: boolean; itens: Bloco[] }>;
export const CARDS = respostas.cards as { nome: string; boasvindas: Imagem; tell: Imagem; tempocall: Imagem }[];

const MARCAS = /\[\[([e@#t]):?([^\]]+)\]\]|\*\*(.+?)\*\*|`([^`]+)`/g;

function Emoji({ nome }: { nome: string }) {
	return <img src={`/site/emojis/${nome}.png`} alt="" className="inline-block h-[1.3em] w-[1.3em] align-[-0.28em]" />;
}

function Linha({ texto }: { texto: string }) {
	const partes: ReactNode[] = [];
	let fim = 0;
	for (const m of texto.matchAll(MARCAS)) {
		if (m.index > fim) partes.push(texto.slice(fim, m.index));
		const chave = m.index;
		if (m[1] === "e") partes.push(<Emoji key={chave} nome={m[2]} />);
		else if (m[1] === "t") partes.push(<span key={chave} className="bg-secondary px-1">{m[2]}</span>);
		else if (m[1]) partes.push(<span key={chave} className="bg-foreground/15 px-1 font-semibold text-foreground">{m[1] + m[2]}</span>);
		else if (m[3]) partes.push(<strong key={chave} className="font-bold text-foreground"><Linha texto={m[3]} /></strong>);
		else partes.push(<code key={chave} className="border border-border bg-background px-1 font-mono text-[0.88em]">{m[4]}</code>);
		fim = m.index + m[0].length;
	}
	partes.push(texto.slice(fim));
	return <>{partes}</>;
}

function Texto({ texto }: { texto: string }) {
	return (
		<div className="break-words text-sm leading-relaxed text-foreground/85 sm:text-[15px]">
			{texto.split("\n").map((l, i) => {
				const titulo = l.match(/^(#{1,3}) (.+)/);
				if (titulo) return <p key={i} className={cn("font-extrabold leading-snug tracking-tight text-foreground", ["text-xl sm:text-2xl", "text-lg sm:text-xl", "text-base"][titulo[1].length - 1])}><Linha texto={titulo[2]} /></p>;
				if (l.startsWith("-# ")) return <p key={i} className="text-xs text-muted-foreground"><Linha texto={l.slice(3)} /></p>;
				if (l.startsWith("> ")) return <p key={i} className="border-l-4 border-forte pl-3"><Linha texto={l.slice(2)} /></p>;
				return <p key={i} className="min-h-[0.6em]"><Linha texto={l} /></p>;
			})}
		</div>
	);
}

const ESTILOS: Record<number, string> = {
	1: "border-primary bg-primary text-primary-foreground hover:bg-primary/85",
	2: "border-border bg-secondary text-foreground hover:border-forte",
	3: "border-primary bg-primary text-primary-foreground hover:bg-primary/85",
	4: "border-destructive text-destructive hover:bg-destructive/10",
};

function BotaoDiscord({ b }: { b: Botao }) {
	const [ativo, setAtivo] = useState(false);
	const conta = /^\d+$/.test(b.texto);
	const classe = cn("inline-flex h-9 items-center gap-1.5 border px-3.5 text-sm font-semibold transition-colors", ESTILOS[b.estilo] ?? ESTILOS[2]);
	const dentro = (
		<>
			{b.emoji && <Emoji nome={b.emoji} />}
			{conta ? Number(b.texto) + (ativo ? 1 : 0) : b.texto}
		</>
	);
	if (!conta) return <span className={classe}>{dentro}</span>;
	return (
		<button type="button" aria-pressed={ativo} aria-label="Curtir" onClick={() => setAtivo(!ativo)} className={cn(classe, ativo && "border-foreground")}>
			{dentro}
		</button>
	);
}

function Menu({ m }: { m: Extract<Bloco, { tipo: "menu" }> }) {
	const [aberto, setAberto] = useState(false);
	const [escolha, setEscolha] = useState("");
	return (
		<div>
			<button type="button" aria-expanded={aberto} onClick={() => setAberto(!aberto)} className="flex h-11 w-full items-center justify-between gap-3 border border-border bg-background px-3 text-left text-sm text-muted-foreground transition-colors hover:border-forte">
				<span className={cn("truncate", escolha && "text-foreground")}>{escolha || m.texto}</span>
				<ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform", aberto && "rotate-180")} />
			</button>
			{aberto && (
				<ul className="border border-t-0 border-border bg-background">
					{m.opcoes.map((o) => (
						<li key={o.nome}>
							<button type="button" onClick={() => { setEscolha(o.nome); setAberto(false); }} className="block w-full px-3 py-2 text-left hover:bg-accent">
								<span className="block text-sm font-semibold">{o.nome}</span>
								<span className="block text-xs text-muted-foreground">{o.descricao}</span>
							</button>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}

function Parte({ b, imagem }: { b: Bloco; imagem?: Imagem }) {
	if (b.tipo === "texto") return <Texto texto={b.texto} />;
	if (b.tipo === "linha") return <div className="h-px bg-border" />;
	if (b.tipo === "menu") return <Menu m={b} />;
	if (b.tipo === "botoes") return <div className="flex flex-wrap gap-2">{b.itens.map((x) => <BotaoDiscord key={x.texto} b={x} />)}</div>;
	if (b.tipo === "imagem") {
		const i = imagem ?? b;
		return <img src={i.src} width={i.largura} height={i.altura} alt="Card gerado pelo bot" className="h-auto w-full border border-border" />;
	}
	const neutra = !b.cor || b.cor === "#ffffff";
	return (
		<div className={cn("space-y-3 border border-l-4 border-border bg-card p-3 sm:p-4", neutra ? "border-l-primary" : "border-l-destructive")}>
			{b.itens.map((x, i) => <Parte key={i} b={x} imagem={imagem} />)}
		</div>
	);
}

export function Mensagem({ cena, uso, quando, imagem, className }: { cena: NomeCena; uso?: { autor: string; comando: string }; quando: string; imagem?: Imagem; className?: string }) {
	const { itens, so_voce } = CENAS_REAIS[cena];
	return (
		<article className={cn("px-3 py-3 sm:px-5", so_voce && "border-l-2 border-primary bg-foreground/[0.04]", className)}>
			{uso && (
				<p className="mb-1.5 flex items-center gap-1.5 pl-[18px] text-xs text-muted-foreground sm:text-[13px]">
					<span aria-hidden className="mt-2 h-3 w-6 shrink-0 border-l-2 border-t-2 border-forte sm:w-7" />
					<img src={`/site/avatar-${uso.autor.toLowerCase()}.webp`} alt="" className="h-4 w-4" />
					<span className="font-semibold text-foreground">{uso.autor}</span> usou
					<span className="bg-foreground/15 px-1 font-semibold text-foreground">{uso.comando}</span>
				</p>
			)}
			<div className="flex gap-3 sm:gap-4">
				<span className="flex h-9 w-9 shrink-0 items-center justify-center border border-border bg-card sm:h-10 sm:w-10">
					<Logo tamanho={24} titulo="" />
				</span>
				<div className="min-w-0 max-w-[560px] flex-1">
					<p className="mb-1.5 flex flex-wrap items-center gap-x-2 text-[15px]">
						<span className="font-bold">Konteiner</span>
						<span className="bg-primary px-1 font-mono text-[10px] font-semibold leading-4 text-primary-foreground">APP</span>
						<span className="text-xs text-muted-foreground">{quando}</span>
					</p>
					{itens.map((b, i) => <Parte key={i} b={b} imagem={imagem} />)}
					{so_voce && (
						<p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
							<Eye className="h-3.5 w-3.5" /> Só você pode ver esta mensagem
						</p>
					)}
				</div>
			</div>
		</article>
	);
}
