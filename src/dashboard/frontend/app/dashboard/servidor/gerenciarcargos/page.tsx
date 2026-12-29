"use client";

import { useEffect, useMemo, useState } from "react";
import {
	ArrowRight,
	Check,
	ChevronsUpDown,
	Crown,
	Hash,
	KeyRound,
	ShieldCheck,
	Trash2,
	UserCog,
	Users
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { Campo, EmptyState, GlassPanel, Section, SettingRow, StatTile, StatusPill, Carregando } from "@/components/dash-ui";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from "@/components/ui/command";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { corDoCargo, RoleChip, RolePicker } from "@/components/seletores";

interface Cargo {
	id: string;
	nome: string;
	cor: string;
	posicao: number;
	membros: number;
	gerenciado: boolean;
	sistema: "boost" | "assinatura" | "conexao" | null;
	acimaDoBot: boolean;
}

interface Canal {
	id: string;
	nome: string;
}

interface Regra {
	cargoID: string;
	pode_dar: string[];
	pode_remover: boolean;
}

interface Config {
	ativo: boolean;
	canal_logs: string | null;
	cargos_admin: string[];
	permitir_remover_proprios: boolean;
	respeitar_hierarquia: boolean;
	regras: Regra[];
	importado_protecao?: boolean;
}

const CONFIG_VAZIA: Config = {
	ativo: true,
	canal_logs: null,
	cargos_admin: [],
	permitir_remover_proprios: true,
	respeitar_hierarquia: true,
	regras: [],
};

function PreviewDiscord({
	gestor,
	cargos,
	podeRemover,
}: {
	gestor?: Cargo;
	cargos: Cargo[];
	podeRemover: boolean;
}) {
	const pagina = cargos.slice(0, 5);
	return (
		<div className="dark rounded-[8px] bg-[#313338] p-4 font-sans text-[#dbdee1]">
			<div className="flex gap-3">
				<div className="h-10 w-10 shrink-0 rounded-discord bg-[#5865f2]" />
				<div className="min-w-0 flex-1">
					<div className="mb-1 flex items-center gap-2 text-sm">
						<span className="font-semibold text-white">Konteiner</span>
						<span className="rounded-[3px] bg-[#5865f2] px-1 text-[10px] font-semibold text-white">
							APP
						</span>
					</div>
					<div className="rounded-[4px] border-l-4 border-[#5865f2] bg-[#2b2d31] p-3">
						<div className="flex items-start justify-between gap-3">
							<div>
								<p className="text-base font-bold text-white">
									Gerenciamento de Cargos
								</p>
								<p className="mt-1 text-sm font-semibold">
									Olá, <span className="rounded-[3px] bg-[#5865f2]/30 px-1 text-[#c9cdfb]">@staff</span>!
									<br />
									Você está gerenciando{" "}
									<span className="rounded-[3px] bg-[#5865f2]/30 px-1 text-[#c9cdfb]">@membro</span>
								</p>
							</div>
							<div className="h-14 w-14 shrink-0 rounded-[4px] bg-[#1e1f22]" />
						</div>
						<div className="my-3 h-px bg-white/10" />
						{pagina.length === 0 ? (
							<p className="text-xs text-[#949ba4]">
								{gestor
									? "Nenhum cargo configurado para este gestor."
									: "Selecione uma regra para visualizar."}
							</p>
						) : (
							<div className="space-y-2.5">
								{pagina.map((c, i) => (
									<div key={c.id} className="flex items-center justify-between gap-3">
										<div className="min-w-0">
											<span
												className="rounded-[3px] px-1 text-sm font-medium"
												style={{
													color: corDoCargo(c.cor),
													backgroundColor: `${c.cor && c.cor !== "#000000" ? c.cor : "#5865f2"}26`,
												}}
											>
												@{c.nome}
											</span>
											<p className="mt-0.5 flex items-center gap-1 text-xs text-[#949ba4]">
												<Users className="h-3 w-3" /> {c.membros} usuários
											</p>
										</div>
										{i === 0 && podeRemover ? (
											<span className="rounded-[3px] bg-[#da373c] px-3 py-1.5 text-xs font-medium text-white">
												Remover
											</span>
										) : (
											<span className="rounded-[3px] bg-[#4e5058] px-3 py-1.5 text-xs font-medium text-white">
												Adicionar
											</span>
										)}
									</div>
								))}
							</div>
						)}
						<div className="my-3 h-px bg-white/10" />
						<div className="flex flex-wrap gap-2 text-xs font-medium text-white">
							<span className="rounded-[3px] bg-[#5865f2] px-3 py-1.5">Disponíveis</span>
							<span className="rounded-[3px] bg-[#4e5058] px-3 py-1.5">Removíveis</span>
							<span className="rounded-[3px] bg-[#4e5058] px-3 py-1.5">Todos</span>
							<span className="rounded-[3px] bg-[#4e5058] px-3 py-1.5">🔍</span>
						</div>
						<div className="my-3 h-px bg-white/10" />
						<div className="flex gap-2 text-xs font-medium text-white">
							<span className="rounded-[3px] bg-[#5865f2]/60 px-4 py-1.5">&lt;</span>
							<span className="rounded-[3px] bg-[#5865f2]/60 px-4 py-1.5">
								1/{Math.max(1, Math.ceil(cargos.length / 5))}
							</span>
							<span className="rounded-[3px] bg-[#5865f2]/60 px-4 py-1.5">&gt;</span>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}

export default function GerenciarCargosPage() {
	const { toast } = useToast();
	const [carregando, setCarregando] = useState(true);
	const [salvando, setSalvando] = useState(false);
	const [cargos, setCargos] = useState<Cargo[]>([]);
	const [canais, setCanais] = useState<Canal[]>([]);
	const [config, setConfig] = useState<Config>(CONFIG_VAZIA);
	const [original, setOriginal] = useState<Config>(CONFIG_VAZIA);
	const [regraPreview, setRegraPreview] = useState<string | null>(null);
	const [abrirCanal, setAbrirCanal] = useState(false);

	const carregar = async () => {
		try {
			setCarregando(true);
			const res = await api.get("/api/gerenciarcargos/config");
			if (!res?.sucesso) throw new Error(res?.erro || "Falha ao carregar");
			setCargos(res.cargos || []);
			setCanais(res.canais || []);
			setConfig(res.config);
			setOriginal(res.config);
			setRegraPreview(res.config.regras?.[0]?.cargoID ?? null);
		} catch (e: any) {
			toast({
				title: "Erro ao carregar",
				description: e?.message || "Não foi possível carregar a configuração.",
				variant: "destructive",
			});
		} finally {
			setCarregando(false);
		}
	};

	useEffect(() => {
		carregar();
	}, []);

	const porId = useMemo(() => new Map(cargos.map((c) => [c.id, c])), [cargos]);
	const alterado = JSON.stringify(config) !== JSON.stringify(original);
	const atualizar = (parcial: Partial<Config>) => setConfig((c) => ({ ...c, ...parcial }));
	const atualizarRegra = (cargoID: string, parcial: Partial<Regra>) =>
		atualizar({
			regras: config.regras.map((r) => (r.cargoID === cargoID ? { ...r, ...parcial } : r)),
		});

	const salvar = async () => {
		try {
			setSalvando(true);
			const res = await api.put("/api/gerenciarcargos/config", config);
			if (!res?.sucesso) throw new Error(res?.erro || "Falha ao salvar");
			setConfig(res.config);
			setOriginal(res.config);
			toast({ title: "Salvo!", description: res.mensagem });
		} catch (e: any) {
			toast({
				title: "Erro ao salvar",
				description: e?.message || "Tente novamente.",
				variant: "destructive",
			});
		} finally {
			setSalvando(false);
		}
	};

	const totalGerenciaveis = new Set(config.regras.flatMap((r) => r.pode_dar)).size;
	const gestoresUsados = config.regras.map((r) => r.cargoID);
	const preview = config.regras.find((r) => r.cargoID === regraPreview);
	const cargosPreview = (preview?.pode_dar || [])
		.map((id) => porId.get(id))
		.filter(Boolean)
		.sort((a, b) => b!.posicao - a!.posicao) as Cargo[];

	if (carregando) {
		return (
			<div className="space-y-6 p-4 md:p-6">
				<PageHeader
					icon={UserCog}
					eyebrow="Membros"
					title="Gerenciar Cargos"
					description="Defina quais cargos podem dar quais cargos pelo /groles."
				/>
				<Carregando />
			</div>
		);
	}

	return (
		<div className={cn("space-y-6 p-4 md:p-6", alterado && "pb-24")}>
			<PageHeader
				icon={UserCog}
				eyebrow="Membros"
				title="Gerenciar Cargos"
				description="Defina quais cargos podem dar quais cargos pelo /groles."
				actions={
					<div className="flex items-center gap-3">
						<StatusPill active={config.ativo} />
						<Switch
							checked={config.ativo}
							onCheckedChange={(v) => atualizar({ ativo: v })}
							aria-label="Ativar gerenciamento de cargos"
						/>
					</div>
				}
			/>

			<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
				<StatTile icon={KeyRound} label="Regras" value={config.regras.length} />
				<StatTile icon={Crown} label="Cargos admin" value={config.cargos_admin.length} />
				<StatTile icon={ShieldCheck} label="Cargos liberados" value={totalGerenciaveis} />
			</div>

			<div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
				<GlassPanel
					icon={UserCog}
					title="Comportamento"
					description="Como o /groles funciona para todo mundo."
					bodyClassName="space-y-3"
				>
					<SettingRow
						label="Remover os próprios cargos"
						description="Qualquer membro pode abrir o /groles para tirar cargos de si mesmo."
					>
						<Switch
							checked={config.permitir_remover_proprios}
							onCheckedChange={(v) => atualizar({ permitir_remover_proprios: v })}
						/>
					</SettingRow>
					<SettingRow
						label="Respeitar hierarquia"
						description="Só permite gerenciar cargos abaixo do cargo mais alto de quem usa."
					>
						<Switch
							checked={config.respeitar_hierarquia}
							onCheckedChange={(v) => atualizar({ respeitar_hierarquia: v })}
						/>
					</SettingRow>
					<Campo caixa label="Canal de logs" ajuda="Registra cada cargo dado ou removido.">
						<Popover open={abrirCanal} onOpenChange={setAbrirCanal}>
							<PopoverTrigger asChild>
								<Button
									variant="outline"
									className="w-full justify-between bg-background font-medium"
								>
									<span className="flex items-center min-w-0 gap-1.5">
										<Hash className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
										<span className="truncate">{canais.find((c) => c.id === config.canal_logs)?.nome || "Nenhum"}</span>
									</span>
									<ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
								</Button>
							</PopoverTrigger>
							<PopoverContent className="w-[--radix-popover-trigger-width] min-w-[256px] p-0" align="start">
								<Command>
									<CommandInput placeholder="Buscar canal..." />
									<CommandList className="max-h-64">
										<CommandEmpty>Nenhum canal.</CommandEmpty>
										<CommandGroup>
											<CommandItem
												value="__nenhum"
												onSelect={() => {
													atualizar({ canal_logs: null });
													setAbrirCanal(false);
												}}
											>
												Nenhum
											</CommandItem>
											{canais.map((c) => (
												<CommandItem
													key={c.id}
													value={`${c.nome} ${c.id}`}
													onSelect={() => {
														atualizar({ canal_logs: c.id });
														setAbrirCanal(false);
													}}
													className="gap-1.5"
												>
													<Hash className="h-3.5 w-3.5 text-muted-foreground" />
													<span className="flex-1 truncate">{c.nome}</span>
													{config.canal_logs === c.id && (
														<Check className="h-4 w-4" />
													)}
												</CommandItem>
											))}
										</CommandGroup>
									</CommandList>
								</Command>
							</PopoverContent>
						</Popover>
					</Campo>
				</GlassPanel>

				<GlassPanel
					icon={Crown}
					title="Cargos administradores"
					description="Podem dar e remover qualquer cargo abaixo do bot."
					bodyClassName="space-y-3"
				>
					<RolePicker
						cargos={cargos}
						selecionados={config.cargos_admin}
						onChange={(ids) => atualizar({ cargos_admin: ids })}
						placeholder="Adicionar cargo administrador"
						paraDar={false}
					/>
					{config.cargos_admin.length === 0 ? (
						<p className="text-sm text-muted-foreground">
							Nenhum cargo administrador. Donos e DEVS sempre têm acesso total.
						</p>
					) : (
						<div className="flex flex-wrap gap-1.5">
							{config.cargos_admin.map((id) => (
								<RoleChip
									key={id}
									cargo={porId.get(id)}
									onRemove={() =>
										atualizar({ cargos_admin: config.cargos_admin.filter((c) => c !== id) })
									}
								/>
							))}
						</div>
					)}
				</GlassPanel>
			</div>

			<Section label="Quem pode dar o quê">
				<div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
					<div className="space-y-4">
						<RolePicker
							cargos={cargos}
							selecionados={[]}
							multiplo={false}
							excluir={gestoresUsados}
							paraDar={false}
							placeholder="Nova regra: escolha o cargo gestor"
							onChange={([id]) => {
								if (!id) return;
								atualizar({
									regras: [...config.regras, { cargoID: id, pode_dar: [], pode_remover: true }],
								});
								setRegraPreview(id);
							}}
						/>

						{config.regras.length === 0 ? (
							<EmptyState
								icon={KeyRound}
								title="Nenhuma regra ainda"
								description="Escolha um cargo gestor acima e depois marque os cargos que ele poderá dar."
							/>
						) : (
							config.regras.map((regra) => {
								const gestor = porId.get(regra.cargoID);
								const ativo = regraPreview === regra.cargoID;
								return (
									<section
										key={regra.cargoID}
										onClick={() => setRegraPreview(regra.cargoID)}
										className={cn(
											"cursor-pointer overflow-hidden border bg-card transition-colors",
											ativo ? "border-primary" : "border-border hover:border-forte",
										)}
									>
										<div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
											<div className="flex min-w-0 items-center gap-2">
												{gestor ? (
													<RoleChip cargo={gestor} className="font-medium" />
												) : (
													<span className="text-sm text-muted-foreground">Cargo apagado</span>
												)}
												<ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
												<span className="text-sm text-muted-foreground">
													pode dar <span className="numero text-foreground">{regra.pode_dar.length}</span> cargo
													{regra.pode_dar.length === 1 ? "" : "s"}
												</span>
											</div>
											<div className="flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
												<label className="flex items-center gap-2 text-xs text-muted-foreground">
													Pode remover
													<Switch
														checked={regra.pode_remover}
														onCheckedChange={(v) =>
															atualizarRegra(regra.cargoID, { pode_remover: v })
														}
													/>
												</label>
												<Button
													variant="ghost"
													size="icon"
													className="h-8 w-8 text-muted-foreground hover:text-destructive"
													onClick={() =>
														atualizar({
															regras: config.regras.filter((r) => r.cargoID !== regra.cargoID),
														})
													}
													aria-label="Apagar regra"
												>
													<Trash2 className="h-4 w-4" />
												</Button>
											</div>
										</div>
										<div className="space-y-3 p-4" onClick={(e) => e.stopPropagation()}>
											{regra.pode_dar.length > 0 && (
												<div className="flex flex-wrap gap-1.5">
													{regra.pode_dar.map((id) => (
														<RoleChip
															key={id}
															cargo={porId.get(id)}
															onRemove={() =>
																atualizarRegra(regra.cargoID, {
																	pode_dar: regra.pode_dar.filter((c) => c !== id),
																})
															}
														/>
													))}
												</div>
											)}
											{regra.pode_dar.some((id) => {
												const c = porId.get(id);
												return c && c.acimaDoBot;
											}) && (
												<p className="border border-forte bg-background px-3 py-2 text-xs">
													Alguns cargos estão acima do cargo do bot. O bot só
													consegue dá-los depois que você subir o cargo dele na hierarquia do servidor.
												</p>
											)}
											<RolePicker
												cargos={cargos}
												selecionados={regra.pode_dar}
												onChange={(ids) => atualizarRegra(regra.cargoID, { pode_dar: ids })}
												placeholder="Escolher cargos que este gestor pode dar"
											/>
										</div>
									</section>
								);
							})
						)}
					</div>

					<div className="space-y-3 xl:sticky xl:top-4 xl:self-start">
						<GlassPanel
							icon={Users}
							title="Pré-visualização"
							description={
								preview
									? `Como o /groles aparece para @${porId.get(preview.cargoID)?.nome ?? "cargo"}`
									: "Clique numa regra para ver como fica no Discord."
							}
							bodyClassName="p-3"
						>
							<PreviewDiscord
								gestor={preview ? porId.get(preview.cargoID) : undefined}
								cargos={cargosPreview}
								podeRemover={!!preview?.pode_remover}
							/>
						</GlassPanel>
						{original.importado_protecao && (
							<p className="px-1 text-xs text-muted-foreground">
								As regras iniciais foram importadas da Proteção de Cargos. A partir de agora o /groles usa
								só esta página.
							</p>
						)}
					</div>
				</div>
			</Section>

			<UnsavedChangesAlert
				show={alterado}
				loading={salvando}
				onSave={salvar}
				onDiscard={() => setConfig(original)}
			/>
		</div>
	);
}
