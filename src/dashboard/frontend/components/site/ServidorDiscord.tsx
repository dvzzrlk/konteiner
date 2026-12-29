"use client";

import { Hash, Plus, Users } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CANAIS, CENAS, type Canal, type ComandoBot } from "@/components/site/dados";
import { Mensagem } from "@/components/site/Mensagem";
import { Logo } from "@/components/marca/Logo";
import { cn } from "@/lib/utils";

const MAX_SUGESTOES = 5;
const MEMBROS: [string, [string, string][]][] = [
	["Moderador", [["Alyson", "Online"]]],
	["Membro", [["Ana", "Em call"], ["Leo", "Online"]]],
	["Bots", [["Konteiner", "/ping"]]],
];
const GRUPOS_DE_CANAIS = [...new Set(CANAIS.map((c) => c.grupo))];

export function ServidorDiscord({ comandos }: { comandos: ComandoBot[] }) {
	const [canal, setCanal] = useState<Canal>(CANAIS[0]);
	const [indice, setIndice] = useState(0);
	const [anterior, setAnterior] = useState<number | null>(null);
	const [letras, setLetras] = useState(0);
	const [parado, setParado] = useState(false);
	const [lista, setLista] = useState(false);
	const [semMovimento, setSemMovimento] = useState(false);
	const conversa = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const consulta = window.matchMedia("(prefers-reduced-motion: reduce)");
		const aplicar = () => setSemMovimento(consulta.matches);
		aplicar();
		consulta.addEventListener("change", aplicar);
		return () => consulta.removeEventListener("change", aplicar);
	}, []);

	const cena = CENAS[indice];
	const noChat = !canal.cena;
	const autor = noChat ? cena.autor : "Alyson";
	const passos = cena.comando.length + cena.opcoes.length + 1;
	const passo = semMovimento ? passos : letras;
	const enviado = passo >= passos;
	const escolhendo = noChat && !enviado && passo > 0 && passo <= cena.comando.length;
	const visivel = enviado ? indice : anterior;

	useEffect(() => {
		if (!noChat || semMovimento || lista) return;
		if (letras < passos) {
			const espera = letras === 0 ? 900 : letras < cena.comando.length ? 110 : 800;
			const relogio = setTimeout(() => setLetras(letras + 1), espera);
			return () => clearTimeout(relogio);
		}
		if (parado) return;
		const relogio = setTimeout(() => {
			setAnterior(indice);
			setIndice((indice + 1) % CENAS.length);
			setLetras(0);
		}, 6000);
		return () => clearTimeout(relogio);
	}, [noChat, semMovimento, lista, letras, passos, cena.comando, parado, indice]);

	useEffect(() => {
		conversa.current?.scrollTo({ top: 0 });
	}, [canal, visivel]);

	const digitado = cena.comando.slice(0, passo);
	const sugestoes = useMemo(() => {
		if (!escolhendo) return [];
		const achados = comandos.filter((c) => c.nome.startsWith(digitado));
		const alvo = achados.find((c) => c.nome === cena.comando);
		const primeiros = achados.slice(0, MAX_SUGESTOES);
		if (!alvo || primeiros.includes(alvo)) return primeiros;
		return [...primeiros.slice(0, MAX_SUGESTOES - 1), alvo];
	}, [comandos, escolhendo, digitado, cena.comando]);

	const demonstraveis = CENAS.map((c) => comandos.find((x) => x.nome === c.comando) ?? { nome: c.comando, descricao: "" });
	const popup = lista ? demonstraveis : sugestoes;

	const usar = (i: number) => {
		setAnterior(null);
		setIndice(i);
		setLetras(CENAS[i].comando.length);
		setParado(true);
		setLista(false);
	};
	const abrirCanal = (c: Canal) => {
		setCanal(c);
		setLista(false);
	};

	return (
		<div className="flex h-[640px] min-w-0 border border-border bg-background text-left lg:h-[680px]">
			<div aria-hidden className="hidden w-[72px] shrink-0 flex-col items-center gap-2 border-r border-border bg-background py-3 md:flex">
				<span className="flex h-12 w-12 items-center justify-center border border-border text-muted-foreground"><Logo tamanho={26} titulo="" /></span>
				<span className="h-px w-8 bg-border" />
				<span className="relative flex h-12 w-12 items-center justify-center bg-primary text-lg font-extrabold text-primary-foreground">
					S7
					<span className="absolute -left-3 h-9 w-1 bg-primary" />
				</span>
				<span className="flex h-12 w-12 items-center justify-center border border-border text-muted-foreground"><Plus className="h-5 w-5" /></span>
			</div>

			<div className="hidden w-60 shrink-0 flex-col border-r border-border bg-card md:flex">
				<p className="flex h-12 shrink-0 items-center border-b border-border px-4 font-extrabold tracking-tight">Sala 7</p>
				<nav aria-label="Canais do exemplo" className="flex-1 overflow-y-auto px-2 py-4">
					{GRUPOS_DE_CANAIS.map((grupo) => (
						<div key={grupo} className="mb-5">
							<p className="rotulo mb-1.5 px-2 text-muted-foreground">{grupo}</p>
							{CANAIS.filter((c) => c.grupo === grupo).map((c) => (
								<button
									key={c.id}
									type="button"
									aria-current={c.id === canal.id || undefined}
									onClick={() => abrirCanal(c)}
									className={cn("flex h-9 w-full items-center gap-2 px-2 text-[15px] font-medium transition-colors", c.id === canal.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground")}
								>
									<Hash className="h-4 w-4 shrink-0 opacity-70" />
									<span className="truncate">{c.nome}</span>
								</button>
							))}
						</div>
					))}
				</nav>
				<div className="flex h-14 shrink-0 items-center gap-2.5 border-t border-border bg-background px-3">
					<img src={`/site/avatar-${autor.toLowerCase()}.webp`} alt="" className="h-8 w-8" />
					<div className="min-w-0 leading-tight">
						<p className="truncate text-sm font-bold">{autor}</p>
						<p className="text-xs text-muted-foreground">Online</p>
					</div>
				</div>
			</div>

			<div className="flex min-w-0 flex-1 flex-col">
				<div className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-3 sm:px-5">
					<Hash className="h-5 w-5 shrink-0 text-muted-foreground" />
					<span className="shrink-0 font-bold">{canal.nome}</span>
					<span className="ml-2 hidden truncate border-l border-border pl-4 text-sm text-muted-foreground sm:block">{canal.assunto}</span>
					<Users aria-hidden className="ml-auto h-5 w-5 shrink-0 text-muted-foreground" />
				</div>
				<nav aria-label="Canais do exemplo" className="flex shrink-0 overflow-x-auto border-b border-border md:hidden">
					{CANAIS.map((c) => (
						<button key={c.id} type="button" aria-current={c.id === canal.id || undefined} onClick={() => abrirCanal(c)} className={cn("h-11 shrink-0 px-3.5 text-sm font-medium", c.id === canal.id ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>
							#{c.nome}
						</button>
					))}
				</nav>

				<div ref={conversa} tabIndex={0} role="region" aria-label={`Mensagens de #${canal.nome}`} className="min-h-0 flex-1 overflow-y-auto py-2">
					<div className="flex min-h-full flex-col justify-end">
					{canal.cena ? (
						<Mensagem key={canal.id} cena={canal.cena} quando={`Hoje às ${canal.quando}`} className="surgir" />
					) : visivel !== null ? (
						<Mensagem key={visivel} cena={CENAS[visivel].chave} uso={{ autor: CENAS[visivel].autor, comando: CENAS[visivel].comando }} quando="Hoje às 21:30" className="surgir" />
					) : (
						<div className="px-5 pb-4">
							<span className="mb-3 flex h-14 w-14 items-center justify-center bg-secondary"><Hash className="h-7 w-7" /></span>
							<p className="text-2xl font-extrabold tracking-tight">Este é o começo de #{canal.nome}</p>
							<p className="mt-1 text-sm text-muted-foreground">{canal.assunto}.</p>
						</div>
					)}
					</div>
				</div>

				<div className="relative shrink-0 px-3 pb-4 sm:px-5">
					{noChat && popup.length > 0 && (
						<div className="absolute inset-x-3 bottom-full mb-2 border border-border bg-popover sm:inset-x-5">
							<p className="flex items-center gap-2 border-b border-border px-3 py-2 text-xs font-bold text-muted-foreground"><Logo tamanho={16} titulo="" /> Konteiner</p>
							<ul>
								{popup.map((c, i) => {
									const destaque = !lista && c.nome === cena.comando;
									const linha = (
										<>
											<span className="min-w-0 flex-1">
												<span className="block text-sm font-bold">{c.nome}</span>
												<span className={cn("block truncate text-xs", destaque ? "opacity-75" : "text-muted-foreground")}>{c.descricao}</span>
											</span>
											<span className={cn("hidden shrink-0 text-xs sm:block", destaque ? "opacity-75" : "text-muted-foreground")}>Konteiner</span>
										</>
									);
									return (
										<li key={c.nome}>
											{lista ? (
												<button type="button" onClick={() => usar(i)} className="flex w-full items-center gap-4 px-3 py-2 text-left hover:bg-accent">{linha}</button>
											) : (
												<div aria-hidden className={cn("flex items-center gap-4 px-3 py-2", destaque && "bg-primary text-primary-foreground")}>{linha}</div>
											)}
										</li>
									);
								})}
							</ul>
						</div>
					)}
					{noChat ? (
						<button
							type="button"
							aria-expanded={lista}
							aria-label="Escolher um comando"
							onClick={() => setLista(!lista)}
							className="flex min-h-12 w-full flex-wrap items-center gap-2 border border-border bg-card px-3 py-2 text-left text-[15px] transition-colors hover:border-forte"
						>
							<Plus className="h-5 w-5 shrink-0 text-muted-foreground" />
							{enviado || passo === 0 || lista ? (
								<span className="truncate text-muted-foreground">{lista ? "Escolha um comando" : `Conversar em #${canal.nome}`}</span>
							) : (
								<>
									<span className="font-semibold">{digitado}</span>
									{cena.opcoes.slice(0, Math.max(0, passo - cena.comando.length)).map(([nome, valor]) => (
										<span key={nome} className="flex border border-border text-[13px]">
											<span className="bg-secondary px-1.5 py-0.5 text-muted-foreground">{nome}</span>
											<span className="px-1.5 py-0.5 font-semibold">{valor}</span>
										</span>
									))}
									<span aria-hidden className="cursor-texto h-5 w-0.5 bg-primary" />
								</>
							)}
						</button>
					) : (
						<p className="flex h-12 items-center gap-2 border border-border bg-card px-3 text-[15px] text-muted-foreground">
							<Plus aria-hidden className="h-5 w-5 shrink-0" />
							<span className="truncate">Conversar em #{canal.nome}</span>
						</p>
					)}
				</div>
			</div>

			<div aria-hidden className="hidden w-56 shrink-0 flex-col gap-5 border-l border-border bg-card px-3 py-5 lg:flex">
				{MEMBROS.map(([cargo, pessoas]) => (
					<div key={cargo}>
						<p className="rotulo mb-2 px-1 text-muted-foreground">{cargo} · {pessoas.length}</p>
						{pessoas.map(([nome, estado]) => (
							<div key={nome} className="flex items-center gap-2.5 px-1 py-1.5">
								{nome === "Konteiner" ? (
									<span className="flex h-8 w-8 shrink-0 items-center justify-center border border-border bg-background"><Logo tamanho={18} titulo="" /></span>
								) : (
									<img src={`/site/avatar-${nome.toLowerCase()}.webp`} alt="" className="h-8 w-8 shrink-0" />
								)}
								<div className="min-w-0 leading-tight">
									<p className="flex items-center gap-1.5 truncate text-sm font-bold">
										{nome}
										{nome === "Konteiner" && <span className="bg-primary px-1 font-mono text-[9px] font-semibold leading-[14px] text-primary-foreground">APP</span>}
									</p>
									<p className="truncate text-xs text-muted-foreground">{estado}</p>
								</div>
							</div>
						))}
					</div>
				))}
			</div>
		</div>
	);
}
