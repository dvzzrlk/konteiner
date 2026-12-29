const { log } = require("../terminal");
const pacote = require("../../package.json");
const Bot = require("../database/models/bot");
const { resposta } = require("./respostas");
const V2 = require("./mensagensV2");

const HORA = 60 * 60 * 1000;
const DIA = 24 * HORA;
const CONSULTA_MS = 6 * HORA;
const TEMPO_LIMITE_MS = 10 * 1000;
const REPO = String(pacote.repository?.url || pacote.repository || "").match(/github\.com[/:]([^/]+\/[^/]+?)(?:\.git)?$/)?.[1] || null;

const estado = { atual: pacote.version, nova: null, verificadoEm: null, erro: null };
let ultimoConsole = 0;
let consultando = null;
let iniciado = false;

function lerVersao(texto) {
	const partes = String(texto || "").trim().match(/^v?(\d+)\.(\d+)(?:\.(\d+))?(-.+)?$/i);
	if (!partes || partes[4]) return null;
	return [partes[1], partes[2], partes[3] || 0].map(Number);
}

function ehMaisNova(candidata, atual) {
	const a = lerVersao(candidata);
	const b = lerVersao(atual);
	if (!a || !b) return false;
	const i = a.findIndex((n, k) => n !== b[k]);
	return i !== -1 && a[i] > b[i];
}

async function buscarUltima() {
	const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
		headers: { Accept: "application/vnd.github+json", "User-Agent": "Konteiner" },
		signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
	});
	if (res.status === 404) return null;
	if (!res.ok) throw new Error(`o GitHub respondeu ${res.status}`);
	return res.json();
}

async function consultar() {
	if (!REPO) return estado;
	consultando ??= (async () => {
		try {
			const ultima = await buscarUltima();
			estado.nova =
				ultima && ehMaisNova(ultima.tag_name, estado.atual)
					? {
							versao: lerVersao(ultima.tag_name).join("."),
							titulo: ultima.name || ultima.tag_name,
							notas: String(ultima.body || "").replace(/\r\n/g, "\n").trim(),
							url: ultima.html_url,
							publicadaEm: ultima.published_at,
						}
					: null;
			estado.erro = null;
			estado.verificadoEm = Date.now();
		} catch (e) {
			estado.erro = e.message;
		} finally {
			consultando = null;
		}
		return estado;
	})();
	return consultando;
}

function resumir(notas, max = 1500) {
	if (!notas) return "Veja os detalhes na página da versão.";
	if (notas.length <= max) return notas;
	const corte = notas.slice(0, max);
	return `${corte.slice(0, Math.max(corte.lastIndexOf("\n"), max / 2))}\n…`;
}

function avisarConsole() {
	if (Date.now() - ultimoConsole < DIA) return;
	ultimoConsole = Date.now();
	log.info("atualização", `Versão ${estado.nova.versao} disponível (você usa a ${estado.atual}). Veja o que mudou: ${estado.nova.url}`);
}

async function avisarDm(client) {
	const agora = new Date();
	const { modifiedCount } = await Bot.updateOne(
		{
			botId: client.user.id,
			"atualizacao.dm": { $ne: false },
			$or: [{ "atualizacao.ultima_dm": null }, { "atualizacao.ultima_dm": { $lte: new Date(agora - DIA) } }],
		},
		{ $set: { "atualizacao.ultima_dm": agora } }
	);
	if (!modifiedCount) return;
	const { idsDonos } = require("../dashboard/rbac");
	const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
	for (const id of idsDonos()) {
		try {
			const dono = await client.users.fetch(id);
			await dono.send(
				await resposta(
					"atualizacao_nova",
					{
						...V2.varsUsuario(dono),
						versao: estado.nova.versao,
						versao_atual: estado.atual,
						titulo: estado.nova.titulo,
						novidades: resumir(estado.nova.notas),
						url: estado.nova.url,
					},
					{ guild }
				)
			);
		} catch (e) {
			console.error(`[ATUALIZAÇÃO] Não consegui mandar DM para o dono ${id}:`, e.message);
		}
	}
}

async function rodada(client) {
	if (!estado.verificadoEm || Date.now() - estado.verificadoEm >= CONSULTA_MS) await consultar();
	if (!estado.nova) return;
	avisarConsole();
	await avisarDm(client);
}

function iniciar(client) {
	if (iniciado) return;
	iniciado = true;
	const rodar = () => rodada(client).catch((e) => console.error("[ATUALIZAÇÃO] Erro ao avisar:", e.message));
	rodar();
	setInterval(rodar, HORA).unref?.();
}

module.exports = { iniciar, rodada, consultar, ehMaisNova, estado, REPO };
