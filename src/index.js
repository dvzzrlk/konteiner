const fs = require("fs");
const path = require("path");
const { log, passo, diagnosticar, parar, instalar } = require("./terminal");
const { textoLimpo } = require("./terminal/diagnostico");
instalar({
  config: "Configuração",
  banco: "Banco",
  discord: "Discord",
  comandos: "Comandos",
  api: "API",
  diagnostico: "Diagnóstico",
});
passo("config").andando();
const envLocalPath = path.join(__dirname, "..", ".env.local");
const usarEnvLocal = fs.existsSync(envLocalPath);
if (usarEnvLocal) {
  require("dotenv").config({ path: envLocalPath, quiet: true });
} else {
  require("dotenv").config({ quiet: true });
  process.env.NODE_ENV ??= "production";
  process.env.FRONTEND_SEPARADO ??= "true";
}
process.env.DATABASE ||= process.env.MONGO_URL;
require("./utils/functions");
const faltando = ["TOKEN", "DATABASE", "ID_SERVIDOR", "ID_BOT"].filter((v) => !process.env[v]);
if (faltando.length > 0) {
  parar({
    etapa: "config",
    resumo: `falta ${faltando.join(", ")}`,
    titulo: `Falta preencher ${faltando.join(", ")}`,
    dica: "No seu PC, copie o .env.example para .env.local e preencha. Na hospedagem, use o .env ou as variáveis de ambiente.",
  });
}
passo("config").ok(usarEnvLocal ? ".env.local" : ".env");
process.title = "Konteiner";
const {
  Client,
  Collection,
  GatewayIntentBits,
  Options,
  REST,
  Routes,
  Events,
} = require("discord.js");
const carregarDatabase = require("./database");
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildExpressions,
    GatewayIntentBits.GuildWebhooks,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages,
  ],
  allowedMentions: { parse: ["users"], repliedUser: true },
  makeCache: Options.cacheWithLimits({
    ...Options.DefaultMakeCacheSettings,
    MessageManager: 50,
    PresenceManager: 0,
    ReactionManager: 0,
    GuildBanManager: 0,
    GuildInviteManager: 0,
    ThreadMemberManager: 0,
    GuildScheduledEventManager: 0,
    StageInstanceManager: 0,
    AutoModerationRuleManager: 0,
  }),
  sweepers: {
    ...Options.DefaultSweeperSettings,
    messages: { interval: 600, lifetime: 900 },
    users: {
      interval: 3600,
      filter: () => (user) => user.id !== client.user?.id,
    },
    guildMembers: {
      interval: 3600,
      filter: () => (member) =>
        member.id !== client.user?.id && !member.voice?.channelId,
    },
  },
});
client.setMaxListeners(0);
if (process.env.ENVIAR_EMOJIS_APP === "true") passo("emojis", "Emojis").espera();
client.on(Events.Error, (e) => log.erro("discord", "Erro na conexão com o Discord", e));
client.on(Events.ShardReconnecting, () => log.aviso("discord", "A conexão caiu, reconectando"));
client.on(Events.ShardResume, () => log.info("discord", "Conexão restabelecida"));
require("./utils/autoria").instalar(client);
client.commands = new Collection();
client.mcommands = new Collection();
client.aliases = new Collection();
client.events = new Collection();
client.cooldowns = new Collection();
client.mcategories = fs.readdirSync(
  path.join(process.cwd(), "src", "comandos", "message")
);
client.scategories = fs.readdirSync(
  path.join(process.cwd(), "src", "comandos", "slash")
);
const contextPath = path.join(process.cwd(), "src", "comandos", "context");
if (fs.existsSync(contextPath)) {
  client.ccategories = fs.readdirSync(contextPath);
} else {
  client.ccategories = [];
}
client.once(Events.ClientReady, async () => {
  if (typeof setEmojiClient === "function") {
    setEmojiClient(client);
  }
  if (process.env.ID_BOT !== client.user.id) {
    parar({
      sistema: "discord",
      etapa: "discord",
      titulo: "O ID_BOT não é o do bot desse TOKEN",
      dica: `Use ID_BOT=${client.user.id} no .env.local ou troque o TOKEN.`,
    });
  }
  const app = await fetch("https://discord.com/api/applications/@me", {
    headers: {
      Authorization: `Bot ${process.env.TOKEN}`,
    },
  }).then((_) => _.json());
  if (app.bot_public) {
    parar({
      sistema: "discord",
      etapa: "discord",
      titulo: "O bot está público",
      dica: `Desmarque Public Bot em https://discord.com/developers/applications/${client.user.id}/bot e deixe o bot só no seu servidor.`,
    });
  }
  if (typeof app.redirect_uris?.[0] !== "string") {
    parar({
      sistema: "discord",
      etapa: "discord",
      titulo: "Falta a URL de retorno do login",
      dica: `Cadastre o valor de REDIRECT_URI em https://discord.com/developers/applications/${client.user.id}/oauth2`,
    });
  }
  if (process.env.ENVIAR_EMOJIS_APP === "true") {
    await client.application.fetch();
    const { sincronizarEmojisApp, religarPaineis } = require("./utils/emojisApp");
    passo("emojis").andando("conferindo");
    const emojis = await sincronizarEmojisApp(client, { aoTrocar: buildEmojiCache }).catch((e) => {
      log.erro("emojis", "Erro ao sincronizar os emojis", e);
      return null;
    });
    await religarPaineis(client).catch((e) => log.erro("emojis", "Erro ao atualizar os emojis dos painéis", e));
    if (typeof buildEmojiCache === "function") {
      buildEmojiCache();
    }
    if (!emojis) passo("emojis").aviso("não sincronizou");
    else if (emojis.falhas) passo("emojis").aviso(`${emojis.falhas} não foram enviados`);
    else passo("emojis").ok(emojis.enviados ? `${emojis.enviados} enviados` : "em dia");
  }
  const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
  if (!guild) {
    parar({
      sistema: "discord",
      etapa: "discord",
      titulo: "O bot não está no servidor do ID_SERVIDOR",
      dica: `Convide por https://discord.com/oauth2/authorize?client_id=${client.user.id}&scope=bot&permissions=8`,
    });
  }
  passo("discord").ok(`${client.user.username} em ${textoLimpo(guild.name) || guild.id}`);
  diagnosticar({ client, guild, db: require("mongoose").connection.db });
  const idServidor = String(process.env.ID_SERVIDOR).trim();   let servidor = await client.database.servidor.findOne({ guildID: idServidor });   if (!servidor) {     try {       servidor = await client.database.servidor.findOneAndUpdate(         { guildID: idServidor },         { $setOnInsert: { guildID: idServidor } },         { upsert: true, new: true }       );     } catch (e) {       if (e.code !== 11000) throw e;       servidor = await client.database.servidor.findOne({ guildID: idServidor });     }   }   if (!servidor) {     log.aviso("banco", "Registro do servidor não encontrado, algumas funções podem falhar");   }({     guildID: process.env.ID_SERVIDOR,   });   if (!servidor) {     servidor = new client.database.servidor({       guildID: process.env.ID_SERVIDOR,     });     await servidor.save();   }({
    guildID: process.env.ID_SERVIDOR,
  });
  if (!servidor) {
    servidor = new client.database.servidor({
      guildID: process.env.ID_SERVIDOR,
    });
    await servidor.save();
  }
  const { verificarMutesExpirados } = require("./utils/antispam");
  const verificarMutesPersistentes = () =>
    verificarMutesExpirados(client, guild).catch((e) =>
      log.erro("proteção", "Erro ao verificar os mutes do anti-spam", e)
    );
  verificarMutesPersistentes();
  setInterval(verificarMutesPersistentes, 60 * 1000);
  const semSobreposicao = (nome, fn) => {
    let rodando = false;
    return async () => {
      if (rodando) return;
      rodando = true;
      try {
        await fn();
      } catch (e) {
        log.erro(nome, "Erro na verificação automática", e instanceof Error ? e : new Error(String(e)));
      } finally {
        rodando = false;
      }
    };
  };
  async function buscarMembrosPresentes(guild, ids) {
    const unicos = [...new Set(ids.filter(Boolean))];
    const encontrados = new Map();
    for (let i = 0; i < unicos.length; i += 100) {
      const lote = unicos.slice(i, i + 100);
      const membros = await guild.members
        .fetch({ user: lote })
        .catch(() => null);
      if (membros) for (const [id, m] of membros) encontrados.set(id, m);
    }
    return encontrados;
  }
  const verificarCargosBloqueados = semSobreposicao("MONITOR_CARGOS", async () => {
    const membrosNaBlacklist = await client.database.blcargo
      .find({}, { guildID: 1, membroID: 1 })
      .lean();
    if (membrosNaBlacklist.length === 0) return;
    const porGuild = new Map();
    for (const bl of membrosNaBlacklist) {
      if (!porGuild.has(bl.guildID)) porGuild.set(bl.guildID, []);
      porGuild.get(bl.guildID).push(bl.membroID);
    }
    for (const [guildID, ids] of porGuild) {
      const guild = client.guilds.cache.get(guildID);
      if (!guild) continue;
      const config = await client.database.blcargoconfig
        .findOne({ guildID, ativo: true }, { cargos_bloqueados: 1 })
        .lean();
      if (!config || !config.cargos_bloqueados?.length) continue;
      const membros = await buscarMembrosPresentes(guild, ids);
      for (const member of membros.values()) {
        const cargosParaRemover = member.roles.cache.filter((role) =>
          config.cargos_bloqueados.includes(role.id)
        );
        if (cargosParaRemover.size > 0) {
          await member.roles
            .remove(cargosParaRemover, "[BL-CARGO] Cargos bloqueados detectados.")
            .catch(() => {});
        }
      }
    }
  });
  verificarCargosBloqueados();
  setInterval(verificarCargosBloqueados, 30 * 1000);
  const configBot = require("./utils/configBot");
  await client.database.bot
    .obterConfig(client.user.id)
    .then((config) => configBot.aplicarConfig(client, config))
    .catch((e) => log.erro("configurações", "Erro ao aplicar as configurações do bot", e));
  require("./utils/atualizacao").iniciar(client);
  const { verificarReset } = require("./utils/resetTempocall");
  const verificarResetTempocall = semSobreposicao("TEMPOCALL_RESET", () =>
    verificarReset(client, configBot.fuso())
  );
  verificarResetTempocall();
  setInterval(verificarResetTempocall, 60 * 1000);
  const { iniciarVerificacaoVips } = require("./eventos/eventosVip");
  iniciarVerificacaoVips(client);
  const { conferirDonos } = require("./utils/familiaDono");
  conferirDonos(client.guilds.cache.get(process.env.ID_SERVIDOR)).catch((e) =>
    log.erro("família", "Erro ao conferir os donos", e)
  );
  const verificarBlacklist = semSobreposicao("BLACKLIST", async () => {
    const blacklist = await client.database.blacklist
      .find({}, { guildID: 1, membroID: 1, autorID: 1, motivo: 1 })
      .lean();
    if (blacklist.length === 0) return;
    const porGuild = new Map();
    for (const bl of blacklist) {
      if (!porGuild.has(bl.guildID)) porGuild.set(bl.guildID, []);
      porGuild.get(bl.guildID).push(bl);
    }
    for (const [guildID, entradas] of porGuild) {
      const guild = client.guilds.cache.get(guildID);
      if (!guild) continue;
      const membros = await buscarMembrosPresentes(
        guild,
        entradas.map((bl) => bl.membroID)
      );
      for (const bl of entradas) {
        const member = membros.get(bl.membroID);
        if (!member) continue;
        const executor = await client.users.fetch(bl.autorID).catch(() => null);
        await member
          .ban({
            reason: `[Verificação] Adicionado à blacklist por ${executor?.username || bl.autorID} | Motivo: ${bl.motivo}`,
            deleteMessageDays: 7,
          })
          .catch(() => {});
      }
    }
  });
  verificarBlacklist();
  setInterval(verificarBlacklist, 30 * 1000);
  const { descartarInvalidos, finalizarExpirados } = require("./utils/castigo");
  await descartarInvalidos(client.database.castigo).catch((e) => log.erro("castigo", "Erro ao descartar castigos inválidos", e));
  const verificarCastigosExpirados = semSobreposicao("CASTIGO", () => finalizarExpirados(client));
  verificarCastigosExpirados();
  setInterval(verificarCastigosExpirados, 10 * 1000);
  for (const g of client.guilds.cache.values()) {
    if (g.id !== process.env.ID_SERVIDOR) {
      await g.leave().catch(() => {});
    }
  }
});
module.exports = client;
(async () => {
  await carregarDatabase(client).then(async () => {
    require("./dashboard/app")(client).catch((e) => {
      const semLogin = ["CLIENT_SECRET", "SCOPES", "REDIRECT_URI"].filter((v) => !process.env[v]);
      passo("api").falhou("não iniciou");
      log.erro("api", "A API do painel não iniciou", e, semLogin.length ? `Preencha ${semLogin.join(", ")} no .env.local.` : null);
    });
    require("./handlers/commandHandler")(client);
    require("./handlers/eventHandler")(client);
    passo("discord").andando("conectando");
    await client.login(process.env.TOKEN).catch((e) => {
      parar({ sistema: "discord", etapa: "discord", titulo: "Não consegui entrar no Discord", erro: e, tentarDeNovo: !["TokenInvalid", "DisallowedIntents"].includes(e.code) });
    });
  });
})();
