const router = require("express").Router();
const client = require("../../index");
const { AuditLogEvent, ChannelType, MessageFlags, PermissionFlagsBits } = require("discord.js");
const { tempocall, tempocallconfig, tempocallperiodo } = require("../../database/models/tempocall");
const { ticketconfig, tickets } = require("../../database/models/tickets");
const { tellonymconfig, tells } = require("../../database/models/tellonym");
const { migrecconfig, migracoes } = require("../../database/models/migrec");
const { primeiradamaconfig } = require("../../database/models/primeiradama");
const { unmuteconfig } = require("../../database/models/unmute");
const cacheBot = require("../../utils/cache");
const V2 = require("../../utils/mensagensV2");
const { fuso } = require("../../utils/configBot");
const { canaisDe, erro400, idOuVazio, inteiro, texto, tratar } = require("../utilRotas");
const sistemas = require("../sistemas");
const historico = require("../../utils/historicoServidor");
const { estaTrancado, trancar, destrancar } = require("../../utils/trancarCanal");

historico.iniciar(client);

const CACHE_MS = 20 * 1000;
const CACHE_ONLINE_MS = 60 * 1000;
const HORA_MS = 60 * 60 * 1000;
const cache = {
	base: null,
	sistemas: null,
	atividade: null,
	operacao: null,
	online: null,
	ranking: null,
};

function emCache(chave, ttl = CACHE_MS) {
	const item = cache[chave];
	return item && Date.now() - item.em < ttl ? item.valor : undefined;
}

function guardar(chave, valor) {
	cache[chave] = { em: Date.now(), valor };
	return valor;
}

function podeVer(acesso, perm) {
	return !!acesso && (acesso.dono || acesso.permissoes.includes(perm));
}

function estadoDoCanal(guild, c) {
	const canal = guild.channels.cache.get(c.id);
	return { ...c, trancado: estaTrancado(canal), lento: canal.rateLimitPerUser || 0 };
}

async function contarOnline(guild) {
	const salvo = emCache("online", CACHE_ONLINE_MS);
	if (salvo !== undefined) return salvo;
	try {
		const atualizado = await guild.fetch();
		return guardar("online", atualizado.approximatePresenceCount ?? null);
	} catch {
		return guardar("online", null);
	}
}

async function montarBase(guild) {
	const salvo = emCache("base");
	if (salvo) return salvo;

	const canais = guild.channels.cache;
	const contarTipo = (...tipos) => canais.filter((c) => tipos.includes(c.type)).size;
	const emCall = guild.voiceStates.cache.filter(
		(v) => v.channelId && !v.member?.user.bot
	).size;

	const uptimeMs = client.uptime || 0;
	const memoria = process.memoryUsage();

	return guardar("base", {
		servidor: {
			id: guild.id,
			nome: guild.name,
			icone: guild.iconURL({ size: 256 }),
			banner: guild.bannerURL({ size: 1024 }),
			criadoEm: guild.createdTimestamp,
			membros: guild.memberCount,
			emCall,
			canais: {
				total: canais.filter((c) => c.type !== ChannelType.GuildCategory && !c.isThread()).size,
				texto: contarTipo(ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum),
				voz: contarTipo(ChannelType.GuildVoice, ChannelType.GuildStageVoice),
				categorias: contarTipo(ChannelType.GuildCategory),
			},
			cargos: guild.roles.cache.size - 1,
			emojis: guild.emojis.cache.size,
			boosts: guild.premiumSubscriptionCount || 0,
			nivelBoost: guild.premiumTier || 0,
		},
		bot: {
			nome: client.user?.username || "Konteiner",
			avatar: client.user?.displayAvatarURL({ size: 128 }) || null,
			pronto: client.isReady(),
			ping: client.ws.ping,
			uptimeMs,
			prontoDesde: client.readyAt ? client.readyAt.toISOString() : null,
			memoriaMb: Math.round(memoria.rss / 1024 / 1024),
			servidores: client.guilds.cache.size,
		},
	});
}

const DIAS = 14;
const ultimosDias = () => Array.from({ length: DIAS }, (_, i) => new Date(Date.now() - (DIAS - 1 - i) * 86_400_000).toLocaleDateString("en-CA", { timeZone: fuso() }));

