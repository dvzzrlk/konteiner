"use client";

import { useEffect, useMemo, useState } from "react";
import {
	AlertTriangle,
	Blocks,
	CheckCircle2,
	ChevronDown,
	Heading,
	Info,
	Loader2,
	MessageSquareText,
	MousePointerClick,
	Puzzle,
	Redo2,
	RotateCcw,
	Save,
	Search,
	Sparkles,
	Type,
	Undo2,
	X,
	XCircle,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, GlassPanel, Carregando } from "@/components/dash-ui";
import { EditorMensagem, useEmojis } from "@/components/v2/EditorMensagem";
import {
	DiscordMarkdown,
	DiscordPreview,
	fillPreview,
	type PreviewCtx,
} from "@/components/v2/discord-preview";
import { EditorBotao, type BotaoComando } from "@/components/v2/components-v2-builder";
import { TextComposer } from "@/components/v2/text-composer";
import { useHistorico } from "@/components/v2/useHistorico";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import type { MensagemDef, V2 } from "@/lib/types-v2";
import { cn } from "@/lib/utils";

type TipoTexto = "erro" | "aviso" | "sucesso" | "info" | "titulo" | "parte";
type Tipo = TipoTexto | "layout" | "botao";
type DefBotao = {
	chave: string;
	sistema: string;
	categoria: string;
	nome: string;
	texto: string | null;
	emoji: string | null;
	estilo: number | null;
};
type DefV2 = MensagemDef & {
	grupo: string;
	sistema: string;
	categoria: string;
};
type DefTexto = {
	chave: string;
	grupo: string;
	sistema: string;
	categoria: string;
	tipo: TipoTexto;
	padrao: string;
	placeholders: string[];
};
type Resposta = {
	sucesso: boolean;
	mensagens: DefV2[];
	personalizadas: Record<string, V2[]>;
	textos: DefTexto[];
	textosPersonalizados: Record<string, V2[] | string>;
	botoes: DefBotao[];
	botoesPersonalizados: Record<string, BotaoComando>;
	previa: { cor: string; bot_nome: string; bot_avatar: string | null };
};
type Valor = V2[] | string | BotaoComando | null;
type Item = {
	id: string;
	tipo: Tipo;
	chave: string;
	sistema: string;
	categoria: string;
	origem: string;
	busca: string;
	v2?: DefV2;
	texto?: DefTexto;
	botao?: DefBotao;
};

const TIPOS: Record<
	Tipo,
	{ nome: string; plural: string; icone: typeof Info; cor: string }
> = {
	layout: {
		nome: "Layout V2",
		plural: "Layouts",
		icone: Blocks,
		cor: "text-foreground border-border",
	},
	botao: {
		nome: "Botão",
		plural: "Botões",
		icone: MousePointerClick,
		cor: "text-foreground border-border",
	},
	erro: {
		nome: "Erro",
		plural: "Erros",
		icone: XCircle,
		cor: "text-destructive border-destructive",
	},
	aviso: {
		nome: "Aviso",
		plural: "Avisos",
		icone: AlertTriangle,
		cor: "text-foreground border-forte",
	},
	sucesso: {
		nome: "Sucesso",
		plural: "Sucesso",
		icone: CheckCircle2,
		cor: "text-foreground border-border",
	},
	info: {
		nome: "Resposta",
		plural: "Respostas",
		icone: Info,
		cor: "text-foreground border-border",
	},
	titulo: {
		nome: "Título",
		plural: "Títulos",
		icone: Heading,
		cor: "text-foreground border-border",
	},
	parte: {
		nome: "Parte de painel",
		plural: "Partes de painel",
		icone: Puzzle,
		cor: "text-muted-foreground border-border",
	},
};
const ORDEM_TIPOS: Tipo[] = [
	"layout",
	"botao",
	"erro",
	"aviso",
	"sucesso",
	"info",
	"titulo",
	"parte",
];
const ORDEM_CATEGORIAS = [
	"Geral",
	"Moderação",
	"Servidor",
	"Social",
	"Suporte",
	"VIP",
	"Utilidades",
	"Outros",
];
const PERSONALIZADAS = "__personalizadas";

