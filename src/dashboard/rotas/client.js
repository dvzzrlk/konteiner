const router = require("express").Router();
const { ApplicationCommandOptionType } = require("discord.js");
const client = require("../../index");
const BotModel = require("../../database/models/bot");
const multer = require("multer");
const { aplicarConfig, aplicarStatus, definirConfig } = require("../../utils/configBot");
const upload = multer({
	storage: multer.memoryStorage(),
	limits: {
		fileSize: 5 * 1024 * 1024,
	},
	fileFilter: (req, file, cb) => {
		if (file.mimetype.startsWith("image/")) {
			cb(null, true);
		} else {
			cb(new Error("Apenas arquivos de imagem são permitidos"), false);
		}
	},
});
const { listarComandos, obterModos } = require("../rbac/comandos");

const usoDoComando = (nome, opcoes = []) => {
	const partes = opcoes.map((o) => {
		if (o.type === ApplicationCommandOptionType.Subcommand) return o.name;
		return o.required ? `<${o.name}>` : `[${o.name}]`;
	});
	const temSub = opcoes.some((o) => o.type === ApplicationCommandOptionType.Subcommand);
	return `${nome} ${partes.join(temSub ? " | " : " ")}`.trim();
};
router.use("/api/bot/config", require("express").json({ limit: "5mb" }));
router.use(
	"/api/bot/update-discord",
	require("express").json({ limit: "5mb" })
);
router.get("/api/bot/info", async (req, res) => {
	try {
		if (!client || !client.user) {
			return res.status(503).json({
				success: false,
				message: "Bot não está conectado",
			});
		}
		const uptimeMs = client.uptime;
		const days = Math.floor(uptimeMs / (1000 * 60 * 60 * 24));
		const hours = Math.floor(
			(uptimeMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)
		);
		const minutes = Math.floor((uptimeMs % (1000 * 60 * 60)) / (1000 * 60));
		const uptime = `${days}d ${hours}h ${minutes}m`;
		const botInfo = {
			id: client.user.id,
			username: client.user.username,
			tag: client.user.tag,
			avatar: client.user.avatar
				? client.user.displayAvatarURL({ dynamic: true, size: 512 })
				: null,
			status: client.presence?.status || "online",
			activities: client.user.presence?.activities || [],
			guilds: client.guilds.cache.size,
			users: client.guilds.cache.reduce(
				(acc, guild) => acc + guild.memberCount,
				0
			),
			channels: client.channels.cache.size,
			ping: client.ws.ping,
			uptime: uptime,
			uptimeMs: uptimeMs,
			version: require("../../../package.json").version || "2.1.0",
			nodeVersion: process.version,
			discordJsVersion: require("discord.js").version,
			createdAt: client.user.createdAt.toISOString(),
			readyAt: client.readyAt ? client.readyAt.toISOString() : null,
			prefix: process.env.PREFIX || "!",
			ready: client.isReady(),
			memoryUsage: {
				rss: Math.round(process.memoryUsage().rss / 1024 / 1024),
				heapUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
				heapTotal: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
			},
		};
		res.json({
			success: true,
			data: botInfo,
		});
	} catch (error) {
		console.error("Erro ao obter informações do bot:", error);
		res.status(500).json({
			success: false,
			message: "Erro interno do servidor",
			error: error.message,
		});
	}
});
router.get("/api/bot/config", async (req, res) => {
	try {
		if (!client || !client.user) {
			return res.status(503).json({
				success: false,
				message: "Bot não está conectado",
			});
		}
		const botConfig = await BotModel.obterConfig(client.user.id);
		const botName =
			botConfig.nome === client.user.username
				? client.user.username
				: botConfig.nome;
		res.json({
			success: true,
			data: {
				botName: botName || client.user.username,
				botAvatar: botConfig.avatar,
				botId: botConfig.botId,
				prefix: botConfig.prefixo,
				language: botConfig.idioma,
				timezone: botConfig.fuso_horario,
				statusType: botConfig.status_tipo,
				statusMessages: botConfig.status_mensagens || [
					"Gerenciando seu servidor Discord",
				],
				botDescription: botConfig.descricao,
				deleteUserMessage: botConfig.deletar_mensagem_usuario,
				allowSlashCommands: botConfig.permitir_slash_commands,
				embedColor: botConfig.cor_embed || "#FFFFFF",
			},
		});
	} catch (error) {
		console.error("Erro ao obter configurações do bot:", error);
		res.json({
			success: true,
			data: {
				botName: client.user.username,
				botAvatar: client.user.avatar
					? client.user.displayAvatarURL({ dynamic: true, size: 512 })
					: "",
				botId: client.user.id,
				prefix: "!",
				language: "pt-BR",
				timezone: "America/Sao_Paulo",
				statusType: "playing",
				statusMessages: ["Gerenciando seu servidor Discord"],
				botDescription:
					"Um bot avançado para gerenciamento de servidores Discord",
				deleteUserMessage: true,
				allowSlashCommands: true,
				embedColor: "#FFFFFF",
			},
		});
	}
});
router.put("/api/bot/config", upload.single("avatar"), async (req, res) => {
	try {
		console.log("Recebendo requisição PUT /api/bot/config");
		console.log("Body:", req.body);
		console.log("File:", req.file ? "Arquivo presente" : "Nenhum arquivo");
		if (!client || !client.user) {
			return res.status(503).json({
				success: false,
				message: "Bot não está conectado",
			});
		}
		const {
			botName,
			prefix,
			language,
			timezone,
			statusType,
			statusMessages,
			botDescription,
			deleteUserMessage,
			allowSlashCommands,
			embedColor,
		} = req.body;
		const finalBotName = botName || client.user.username;
		console.log("Nome final do bot:", finalBotName);
		console.log("Nome atual do client:", client.user.username);
		if (!finalBotName || finalBotName.trim().length === 0) {
			return res.status(400).json({
				success: false,
				message: "Nome do bot é obrigatório",
			});
		}
		if (!prefix || prefix.trim().length === 0) {
			return res.status(400).json({
				success: false,
				message: "Prefixo é obrigatório",
			});
		}
		const validColor =
			embedColor && /^#[0-9A-F]{6}$/i.test(embedColor) ? embedColor : "#FFFFFF";
		let parsedStatusMessages;
		try {
			parsedStatusMessages =
				typeof statusMessages === "string"
					? JSON.parse(statusMessages)
					: statusMessages;
		} catch (e) {
			parsedStatusMessages = ["Gerenciando seu servidor Discord"];
		}
		if (!parsedStatusMessages || parsedStatusMessages.length === 0) {
			return res.status(400).json({
				success: false,
				message: "Pelo menos uma mensagem de status é obrigatória",
			});
		}
		const botConfig = await BotModel.obterConfig(client.user.id);
		let avatarData = botConfig.avatar;
		if (req.file) {
			console.log("Processando arquivo de avatar...");
			avatarData = `data:${req.file.mimetype};base64,${req.file.buffer.toString(
				"base64"
			)}`;
			console.log("Avatar convertido para base64");
		}
		const configData = {
			nome: finalBotName.trim(),
			avatar: avatarData,
			prefixo: prefix.trim(),
			idioma: language,
			fuso_horario: timezone,
			status_tipo: statusType,
			status_mensagens: parsedStatusMessages.filter(
				(msg) => msg.trim && msg.trim().length > 0
			),
			descricao: botDescription?.trim() || "",
			deletar_mensagem_usuario: deleteUserMessage === "true",
			permitir_slash_commands: allowSlashCommands === "true",
			cor_embed: validColor,
		};
		console.log("Dados para atualizar:", configData);
		await botConfig.atualizarConfig(configData);
		definirConfig(configData);

		if (validColor) {
			const cacheManager = require("../../utils/cache");
			cacheManager.setEmbedColor(validColor);
			console.log("[CACHE] Cache de cor da embed atualizado:", validColor);
		}

		try {
			if (finalBotName.trim() !== client.user.username) {
				console.log("Atualizando username no Discord...");
				await client.user.setUsername(finalBotName.trim());
				console.log("Username atualizado com sucesso");
			}
			if (req.file) {
				console.log("Atualizando avatar no Discord...");
				await client.user.setAvatar(req.file.buffer);
				console.log("Avatar atualizado com sucesso");
			}
			console.log("Atualizando status do bot...");
			aplicarStatus(client, configData);
			console.log("Status atualizado com sucesso");
		} catch (discordError) {
			console.warn("Erro ao aplicar mudanças no Discord:", discordError);
		}
		await new Promise((resolve) => setTimeout(resolve, 2000));
		const updatedConfig = await BotModel.obterConfig(client.user.id);
		const responseData = {
			botName: client.user.username,
			botAvatar: client.user.avatar
				? client.user.displayAvatarURL({ dynamic: true, size: 512 })
				: updatedConfig.avatar,
			botId: updatedConfig.botId,
			prefix: updatedConfig.prefixo,
			language: updatedConfig.idioma,
			timezone: updatedConfig.fuso_horario,
			statusType: updatedConfig.status_tipo,
			statusMessages: updatedConfig.status_mensagens,
			botDescription: updatedConfig.descricao,
			deleteUserMessage: updatedConfig.deletar_mensagem_usuario,
			allowSlashCommands: updatedConfig.permitir_slash_commands,
			embedColor: updatedConfig.cor_embed,
		};
		console.log("Dados de resposta:", responseData);
		res.json({
			success: true,
			message: "Configurações salvas e aplicadas com sucesso",
			data: responseData,
		});
	} catch (error) {
		console.error("Erro ao salvar configurações do bot:", error);
		if (error.code === "LIMIT_FILE_SIZE") {
			return res.status(413).json({
				success: false,
				message: "Arquivo muito grande. Máximo de 5MB permitido.",
			});
		}
		if (error.code === 50035) {
			return res.status(400).json({
				success: false,
				message: "Dados inválidos fornecidos ao Discord",
			});
		} else if (error.code === 30002) {
			return res.status(429).json({
				success: false,
				message:
					"Você está alterando o nome muito rapidamente. Tente novamente em alguns minutos.",
			});
		}
		res.status(500).json({
			success: false,
			message: "Erro interno do servidor",
			error: error.message,
		});
	}
});
router.post("/api/bot/config/reset", async (req, res) => {
	try {
		if (!client || !client.user) {
			return res.status(503).json({
				success: false,
				message: "Bot não está conectado",
			});
		}
		const botConfig = await BotModel.obterConfig(client.user.id);
		await botConfig.atualizarConfig({
			nome: "Konteiner",
			avatar: "",
			prefixo: "!",
			idioma: "pt-BR",
			fuso_horario: "America/Sao_Paulo",
			status_tipo: "playing",
			status_mensagens: ["Gerenciando seu servidor Discord"],
			descricao: "Um bot avançado para gerenciamento de servidores Discord",
			deletar_mensagem_usuario: true,
			permitir_slash_commands: true,
			cor_embed: "#FFFFFF",
		});

		aplicarConfig(client, botConfig);

		const cacheManager = require("../../utils/cache");
		cacheManager.setEmbedColor("#FFFFFF");
		console.log("[CACHE] Cache de cor da embed resetado para padrão");

		res.json({
			success: true,
			message: "Configurações resetadas com sucesso",
			data: {
				botName: botConfig.nome,
				botAvatar: botConfig.avatar,
				botId: botConfig.botId,
				prefix: botConfig.prefixo,
				language: botConfig.idioma,
				timezone: botConfig.fuso_horario,
				statusType: botConfig.status_tipo,
				statusMessages: botConfig.status_mensagens,
				botDescription: botConfig.descricao,
				deleteUserMessage: botConfig.deletar_mensagem_usuario,
				allowSlashCommands: botConfig.permitir_slash_commands,
				embedColor: botConfig.cor_embed,
			},
		});
	} catch (error) {
		console.error("Erro ao resetar configurações:", error);
		res.status(500).json({
			success: false,
			message: "Erro interno do servidor",
			error: error.message,
		});
	}
});
router.put(
	"/api/bot/update-discord",
	upload.single("avatar"),
	async (req, res) => {
		try {
			console.log("Recebendo requisição PUT /api/bot/update-discord");
			console.log("Body:", req.body);
			console.log("File:", req.file ? "Arquivo presente" : "Nenhum arquivo");
			if (!client || !client.user) {
				return res.status(503).json({
					success: false,
					message: "Bot não está conectado",
				});
			}
			const { username } = req.body;
			let hasUpdates = false;
			console.log("Username recebido:", username);
			console.log("Username atual do bot:", client.user.username);
			if (username) {
				if (username.length < 2 || username.length > 32) {
					return res.status(400).json({
						success: false,
						message: "Nome deve ter entre 2 e 32 caracteres",
					});
				}
				const invalidChars = /[<>@#:]/;
				if (invalidChars.test(username)) {
					return res.status(400).json({
						success: false,
						message: "Nome não pode conter os caracteres: < > @ # :",
					});
				}
				if (username.trim() !== username) {
					return res.status(400).json({
						success: false,
						message: "Nome não pode começar ou terminar com espaços",
					});
				}
				if (username.trim() !== client.user.username) {
					console.log("Atualizando username...");
					await client.user.setUsername(username.trim());
					hasUpdates = true;
				}
			}
			if (req.file) {
				console.log("Atualizando avatar...");
				await client.user.setAvatar(req.file.buffer);
				hasUpdates = true;
			}
			if (!hasUpdates) {
				return res.status(400).json({
					success: false,
					message: "Nenhum dado para atualizar",
				});
			}
			console.log("Bot atualizado no Discord com sucesso");
			await new Promise((resolve) => setTimeout(resolve, 2000));
			res.json({
				success: true,
				message: "Bot atualizado no Discord com sucesso",
				data: {
					username: client.user.username,
					avatar: client.user.avatar
						? client.user.displayAvatarURL({ dynamic: true, size: 512 })
						: null,
					id: client.user.id,
				},
			});
		} catch (error) {
			console.error("Erro ao atualizar bot no Discord:", error);
			let errorMessage = "Erro interno do servidor";
			if (error.code === "LIMIT_FILE_SIZE") {
				errorMessage = "Avatar muito grande. Máximo de 5MB permitido.";
			} else if (error.code === 50035) {
				errorMessage = "Dados inválidos fornecidos";
			} else if (error.code === 50013) {
				errorMessage = "Permissão insuficiente";
			} else if (error.code === 30002) {
				errorMessage =
					"Você está alterando o nome muito rapidamente. Tente novamente em alguns minutos.";
			} else if (error.message) {
				errorMessage = error.message;
			}
			res.status(500).json({
				success: false,
				message: errorMessage,
				error: error.code || error.message,
			});
		}
	}
);
router.get("/api/bot/comandos", async (_req, res) => {
	try {
		const modos = await obterModos();
		const comandos = listarComandos(client)
			.filter(({ key, comando }) => {
				if (comando.tipo === "msg" || modos.get(key) === "desativado") return false;
				return !client.commands.get(comando.nome)?.dev;
			})
			.map(({ label, desc, comando }) => ({
				nome: label,
				descricao: desc,
				tipo: comando.tipo,
				grupo: comando.grupo,
				uso: usoDoComando(label, client.commands.get(comando.nome)?.options),
			}));
		res.json({ sucesso: true, comandos });
	} catch (error) {
		console.error("Erro ao listar comandos:", error);
		res.status(500).json({ sucesso: false, erro: "Não foi possível listar os comandos" });
	}
});
router.get("/api/bot/devs", async (req, res) => {
	try {
		const devs = [
			{
				id: "alyson",
				nome: "Alyson",
				frase_fav: "Konteiner, do seu jeito.",
				cargos: [
					{
						nome: "Owner",
						url_badge:
							"https://cdn.discordapp.com/emojis/1192588938712453171.png",
						id: "owner",
					},
					{
						nome: "Full Stack",
						url_badge:
							"https://img.icons8.com/?size=100&id=i1DTRHrbIVcm&format=png&color=000000",
						id: "dev",
					},
					{
						nome: "UX/UI Designer",
						url_badge:
							"https://cdn-icons-png.flaticon.com/512/1055/1055687.png",
						id: "ux",
					},
				],
			},
		];
		const devsComAtividades = await Promise.all(
			devs.map(async (dev) => {
				if (dev.fetch && dev.id_discord) {
					try {
						const atividades = await get_atividades(
							dev.id_discord,
							client,
							dev.nitro,
							dev.boost
						);
						return {
							...dev,
							...atividades,
						};
					} catch (error) {
						console.error(`Erro ao buscar atividades para ${dev.nome}:`, error);
						return dev;
					}
				}
				return dev;
			})
		);
		res.json({ success: true, data: devsComAtividades });
	} catch (error) {
		console.error("Erro na rota /api/bot/devs:", error);
		res.status(500).json({
			success: false,
			message: "Erro interno do servidor",
			error: error.message,
		});
	}
});
module.exports = router;