async function montarOperacao(guildID) {
	const salvo = emCache("operacao");
	if (salvo) return salvo;
	const dias = ultimosDias();
	const [abertos, semAtendente, porDia, tellsPendentes, denunciados, migPendentes, calls] = await Promise.all([
		tickets.countDocuments({ guildID, status: "aberto" }),
		tickets.countDocuments({ guildID, status: "aberto", assumidoPor: null }),
		tickets.aggregate([
			{ $match: { guildID, abertoEm: { $gte: new Date(Date.now() - (DIAS + 1) * 86_400_000) } } },
			{ $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$abertoEm", timezone: fuso() } }, total: { $sum: 1 } } },
		]),
		tells.countDocuments({ guildID, status: "pendente", removido: { $ne: true } }),
		tells.countDocuments({ guildID, "denuncias.0": { $exists: true }, removido: { $ne: true } }),
		migracoes.countDocuments({ guildID, status: "pendente" }),
		tempocallperiodo.aggregate([{ $match: { guildID, periodo: { $in: dias.map((d) => `dia:${d}`) } } }, { $group: { _id: "$periodo", tempo: { $sum: "$tempo" } } }]),
	]);
	const mapaTickets = new Map(porDia.map((d) => [d._id, d.total]));
	const mapaCalls = new Map(calls.map((d) => [d._id, d.tempo]));
	return guardar("operacao", {
		tickets: { abertos, sem_atendente: semAtendente, por_dia: dias.map((dia) => ({ dia, tickets: mapaTickets.get(dia) || 0 })) },
		tempocall: { por_dia: dias.map((dia) => ({ dia, horas: Math.round(((mapaCalls.get(`dia:${dia}`) || 0) / 3_600_000) * 10) / 10 })) },
		pendencias: [
			{ perm: "tickets", total: semAtendente, um: "ticket sem atendente", varios: "tickets sem atendente", href: "/dashboard/outros/tickets" },
			{ perm: "tellonym", total: tellsPendentes, um: "tell para aprovar", varios: "tells para aprovar", href: "/dashboard/social/tellonym" },
			{ perm: "tellonym", total: denunciados, um: "tell denunciado", varios: "tells denunciados", href: "/dashboard/social/tellonym" },
			{ perm: "migracao", total: migPendentes, um: "migração para aprovar", varios: "migrações para aprovar", href: "/dashboard/staff/migracao" },
		],
	});
}

const montarSistemas = async (guild) => emCache("sistemas") || guardar("sistemas", await sistemas.listar(guild));

const ACOES_AUDITORIA = {
	[AuditLogEvent.MemberBanAdd]: { titulo: "Membro banido", tom: "destructive" },
	[AuditLogEvent.MemberBanRemove]: { titulo: "Banimento removido", tom: "primary" },
	[AuditLogEvent.MemberKick]: { titulo: "Membro expulso", tom: "destructive" },
	[AuditLogEvent.MemberPrune]: { titulo: "Limpeza de membros", tom: "amber" },
	[AuditLogEvent.MemberUpdate]: { titulo: "Membro atualizado", tom: "muted" },
	[AuditLogEvent.MemberRoleUpdate]: { titulo: "Cargos de membro alterados", tom: "muted" },
	[AuditLogEvent.MemberMove]: { titulo: "Membro movido de call", tom: "muted" },
	[AuditLogEvent.MemberDisconnect]: { titulo: "Membro desconectado da call", tom: "amber" },
	[AuditLogEvent.BotAdd]: { titulo: "Bot adicionado", tom: "amber" },
	[AuditLogEvent.ChannelCreate]: { titulo: "Canal criado", tom: "primary" },
	[AuditLogEvent.ChannelUpdate]: { titulo: "Canal atualizado", tom: "muted" },
	[AuditLogEvent.ChannelDelete]: { titulo: "Canal apagado", tom: "destructive" },
	[AuditLogEvent.ChannelOverwriteUpdate]: { titulo: "Permissões de canal alteradas", tom: "muted" },
	[AuditLogEvent.RoleCreate]: { titulo: "Cargo criado", tom: "primary" },
	[AuditLogEvent.RoleUpdate]: { titulo: "Cargo atualizado", tom: "muted" },
	[AuditLogEvent.RoleDelete]: { titulo: "Cargo apagado", tom: "destructive" },
	[AuditLogEvent.GuildUpdate]: { titulo: "Servidor atualizado", tom: "amber" },
	[AuditLogEvent.MessageDelete]: { titulo: "Mensagem apagada", tom: "muted" },
	[AuditLogEvent.MessageBulkDelete]: { titulo: "Mensagens apagadas em massa", tom: "amber" },
	[AuditLogEvent.MessagePin]: { titulo: "Mensagem fixada", tom: "muted" },
	[AuditLogEvent.EmojiCreate]: { titulo: "Emoji adicionado", tom: "primary" },
	[AuditLogEvent.EmojiDelete]: { titulo: "Emoji removido", tom: "muted" },
	[AuditLogEvent.WebhookCreate]: { titulo: "Webhook criado", tom: "amber" },
	[AuditLogEvent.WebhookDelete]: { titulo: "Webhook apagado", tom: "muted" },
	[AuditLogEvent.InviteCreate]: { titulo: "Convite criado", tom: "muted" },
	[AuditLogEvent.AutoModerationBlockMessage]: { titulo: "AutoMod bloqueou mensagem", tom: "amber" },
};

function nomeAlvo(entrada) {
	const alvo = entrada.target;
	if (!alvo) return null;
	if (alvo.username) return `@${alvo.globalName || alvo.username}`;
	if (alvo.name) return entrada.targetType === "Channel" ? `#${alvo.name}` : alvo.name;
	return null;
}

async function montarAtividade(guild) {
	const salvo = emCache("atividade");
	if (salvo) return salvo;
	try {
		const logs = await guild.fetchAuditLogs({ limit: 100 });
		const entradas = [...logs.entries.values()];

		const itens = entradas.slice(0, 15).map((e) => {
			const info = ACOES_AUDITORIA[e.action] || { titulo: "Ação no servidor", tom: "muted" };
			return {
				id: e.id,
				titulo: info.titulo,
				tom: info.tom,
				alvo: nomeAlvo(e),
				autor: e.executor
					? {
							nome: e.executor.globalName || e.executor.username,
							avatar: e.executor.displayAvatarURL({ size: 64 }),
							bot: !!e.executor.bot,
						}
					: null,
				motivo: e.reason || null,
				data: e.createdTimestamp,
			};
		});

		const horaAtual = Math.floor(Date.now() / HORA_MS) * HORA_MS;
		const porHora = Array.from({ length: 24 }, (_, i) => ({
			t: horaAtual - (23 - i) * HORA_MS,
			acoes: 0,
		}));
		for (const e of entradas) {
			const idx = 23 - Math.floor((horaAtual - Math.floor(e.createdTimestamp / HORA_MS) * HORA_MS) / HORA_MS);
			if (idx >= 0 && idx < 24) porHora[idx].acoes += 1;
		}

		const contagem = new Map();
		for (const e of entradas) {
			const titulo = ACOES_AUDITORIA[e.action]?.titulo || "Outras ações";
			contagem.set(titulo, (contagem.get(titulo) || 0) + 1);
		}
		const porTipo = [...contagem.entries()]
			.sort((a, b) => b[1] - a[1])
			.slice(0, 6)
			.map(([tipo, total]) => ({ tipo, total }));

		return guardar("atividade", {
			disponivel: true,
			itens,
			porHora,
			porTipo,
			analisadas: entradas.length,
		});
	} catch (error) {
		console.error("[DASHBOARD RESUMO] Erro ao ler registro de auditoria:", error.message);
		return guardar("atividade", { disponivel: false, itens: [], porHora: [], porTipo: [], analisadas: 0 });
	}
}

async function montarRanking(guild) {
	const salvo = emCache("ranking");
	if (salvo) return salvo;
	const top = await tempocall
		.find({ guildID: guild.id, tempo_total_call: { $gt: 0 } })
		.sort({ tempo_total_call: -1 })
		.limit(5)
		.select("userID tempo_total_call call_atual.callID")
		.lean();
	const lista = await Promise.all(
		top.map(async (u) => {
			const membro =
				guild.members.cache.get(u.userID) ||
				(await guild.members.fetch(u.userID).catch(() => null));
			return {
				id: u.userID,
				nome: membro?.displayName || "Usuário desconhecido",
				avatar: membro?.displayAvatarURL({ size: 64 }) || null,
				tempoMs: u.tempo_total_call || 0,
				emCall: !!u.call_atual?.callID,
			};
		})
	);
	return guardar("ranking", lista);
}

router.get("/api/dashboard/resumo", forceAuth, async (req, res) => {
	try {
		if (!client?.isReady?.()) {
			return res.status(503).json({ success: false, message: "Bot não está conectado" });
		}
		const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!guild) {
			return res.status(404).json({ success: false, message: "Servidor não encontrado." });
		}

		const acesso = req.rbac;
		const verLogs = podeVer(acesso, "logs");
		const verRanking = podeVer(acesso, "tempocall");
		const pode = (perm) => podeVer(acesso, perm);
		const [base, online, lista, operacao, atividade, ranking] = await Promise.all([
			montarBase(guild),
			contarOnline(guild),
			montarSistemas(guild),
			montarOperacao(guild.id),
			verLogs ? montarAtividade(guild) : null,
			verRanking ? montarRanking(guild).catch(() => []) : null,
		]);

		const visiveis = lista
			.filter((s) => s.perm.some(pode))
			.map(({ perm: _p, editar, alternavel, ...s }) => ({ ...s, alternavel: alternavel && pode(editar) }));
		const acoes = {
			canais: pode("ferramentas"),
			limpar: pode("ferramentas"),
			aviso: pode("mensagens"),
			paineis: ["tickets", "tellonym", "primeiradama", "migracao", "tempocall", "unmute"].some(pode),
		};

		res.json({
			success: true,
			data: {
				geradoEm: Date.now(),
				servidor: { ...base.servidor, online },
				bot: base.bot,
				sistemas: visiveis,
				pendencias: operacao.pendencias.filter((p) => p.total > 0 && pode(p.perm)).map(({ perm: _p, um, varios, ...p }) => ({ ...p, texto: p.total === 1 ? um : varios })),
				tickets: pode("tickets") ? operacao.tickets : null,
				tempocall: verRanking ? operacao.tempocall : null,
				acoes: {
					...acoes,
					lista_canais: acoes.canais || acoes.aviso ? canaisDe(guild, [ChannelType.GuildText, ChannelType.GuildAnnouncement]).map((c) => estadoDoCanal(guild, c)) : [],
				},
				atividade: verLogs ? atividade : null,
				rankingCall: verRanking ? ranking : null,
			},
		});
	} catch (error) {
		console.error("[DASHBOARD RESUMO] Erro ao montar resumo:", error);
		res.status(500).json({ success: false, message: "Erro ao montar o resumo do painel" });
	}
});