const igual = (a: unknown, b: unknown) =>
	JSON.stringify(a) === JSON.stringify(b);
function salvoEm(dados: Resposta | null, id: string): Valor {
	if (!dados) return null;
	const [tipo, chave] = id.split(/:(.*)/s);
	if (tipo === "botao") return dados.botoesPersonalizados[chave] ?? null;
	return tipo === "v2"
		? (dados.personalizadas[chave] ?? null)
		: (dados.textosPersonalizados[chave] ?? null);
}
const ehResposta = (t: TipoTexto) => t !== "titulo" && t !== "parte";

export default function MensagensBotPage() {
	const { toast } = useToast();
	const { can } = useAuth();
	const podeEditar = can("mensagens_bot");
	const { emojis, emojisPadrao } = useEmojis();
	const [dados, setDados] = useState<Resposta | null>(null);
	const [erro, setErro] = useState<string | null>(null);
	const [sistema, setSistema] = useState("");
	const [filtro, setFiltro] = useState<Tipo | "todos">("todos");
	const [aberto, setAberto] = useState<string | null>(null);
	const [rascunhos, setRascunhos] = useState<Record<string, Valor>>({});
	const [busca, setBusca] = useState("");
	const [salvando, setSalvando] = useState<string | null>(null);
	const [menuAberto, setMenuAberto] = useState(false);

	useEffect(() => {
		api
			.get("/api/respostas")
			.then((r: Resposta) => setDados(r))
			.catch((e: any) => setErro(e?.message || "Erro ao carregar"));
	}, []);

	const itens = useMemo((): Item[] => {
		if (!dados) return [];
		return [
			...dados.mensagens.map((d) => ({
				id: `v2:${d.chave}`,
				tipo: "layout" as const,
				chave: d.chave,
				sistema: d.sistema,
				categoria: d.categoria,
				origem: d.grupo,
				busca: `${d.nome} ${d.descricao} ${d.sistema}`.toLowerCase(),
				v2: d,
			})),
			...dados.textos.map((d) => ({
				id: `texto:${d.chave}`,
				tipo: d.tipo,
				chave: d.chave,
				sistema: d.sistema,
				categoria: d.categoria,
				origem: d.grupo,
				busca: `${d.padrao} ${d.sistema} ${d.chave}`.toLowerCase(),
				texto: d,
			})),
			...dados.botoes.map((d) => ({
				id: `botao:${d.chave}`,
				tipo: "botao" as const,
				chave: d.chave,
				sistema: d.sistema,
				categoria: d.categoria,
				origem: d.sistema,
				busca: `${d.nome} ${d.texto ?? ""} ${d.sistema} botão`.toLowerCase(),
				botao: d,
			})),
		];
	}, [dados]);

	const salvoDe = (id: string): Valor => salvoEm(dados, id);
	const atual = (id: string) => (id in rascunhos ? rascunhos[id] : salvoDe(id));
	const pendente = (id: string) =>
		id in rascunhos && !igual(rascunhos[id], salvoDe(id));
	const personalizado = (id: string) => salvoDe(id) !== null;

	const categorias = useMemo(() => {
		const m = new Map<string, Map<string, { total: number; custom: number }>>();
		for (const it of itens) {
			const sis =
				m.get(it.categoria) ??
				new Map<string, { total: number; custom: number }>();
			m.set(it.categoria, sis);
			const s = sis.get(it.sistema) ?? { total: 0, custom: 0 };
			s.total++;
			if (salvoEm(dados, it.id) !== null) s.custom++;
			sis.set(it.sistema, s);
		}
		return [...m.entries()]
			.sort(
				(a, b) =>
					ORDEM_CATEGORIAS.indexOf(a[0]) - ORDEM_CATEGORIAS.indexOf(b[0])
			)
			.map(
				([cat, sis]) =>
					[
						cat,
						[...sis.entries()].sort((a, b) =>
							a[0].localeCompare(b[0], "pt-BR")
						),
					] as const
			);
	}, [itens, dados]);

	useEffect(() => {
		if (!sistema && categorias[0]?.[1][0]) setSistema(categorias[0][1][0][0]);
	}, [categorias, sistema]);

	const q = busca.trim().toLowerCase();
	const modoBusca = q.length > 0;
	const base = useMemo(() => {
		if (modoBusca) return itens.filter((it) => it.busca.includes(q));
		if (sistema === PERSONALIZADAS)
			return itens.filter(
				(it) =>
					salvoEm(dados, it.id) !== null ||
					(it.id in rascunhos &&
						!igual(rascunhos[it.id], salvoEm(dados, it.id)))
			);
		return itens.filter((it) => it.sistema === sistema);
	}, [itens, sistema, q, modoBusca, dados, rascunhos]);
	const contagem = useMemo(() => {
		const c: Partial<Record<Tipo, number>> = {};
		for (const it of base) c[it.tipo] = (c[it.tipo] ?? 0) + 1;
		return c;
	}, [base]);
	const lista = useMemo(
		() =>
			base
				.filter((it) => filtro === "todos" || it.tipo === filtro)
				.sort(
					(a, b) => ORDEM_TIPOS.indexOf(a.tipo) - ORDEM_TIPOS.indexOf(b.tipo)
				),
		[base, filtro]
	);

	const ctx: PreviewCtx = useMemo(
		() => ({
			vars: { cor: dados?.previa.cor ?? "#FFFFFF" },
			emojis: emojis.map((e) => ({
				...e,
				enviado: true,
			})) as PreviewCtx["emojis"],
			emojisPadrao,
			botName: dados?.previa.bot_nome ?? "Konteiner",
			botAvatar: dados?.previa.bot_avatar ?? null,
		}),
		[emojis, emojisPadrao, dados]
	);

	if (erro)
		return (
			<div className="p-6">
				<EmptyState
					icon={AlertTriangle}
					title="Não consegui carregar"
					description={erro}
				/>
			</div>
		);
	if (!dados) {
		return (
			<Carregando />
		);
	}

	const totalPersonalizados =
		Object.keys(dados.personalizadas).length +
		Object.keys(dados.textosPersonalizados).length +
		Object.keys(dados.botoesPersonalizados).length;

	const escolherSistema = (s: string) => {
		setSistema(s);
		setFiltro("todos");
		setAberto(null);
		setBusca("");
		setMenuAberto(false);
	};

	const salvar = async (it: Item, valor: Valor) => {
		try {
			setSalvando(it.id);
			const r =
				it.tipo === "botao"
					? await api.put(`/api/respostas/botao/${it.chave}`, { botao: valor })
					: it.tipo === "layout"
					? await api.put(`/api/respostas/${it.chave}`, { template: valor })
					: await api.put(
							`/api/respostas/texto/${it.chave}`,
							Array.isArray(valor) ? { template: valor } : { texto: valor }
						);
			setDados(r);
			setRascunhos(({ [it.id]: _, ...resto }) => resto);
			toast({
				title: valor ? "Salvo!" : "Voltou para o padrão",
				description: "O bot já usa a nova versão.",
			});
		} catch (e: any) {
			toast({
				title: "Erro ao salvar",
				description: e?.message,
				variant: "destructive",
			});
		} finally {
			setSalvando(null);
		}
	};
	const descartar = (id: string) =>
		setRascunhos(({ [id]: _, ...resto }) => resto);

	const tituloLista = modoBusca
		? `Resultados para “${busca.trim()}”`
		: sistema === PERSONALIZADAS
			? "Personalizadas"
			: sistema;

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				eyebrow="Bot"
				title="Mensagens do Bot"
				description="Escolha um sistema e clique numa mensagem para editar. O que você não mudar continua usando o padrão."
				icon={MessageSquareText}
				actions={
					<div className="flex flex-wrap gap-2">
						<Badge variant="outline">{itens.length} mensagens</Badge>
						<Badge variant="outline">
							{totalPersonalizados} personalizada(s)
						</Badge>
					</div>
				}
			/>

			<div className="grid gap-5 lg:grid-cols-[250px_minmax(0,1fr)]">
				<aside className="min-w-0 lg:sticky lg:top-20 lg:self-start">
					<div className="overflow-hidden border border-border bg-card">
						<div className="border-b border-border p-2.5">
							<div className="relative">
								<Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
								<Input
									value={busca}
									onChange={(e) => setBusca(e.target.value)}
									placeholder="Buscar em todas…"
									className="h-9 pl-8 pr-8 text-sm"
								/>
								{busca && (
									<button
										type="button"
										onClick={() => setBusca("")}
										className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
										aria-label="Limpar busca"
									>
										<X className="h-3.5 w-3.5" />
									</button>
								)}
							</div>
							<button
								type="button"
								onClick={() => setMenuAberto((v) => !v)}
								className="mt-2 flex w-full items-center justify-between border border-forte bg-background px-3 py-2 text-sm font-medium lg:hidden"
							>
								<span className="truncate">
									{sistema === PERSONALIZADAS
										? "Personalizadas"
										: sistema || "Escolher sistema"}
								</span>
								<ChevronDown
									className={cn(
										"h-4 w-4 transition-transform",
										menuAberto && "rotate-180"
									)}
								/>
							</button>
						</div>
						<nav
							className={cn(
								"max-h-[55vh] space-y-3 overflow-y-auto p-2 lg:block lg:max-h-[calc(100dvh-220px)]",
								!menuAberto && "hidden"
							)}
						>
							<BotaoSistema
								nome="Personalizadas"
								icone={<Sparkles className="h-3.5 w-3.5" />}
								total={totalPersonalizados}
								ativo={!modoBusca && sistema === PERSONALIZADAS}
								onClick={() => escolherSistema(PERSONALIZADAS)}
							/>
							{categorias.map(([cat, sistemas]) => (
								<div key={cat}>
									<p className="px-2 pb-1 rotulo text-muted-foreground">
										{cat}
									</p>
									{sistemas.map(([nome, s]) => (
										<BotaoSistema
											key={nome}
											nome={nome}
											total={s.total}
											custom={s.custom}
											ativo={!modoBusca && sistema === nome}
											onClick={() => escolherSistema(nome)}
										/>
									))}
								</div>
							))}
						</nav>
					</div>
				</aside>

				<div className="min-w-0 space-y-3">
					<GlassPanel bodyClassName="space-y-3">
						<div className="flex flex-wrap items-end justify-between gap-2">
							<div className="min-w-0">
								<h2 className="truncate text-lg font-extrabold tracking-tight sm:text-xl">
									{tituloLista}
								</h2>
								<p className="text-xs text-muted-foreground">
									{base.length} mensagem(ns)
								</p>
							</div>
						</div>
						<div className="flex flex-wrap gap-1.5">
							<Chip
								ativo={filtro === "todos"}
								onClick={() => setFiltro("todos")}
							>
								Todas <span className="numero">{base.length}</span>
							</Chip>
							{ORDEM_TIPOS.filter((t) => contagem[t]).map((t) => {
								const T = TIPOS[t];
								return (
									<Chip
										key={t}
										ativo={filtro === t}
										onClick={() => setFiltro(t)}
									>
										<T.icone className={cn("h-3 w-3", filtro !== t && T.cor.split(" ")[0])} />{" "}
										{T.plural} <span className="numero">{contagem[t]}</span>
									</Chip>
								);
							})}
						</div>
						<p className="text-[11px] leading-relaxed text-muted-foreground">
							<b className="text-foreground">Respostas</b> (erro, aviso,
							sucesso) são mensagens inteiras e podem virar um layout no
							builder. <b className="text-foreground">Títulos</b> e{" "}
							<b className="text-foreground">partes de painel</b> são pedaços
							de uma mensagem maior: aqui você muda só aquele trecho.{" "}
							<b className="text-foreground">Botões</b> dos comandos aceitam
							outro texto, emoji e cor.
						</p>
					</GlassPanel>

					{lista.length === 0 ? (
						<GlassPanel>
							<EmptyState
								icon={
									sistema === PERSONALIZADAS && !modoBusca ? Sparkles : Search
								}
								title={
									sistema === PERSONALIZADAS && !modoBusca
										? "Nada personalizado ainda"
										: "Nada encontrado"
								}
								description={
									sistema === PERSONALIZADAS && !modoBusca
										? "As mensagens que você mudar aparecem aqui."
										: undefined
								}
							/>
						</GlassPanel>
					) : (
						<div className="space-y-2">
							{lista.map((it) => (
								<Linha
									key={it.id}
									it={it}
									mostrarSistema={modoBusca || sistema === PERSONALIZADAS}
									aberto={aberto === it.id}
									alternar={() =>
										setAberto((a) => (a === it.id ? null : it.id))
									}
									valor={atual(it.id)}
									pendente={pendente(it.id)}
									personalizado={personalizado(it.id)}
									onChange={(v) => setRascunhos((r) => ({ ...r, [it.id]: v }))}
									onSalvar={(v) => salvar(it, v)}
									onDescartar={() => descartar(it.id)}
									salvando={salvando === it.id}
									podeEditar={podeEditar}
									ctx={ctx}
									previa={dados.previa}
								/>
							))}
						</div>
					)}
				</div>
			</div>
		</div>
	);
}

