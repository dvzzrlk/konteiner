"use client";

import { Eye, Redo2, RotateCcw, Undo2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useHistorico } from "./useHistorico";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/lib/api";
import type { AppEmoji, MensagemDef, V2 } from "@/lib/types-v2";
import { cn } from "@/lib/utils";
import ComponentsV2Builder, { type SysBtn, type SysSelect } from "./components-v2-builder";
import { ComponentePreview, DiscordPreview, type PreviewCtx } from "./discord-preview";
import { EmojiUploadDialog } from "./emoji-upload-dialog";

type Contexto = { servidor: { nome: string; icone: string; membros: string } | null; bot: { nome: string; avatar: string } | null };
type EstadoEmojis = { emojis: AppEmoji[]; emojisPadrao: Record<string, string> } & Contexto;
const VAZIO: EstadoEmojis = { emojis: [], emojisPadrao: {}, servidor: null, bot: null };
let cacheEmojis: Promise<EstadoEmojis> | null = null;

export function useEmojis() {
	const [estado, setEstado] = useState<EstadoEmojis>(VAZIO);
	useEffect(() => {
		cacheEmojis ??= api
			.get("/api/emojis")
			.then((r: EstadoEmojis) => ({ emojis: r.emojis || [], emojisPadrao: r.emojisPadrao || {}, servidor: r.servidor ?? null, bot: r.bot ?? null }))
			.catch(() => {
				cacheEmojis = null;
				return VAZIO;
			});
		cacheEmojis.then(setEstado);
	}, []);
	const adicionar = (e: AppEmoji) => {
		setEstado((s) => {
			const novo = { ...s, emojis: [...s.emojis.filter((x) => x.id !== e.id), e].sort((a, b) => a.name.localeCompare(b.name)) };
			cacheEmojis = Promise.resolve(novo);
			return novo;
		});
	};
	return { ...estado, adicionar };
}

export function EditorMensagem({
	def,
	value,
	onChange,
	onRestaurar,
	disabled = false,
	cor = "#FFFFFF",
	imagemUrl = null,
	botName = "Konteiner",
	botAvatar = null,
	efemera = false,
}: {
	def: MensagemDef;
	value: V2[] | null;
	onChange: (v: V2[]) => void;
	onRestaurar?: () => void;
	disabled?: boolean;
	cor?: string;
	imagemUrl?: string | null;
	botName?: string;
	botAvatar?: string | null;
	efemera?: boolean;
}) {
	const { emojis, emojisPadrao, adicionar, servidor, bot } = useEmojis();
	const { user } = useAuth();
	const [aberto, setAberto] = useState<number | null>(null);
	useEffect(() => setAberto(null), [def.chave]);
	const atual = value ?? def.padrao;
	const aplicar = useCallback(
		(v: V2[] | null) => {
			if (v === null) (onRestaurar ? onRestaurar() : onChange(def.padrao));
			else onChange(v);
		},
		[onChange, onRestaurar, def.padrao]
	);
	const hist = useHistorico<V2[] | null>(value, aplicar, def.chave);
	const ehPadrao = value === null || JSON.stringify(value) === JSON.stringify(def.padrao);

	const emojisBuilder = useMemo(
		() => [
			...emojis.map((e) => ({ nome: e.name, id: e.id, formato: e.formato, url: e.url, animated: e.animated })),
			...Object.entries(emojisPadrao).map(([nome, formato]) => ({ nome, id: "", formato })),
		],
		[emojis, emojisPadrao]
	);
	const regras = useMemo(() => ({ obrigatorias: def.obrigatorias, exigeImagem: def.exigeImagem }), [def.obrigatorias, def.exigeImagem]);
	const botoes = useMemo(
		(): SysBtn[] => [
			...Object.entries(def.acoes).map(([custom_id, label]) => ({ custom_id, label, style: 2, description: "Botão do sistema" })),
			...Object.entries(def.listas ?? {}).map(([custom_id, label]) => ({ custom_id, label, style: 2, description: "Repete para cada item", repete: true })),
		],
		[def.acoes, def.listas]
	);
	const selects = useMemo(
		(): SysSelect[] => Object.entries(def.selects).map(([custom_id, label]) => ({ custom_id, label, placeholder: label, opcoes: def.opcoes?.[custom_id] })),
		[def.selects, def.opcoes]
	);
	const placeholders = useMemo(
		() => def.placeholders.map((p) => ({ key: p.chave, description: `${p.descricao}${p.exemplo ? ` · ex.: ${p.exemplo}` : ""}` })),
		[def.placeholders]
	);

	const ctx: PreviewCtx = {
		vars: {
			...Object.fromEntries(def.placeholders.map((p) => [p.chave, p.exemplo])),
			...(servidor ? { servidor: servidor.nome, servidor_icone: servidor.icone, membros: servidor.membros } : {}),
			...(user ? { usuario: `<@${user.id}>`, usuario_nome: user.name || user.username, usuario_tag: user.username, usuario_id: user.id, usuario_avatar: user.avatar } : {}),
			cor,
			imagem: imagemUrl ?? "",
		},
		emojis: emojis.map((e) => ({ ...e, enviado: true })),
		emojisPadrao,
		imageUrl: imagemUrl,
		botName: bot?.nome || botName,
		botAvatar: bot?.avatar || botAvatar,
	};
	const ctxPrevia: PreviewCtx = { ...ctx, listas: Object.keys(def.listas ?? {}), opcoes: def.opcoes };

	return (
		<div className="[container-type:inline-size]" onKeyDown={disabled ? undefined : hist.onKeyDown}>
				<div className={cn(disabled && "pointer-events-none opacity-70")}>
					<ComponentsV2Builder
						key={def.chave}
						value={atual}
						onChange={hist.mudar}
						mixMode
						aberto={aberto}
						onAbrir={setAberto}
						placeholders={placeholders}
						availableEmojis={emojisBuilder}
						systemButtons={botoes}
						systemSelects={selects}
						imageUrl={imagemUrl}
						regras={regras}
						desenhar={(comp) => <ComponentePreview comp={comp} ctx={ctxPrevia} />}
						previa={(edicao) => (
							<>
								<p className="mb-2 flex items-center gap-1.5 rotulo text-muted-foreground">
									<Eye className="h-3.5 w-3.5" /> {edicao && !disabled ? "Monte a mensagem aqui" : "Como fica no Discord"}
								</p>
								<div className="dark text-foreground">
									<DiscordPreview listas={ctxPrevia.listas} opcoes={def.opcoes} components={atual} ephemeral={efemera} ctx={ctx} edicao={disabled ? undefined : edicao} />
								</div>
							</>
						)}
						extras={!disabled && <EmojiUploadDialog onCreated={adicionar} />}
						acoes={
							!disabled && (
								<>
									{ehPadrao ? (
										<span className="mr-1 text-xs text-muted-foreground">Mensagem padrão</span>
									) : (
										<Button variant="ghost" size="sm" title="Volta para a mensagem padrão (dá para desfazer)" onClick={() => hist.mudar(null)}>
											<RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Restaurar
										</Button>
									)}
									<Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Desfazer (Ctrl+Z)" title="Desfazer (Ctrl+Z)" disabled={!hist.podeDesfazer} onClick={hist.desfazer}>
										<Undo2 className="h-4 w-4" />
									</Button>
									<Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Refazer (Ctrl+Y)" title="Refazer (Ctrl+Y)" disabled={!hist.podeRefazer} onClick={hist.refazer}>
										<Redo2 className="h-4 w-4" />
									</Button>
								</>
							)
						}
					/>
				</div>
		</div>
	);
}