router.get("/api/dashboard/historico", forceAuth, async (req, res) => {
	try {
		const periodo = historico.PERIODOS[req.query.periodo] ? req.query.periodo : "24h";
		const serie = await historico.obterSerie(process.env.ID_SERVIDOR, periodo);
		res.json({ success: true, data: { periodo, serie } });
	} catch (error) {
		console.error("[DASHBOARD HISTÓRICO] Erro ao montar série:", error);
		res.status(500).json({ success: false, message: "Erro ao carregar o histórico" });
	}
});

const acaoRapida = (caminho, permissao, fn) =>
	router.post(
		`/api/dashboard/acoes/${caminho}`,
		forceAuth,
		tratar("AÇÕES RÁPIDAS", async (req, res, guild) => {
			const pode = (perm) => podeVer(req.rbac, perm);
			if (permissao && !pode(permissao)) throw erro400("Você não tem permissão para esta ação.", 403);
			const r = await fn(req.body || {}, guild, req, pode);
			cache.sistemas = null;
			cache.operacao = null;
			res.json({ sucesso: true, ...r });
		})
	);
const canalDeTexto = (guild, id, permissoes, nomes) => {
	const canal = guild.channels.cache.get(idOuVazio(id));
	if (![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(canal?.type)) throw erro400("Escolha um canal de texto.");
	if (!canal.permissionsFor(guild.members.me)?.has(permissoes)) throw erro400(`O bot precisa de ${nomes} em #${canal.name}.`);
	return canal;
};
const quem = (req) => `Dashboard: ${req.user?.global_name || req.user?.nome || req.user?.id}`.slice(0, 400);

acaoRapida("sistema", null, async (b, guild, req, pode) => {
	const alvo = sistemas.SISTEMAS.find((s) => s.id === b.id);
	if (!alvo) throw erro400("Sistema não encontrado.", 404);
	if (!pode(alvo.editar || alvo.perm[0])) throw erro400("Você não tem permissão para esta ação.", 403);
	await sistemas.alternar(guild, alvo.id, !!b.ativo).catch((e) => {
		throw erro400(e.message);
	});
	return { mensagem: `${alvo.nome} ${b.ativo ? "ligado(a)" : "desligado(a)"}` };
});

acaoRapida("canal", "ferramentas", async (b, guild, req) => {
	const canal = canalDeTexto(guild, b.canal, [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageRoles], "Gerenciar canais e Gerenciar permissões");
	if (b.acao === "lento") {
		const segundos = inteiro(b.segundos, 0, 0, 21600);
		await canal.setRateLimitPerUser(segundos, quem(req));
		return { mensagem: segundos ? `Modo lento ligado em #${canal.name}` : `Modo lento desligado em #${canal.name}` };
	}
	if (!["trancar", "destrancar"].includes(b.acao)) throw erro400("Ação inválida.");
	const fechar = b.acao === "trancar";
	await (fechar ? trancar : destrancar)(canal, quem(req));
	return { mensagem: `#${canal.name} ${fechar ? "trancado" : "destrancado"}` };
});

acaoRapida("limpar", "ferramentas", async (b, guild) => {
	const canal = canalDeTexto(guild, b.canal, [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ReadMessageHistory], "Gerenciar mensagens e Ver histórico");
	const apagadas = await canal.bulkDelete(inteiro(b.quantidade, 50, 1, 100), true);
	return { mensagem: apagadas.size ? `${apagadas.size} mensagem(ns) apagada(s) em #${canal.name}` : "Nada para apagar: o Discord não deixa apagar em massa mensagens com mais de 14 dias." };
});

acaoRapida("aviso", "mensagens", async (b, guild) => {
	const canal = canalDeTexto(guild, b.canal, [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages], "Enviar mensagens");
	const titulo = texto(b.titulo, 100).trim();
	const corpo = texto(b.texto, 3000).trim();
	if (!corpo) throw erro400("Escreva o aviso.");
	const msg = await canal.send({
		components: [{ type: 17, accent_color: V2.hexToInt(await cacheBot.getEmbedColor()), components: [V2.montar.T(titulo ? `## ${titulo}\n${corpo}` : corpo)] }],
		flags: MessageFlags.IsComponentsV2,
		allowedMentions: { parse: [] },
	});
	return { mensagem: `Aviso enviado em #${canal.name}`, link: msg.url };
});

const PAINEIS = [
	{ perm: "tickets", nome: "Tickets", modelo: ticketconfig, publicado: (c) => c.painel?.message_id, publicar: (g) => require("../../eventos/eventosTickets").publicarPainel(g) },
	{ perm: "tickets", nome: "Ranking da equipe", modelo: ticketconfig, publicado: (c) => c.ranking?.message_id, publicar: (g) => require("../../eventos/eventosTickets").publicarRanking(g) },
	{ perm: "tellonym", nome: "Tellonym", modelo: tellonymconfig, publicado: (c) => c.painel?.message_id, publicar: (g) => require("../../eventos/eventosTellonym").publicarPainel(g) },
	{ perm: "primeiradama", nome: "Primeira Dama", modelo: primeiradamaconfig, publicado: (c) => c.painel?.message_id, publicar: (g) => require("../../eventos/eventosPrimeiraDama").publicar(g) },
	{ perm: "migracao", nome: "Mig & Rec", modelo: migrecconfig, publicado: (c) => (c.migracao?.ativo || c.recrutamento?.ativo) && ["junto", "migracao", "recrutamento"].some((k) => c.painel?.[k]?.message_id), publicar: (g) => require("../../eventos/eventosMigRec").publicarPaineis(g) },
	{ perm: "tempocall", nome: "Ranking de call", modelo: tempocallconfig, publicado: (c) => c.rankingMessageId, publicar: (g) => require("../../eventos/eventosTempocall").publicarRanking(g) },
	{ perm: "unmute", nome: "Unmute", modelo: unmuteconfig, publicado: (c) => c.painel?.message_id, publicar: (g) => require("../../eventos/eventosUnmute").publicar(g) },
];
acaoRapida("paineis", null, async (b, guild, req, pode) => {
	const meus = PAINEIS.filter((p) => pode(p.perm));
	if (!meus.length) throw erro400("Você não tem permissão para esta ação.", 403);
	const feitos = [];
	const falhas = [];
	for (const p of meus) {
		const cfg = await p.modelo.findOne({ guildID: guild.id }).lean();
		if (!cfg || !p.publicado(cfg)) continue;
		await p.publicar(guild).then(
			() => feitos.push(p.nome),
			(e) => falhas.push(`${p.nome}: ${e.message}`)
		);
	}
	if (falhas.length) throw erro400(`${feitos.length ? `Atualizados: ${feitos.join(", ")}. ` : ""}Com erro: ${falhas.join("; ")}`);
	return { mensagem: feitos.length ? `Painéis atualizados: ${feitos.join(", ")}` : "Nenhum painel publicado ainda." };
});

module.exports = router;