function BotaoSistema({
	nome,
	total,
	custom = 0,
	ativo,
	onClick,
	icone,
}: {
	nome: string;
	total: number;
	custom?: number;
	ativo: boolean;
	onClick: () => void;
	icone?: React.ReactNode;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			className={cn(
				"relative flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] transition-colors",
				ativo
					? "bg-primary font-semibold text-primary-foreground"
					: "text-muted-foreground hover:bg-accent hover:text-foreground"
			)}
		>
			{icone}
			<span className="min-w-0 flex-1 truncate">{nome}</span>
			{custom > 0 && (
				<span
					className="h-1.5 w-1.5 shrink-0 bg-current"
					title={`${custom} personalizada(s)`}
				/>
			)}
			<span className="shrink-0 font-mono text-[11px]">{total}</span>
		</button>
	);
}

function Chip({
	ativo,
	onClick,
	children,
}: { ativo: boolean; onClick: () => void; children: React.ReactNode }) {
	return (
		<button
			type="button"
			onClick={onClick}
			className={cn(
				"inline-flex items-center gap-1.5 border px-2.5 py-1 text-xs font-medium transition-colors",
				ativo
					? "border-primary bg-primary text-primary-foreground"
					: "border-border bg-background text-muted-foreground hover:border-forte hover:text-foreground"
			)}
		>
			{children}
		</button>
	);
}

function textoResumo(it: Item, valor: Valor): string {
	if (it.texto) {
		if (typeof valor === "string") return valor;
		if (Array.isArray(valor)) return layoutParaTexto(valor) || it.texto.padrao;
		return it.texto.padrao;
	}
	return "";
}

function Linha({
	it,
	mostrarSistema,
	aberto,
	alternar,
	valor,
	pendente,
	personalizado,
	onChange,
	onSalvar,
	onDescartar,
	salvando,
	podeEditar,
	ctx,
	previa,
}: {
	it: Item;
	mostrarSistema: boolean;
	aberto: boolean;
	alternar: () => void;
	valor: Valor;
	pendente: boolean;
	personalizado: boolean;
	onChange: (v: Valor) => void;
	onSalvar: (v: Valor) => void;
	onDescartar: () => void;
	salvando: boolean;
	podeEditar: boolean;
	ctx: PreviewCtx;
	previa: Resposta["previa"];
}) {
	const T = TIPOS[it.tipo];
	const resumo = textoResumo(it, valor);

	return (
		<div
			className={cn(
				"overflow-hidden border bg-card transition-colors",
				aberto ? "border-primary" : "border-border hover:border-forte"
			)}
		>
			<button
				type="button"
				onClick={alternar}
				className="flex w-full items-start gap-3 p-3 text-left"
			>
				<span
					className={cn(
						"mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center border",
						T.cor
					)}
					title={T.nome}
				>
					<T.icone className="h-3.5 w-3.5" />
				</span>
				<div className="min-w-0 flex-1">
					<div className="rotulo mb-1 flex flex-wrap items-center gap-1.5 text-muted-foreground">
						<span>{T.nome}</span>
						{mostrarSistema && (
							<span className="border border-border px-1.5 normal-case tracking-normal">
								{it.sistema}
							</span>
						)}
						{Array.isArray(valor) && it.texto && (
							<span className="border border-forte px-1.5 text-foreground normal-case tracking-normal">
								layout
							</span>
						)}
						{personalizado && !pendente && (
							<span className="border border-forte px-1.5 text-foreground normal-case tracking-normal">
								personalizada
							</span>
						)}
						{pendente && (
							<span className="border border-primary px-1.5 text-foreground normal-case tracking-normal">
								não salva
							</span>
						)}
					</div>
					{it.botao ? (
						<p className="text-sm font-semibold">{it.botao.nome}</p>
					) : it.v2 ? (
						<>
							<p className="text-sm font-semibold">{it.v2.nome}</p>
							<p className="text-xs text-muted-foreground">{it.v2.descricao}</p>
						</>
					) : (
						<div
							className={cn(
								"relative rounded-[4px] bg-[#313338] px-3 py-2 text-[13px] [&_h1]:text-base [&_h2]:text-[15px] [&_h3]:text-sm [&_p]:text-[13px]",
								!aberto && "max-h-[4.6rem] overflow-hidden"
							)}
						>
							<div className="[&>div]:text-[13px]">
								<DiscordMarkdown
									text={fillPreview(resumo.replace(/^\n+/, ""), ctx)}
								/>
							</div>
						</div>
					)}
				</div>
				<ChevronDown
					className={cn(
						"mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform",
						aberto && "rotate-180"
					)}
				/>
			</button>

			{aberto && (
				<div className="border-t border-border bg-background p-3 sm:p-4">
					{it.botao ? (
						<EditorBotaoComando
							def={it.botao}
							valor={valor as BotaoComando | null}
							onChange={onChange}
							disabled={!podeEditar}
						/>
					) : it.v2 ? (
						<EditorLayout
							def={it.v2}
							valor={valor as V2[] | null}
							onChange={onChange}
							disabled={!podeEditar}
							cor={previa.cor}
						/>
					) : (
						it.texto && (
							<EditorTexto
								def={it.texto}
								valor={valor}
								onChange={onChange}
								disabled={!podeEditar}
								ctx={ctx}
								previa={previa}
							/>
						)
					)}
					{podeEditar && (
						<div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
							{personalizado && (
								<Button
									variant="ghost"
									size="sm"
									disabled={salvando}
									onClick={() => onSalvar(null)}
									title="Apaga a personalização salva"
								>
									<RotateCcw className="mr-2 h-4 w-4" /> Voltar ao padrão e
									salvar
								</Button>
							)}
							{pendente && (
								<Button
									variant="outline"
									size="sm"
									disabled={salvando}
									onClick={onDescartar}
								>
									Descartar
								</Button>
							)}
							<Button
								size="sm"
								disabled={salvando || !pendente}
								onClick={() => onSalvar(valor ?? null)}
							>
								{salvando ? (
									<Loader2 className="mr-2 h-4 w-4 animate-spin" />
								) : (
									<Save className="mr-2 h-4 w-4" />
								)}
								Salvar
							</Button>
						</div>
					)}
					{!podeEditar && (
						<p className="mt-3 text-[11px] text-muted-foreground">
							Você pode ver, mas não tem permissão para editar.
						</p>
					)}
				</div>
			)}
		</div>
	);
}

function EditorBotaoComando({
	def,
	valor,
	onChange,
	disabled,
}: {
	def: DefBotao;
	valor: BotaoComando | null;
	onChange: (v: Valor) => void;
	disabled: boolean;
}) {
	const { emojis, emojisPadrao } = useEmojis();
	const lista = useMemo(
		() => [
			...emojis.map((e) => ({ nome: e.name, id: e.id, formato: e.formato, url: e.url, animated: e.animated })),
			...Object.entries(emojisPadrao).map(([nome, formato]) => ({ nome, id: "", formato })),
		],
		[emojis, emojisPadrao]
	);
	return (
		<EditorBotao
			padrao={def}
			valor={valor}
			onChange={onChange}
			availableEmojis={lista}
			disabled={disabled}
		/>
	);
}

function EditorLayout({
	def,
	valor,
	onChange,
	disabled,
	cor,
}: {
	def: DefV2;
	valor: V2[] | null;
	onChange: (v: Valor) => void;
	disabled: boolean;
	cor: string;
}) {
	return (
		<EditorMensagem
			key={def.chave}
			def={def}
			value={valor}
			onChange={(v) => onChange(v)}
			onRestaurar={() => onChange(null)}
			disabled={disabled}
			cor={cor}
		/>
	);
}

const textoParaLayout = (texto: string): V2[] => [
	{
		type: 17,
		accent_color: "{cor}",
		components: [{ type: 10, content: texto }],
	},
];

function layoutParaTexto(comps: V2[]): string {
	const partes: string[] = [];
	const andar = (c: V2) => {
		if (c?.type === 10 && c.content) partes.push(c.content);
		for (const x of c?.components ?? []) andar(x);
	};
	comps.forEach(andar);
	return partes.join("\n");
}

const DICAS: Record<TipoTexto, string> = {
	erro: "Mensagem de erro que o comando responde sozinha.",
	aviso: "Aviso que o comando responde sozinho.",
	sucesso: "Confirmação que o comando responde quando dá certo.",
	info: "Resposta curta do comando.",
	titulo:
		"Título que aparece no topo de um painel ou mensagem maior. Aqui você muda só o título; o resto do painel continua igual.",
	parte:
		"Pedaço de um painel ou mensagem maior (uma linha, um campo, um rodapé). Aqui você muda só este trecho.",
};

function EditorTexto({
	def,
	valor,
	onChange,
	disabled,
	ctx,
	previa,
}: {
	def: DefTexto;
	valor: Valor;
	onChange: (v: Valor) => void;
	disabled: boolean;
	ctx: PreviewCtx;
	previa: Resposta["previa"];
}) {
	const { emojis, emojisPadrao } = useEmojis();
	const podeLayout = ehResposta(def.tipo);
	const modo: "texto" | "v2" = Array.isArray(valor) ? "v2" : "texto";
	const texto = typeof valor === "string" ? valor : def.padrao;
	const hist = useHistorico<Valor>(valor, onChange, def.chave);
	const emojisBot = useMemo(
		() => emojis.map((e) => ({ nome: e.name, url: e.url })),
		[emojis]
	);
	const emojisPad = useMemo(
		() =>
			Object.entries(emojisPadrao).map(([nome, formato]) => ({
				nome,
				formato,
			})),
		[emojisPadrao]
	);
	const placeholders = def.placeholders.map((p) => ({
		chave: p,
		descricao: "Preenchido pelo bot na hora de enviar",
		exemplo: "",
	}));
	const defV2: MensagemDef = {
		chave: `texto:${def.chave}`,
		nome: def.sistema,
		descricao: "",
		imagem: false,
		acoes: {},
		selects: {},
		placeholders,
		padrao: textoParaLayout(def.padrao),
	};
	const cor = Number.parseInt(
		String(previa.cor || "#FFFFFF").replace("#", ""),
		16
	);
	const ehPadrao = valor === null || valor === def.padrao;

	const trocarModo = (m: "texto" | "v2") => {
		if (m === modo) return;
		if (m === "v2") hist.mudar(textoParaLayout(texto));
		else hist.mudar(layoutParaTexto(valor as V2[]) || def.padrao);
	};

	const previaComps: V2[] = podeLayout
		? [
				{
					type: 17,
					accent_color: cor,
					components: [{ type: 10, content: texto }],
				},
			]
		: [{ type: 10, content: texto }];

	return (
		<div
			className="space-y-3"
			onKeyDown={disabled ? undefined : hist.onKeyDown}
		>
			<div className="flex flex-col gap-2 border border-border bg-secondary px-3 py-2 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
				<span>{DICAS[def.tipo]}</span>
				{def.placeholders.length > 0 && (
					<span className="shrink-0 text-[11px]">
						Mantenha os {"{placeholders}"} que o bot preenche.
					</span>
				)}
			</div>

			<div className="flex flex-wrap items-center justify-between gap-2">
				{podeLayout || modo === "v2" ? (
					<div className="grid grid-cols-2 border border-border bg-background">
						{(
							[
								["texto", "Texto", Type],
								["v2", "Layout (builder)", Blocks],
							] as const
						).map(([m, label, Icone]) => (
							<button
								key={m}
								type="button"
								disabled={disabled}
								onClick={() => trocarModo(m)}
								className={cn(
									"flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors disabled:opacity-50",
									modo === m
										? "bg-primary text-primary-foreground"
										: "text-muted-foreground hover:text-foreground"
								)}
							>
								<Icone className="h-3.5 w-3.5" /> {label}
							</button>
						))}
					</div>
				) : (
					<span />
				)}
				{!disabled && modo === "texto" && (
					<div className="flex flex-wrap items-center gap-1.5">
						<Button
							variant="ghost"
							size="icon"
							className="h-8 w-8"
							title="Desfazer (Ctrl+Z)"
							disabled={!hist.podeDesfazer}
							onClick={hist.desfazer}
						>
							<Undo2 className="h-4 w-4" />
						</Button>
						<Button
							variant="ghost"
							size="icon"
							className="h-8 w-8"
							title="Refazer (Ctrl+Y)"
							disabled={!hist.podeRefazer}
							onClick={hist.refazer}
						>
							<Redo2 className="h-4 w-4" />
						</Button>
						<Button
							variant="outline"
							size="sm"
							disabled={ehPadrao}
							onClick={() => hist.mudar(null)}
						>
							<RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Restaurar padrão
						</Button>
					</div>
				)}
			</div>

			{modo === "v2" ? (
				<div>
					<EditorMensagem
						def={defV2}
						value={valor as V2[]}
						onChange={(v) => onChange(v)}
						onRestaurar={() => onChange(null)}
						disabled={disabled}
						cor={previa.cor}
					/>
					<p className="mt-3 text-[11px] text-muted-foreground">
						Se esta resposta sair junto com botões do sistema, o bot usa só o
						texto do layout.
					</p>
				</div>
			) : (
				<div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
					<div
						className={cn(
							"min-w-0",
							disabled && "pointer-events-none opacity-70"
						)}
					>
						<TextComposer
							value={texto}
							onChange={(v) => hist.mudar(v)}
							placeholders={placeholders}
							emojisBot={emojisBot}
							emojisPadrao={emojisPad}
							maxLength={4000}
						/>
					</div>
					<div className="min-w-0">
						<p className="mb-2 rotulo text-muted-foreground">
							Prévia{podeLayout ? "" : " do trecho"}
						</p>
						<DiscordPreview components={previaComps} ctx={ctx} />
					</div>
				</div>
			)}
		</div>
	);
}
