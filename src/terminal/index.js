const fs = require("node:fs");
const { stripVTControlCharacters } = require("node:util");
const { montar, lerConsole, localDaPilha } = require("./formato");

const MARCA = "\x1e";
const filho = process.env.KONTEINER_TERMINAL === "1";
const detalhado = process.argv.includes("--verbose") || process.argv.includes("--detalhado");
const original = { log: console.log, error: console.error, warn: console.warn, info: console.info, debug: console.debug };
let tela = null;
let instalado = false;

function enviar(evento) {
	const dados = Buffer.from(`${MARCA}${JSON.stringify(evento)}\n`);
	let inicio = 0;
	while (inicio < dados.length) {
		try {
			inicio += fs.writeSync(1, dados, inicio);
		} catch (e) {
			if (e.code !== "EAGAIN") return;
		}
	}
}

function emitir(tipo, dados) {
	if (filho) return enviar({ tipo, ...dados });
	aplicar(tela, { tipo, ...dados });
}

function aplicar(destino, evento) {
	if (evento.tipo === "passo") destino.passo(evento.id, evento.dados);
	else if (evento.tipo === "endereco") destino.enderecos.set(evento.nome, evento.url);
	else if (evento.tipo === "diagnostico") destino.diagnostico(evento.dados);
	else if (evento.tipo === "registro") destino.registrar(evento.registro);
}

function pilhaAtual(ate) {
	const alvo = {};
	const antes = Error.stackTraceLimit;
	Error.stackTraceLimit = 15;
	Error.captureStackTrace(alvo, ate);
	Error.stackTraceLimit = antes;
	return alvo.stack;
}

function veioDoNext(pilha, local) {
	const next = pilha.search(/node_modules[\\/]next[\\/]/);
	if (next < 0) return false;
	return !local || next < pilha.replace(/\\/g, "/").indexOf(local.onde);
}

const vistos = new WeakSet();

function jaMostrado(titulo, erro) {
	if (!erro) return false;
	const repetido = vistos.has(erro) && (!titulo || /^(uncaughtException|unhandledRejection|Erro que ninguém tratou)/.test(titulo));
	vistos.add(erro);
	return repetido;
}

function interceptar(metodo) {
	return function registrarConsole(...args) {
		try {
			const lido = lerConsole(metodo, args, null, detalhado);
			if (lido.nivel === "detalhe" && !detalhado) return;
			if (!lido.titulo && !lido.erro && !lido.detalhes) return;
			const pilha = pilhaAtual(registrarConsole);
			const local = localDaPilha(pilha);
			if (jaMostrado(lido.titulo, lido.erro)) return;
			const sistema = lido.sistema || (veioDoNext(pilha, local) ? "painel" : null);
			emitir("registro", { registro: montar({ ...lido, sistema, local }) });
		} catch {
			original[metodo](...args);
		}
	};
}

function escreverLog(nivel, reserva) {
	return function registrarLog(sistema, titulo, erro = null, dica = null) {
		if (!instalado) return console[reserva](titulo, ...(erro ? [erro] : []));
		if ((nivel === "detalhe" && !detalhado) || jaMostrado(titulo, erro)) return;
		emitir("registro", { registro: montar({ nivel, sistema, titulo, erro, dica, local: localDaPilha(pilhaAtual(registrarLog)) }) });
	};
}

const log = {
	info: escreverLog("info", "log"),
	aviso: escreverLog("aviso", "warn"),
	erro: escreverLog("erro", "error"),
	detalhe: escreverLog("detalhe", "log"),
};

const nomes = new Map();

function passo(id, nome) {
	if (nome) nomes.set(id, nome);
	const mudar = (estado) => (detalhe) => {
		if (!instalado) return;
		emitir("passo", { id, dados: { nome: nomes.get(id) || id, estado, ...(detalhe === undefined ? {} : { detalhe }) } });
	};
	return { espera: mudar("espera"), andando: mudar("andando"), ok: mudar("ok"), aviso: mudar("aviso"), falhou: mudar("falhou") };
}

function endereco(nome, url) {
	if (instalado) emitir("endereco", { nome, url });
}

async function diagnosticar(alvos) {
	if (!instalado) return;
	passo("diagnostico").andando("lendo os sistemas");
	try {
		const dados = await require("./diagnostico").coletar(alvos);
		emitir("diagnostico", { dados });
		if (dados.semResposta.length) passo("diagnostico").aviso(`sem resposta: ${dados.semResposta.join(", ")}`);
		else passo("diagnostico").ok("todos os sistemas online");
	} catch (e) {
		log.detalhe("bot", "Erro ao montar o diagnóstico", e);
		passo("diagnostico").aviso("não consegui ler tudo");
	}
}

function parar({ sistema = "bot", titulo, erro = null, dica = null, etapa = null, resumo = "não iniciou", tentarDeNovo = false }) {
	if (!instalado) {
		console.error(titulo, erro || "");
		process.exit(tentarDeNovo ? 1 : 0);
	}
	if (etapa) passo(etapa).falhou(resumo);
	emitir("registro", { registro: { ...montar({ nivel: "erro", sistema, titulo, erro, dica }), onde: null } });
	process.exit(tentarDeNovo ? 1 : 0);
}

function instalar(passos = {}) {
	if (instalado) return;
	instalado = true;
	for (const metodo of Object.keys(original)) console[metodo] = interceptar(metodo);
	process.removeAllListeners("warning");
	process.on("warning", (aviso) => log.detalhe("bot", `${aviso.name}: ${aviso.message}`));
	process.on("uncaughtException", (erro) => log.erro(null, "Erro que ninguém tratou", erro));
	process.on("unhandledRejection", (motivo) =>
		log.erro(null, "Erro que ninguém tratou", motivo instanceof Error ? motivo : new Error(String(motivo)))
	);
	if (!filho) {
		const escrever = process.stdout.write.bind(process.stdout);
		process.stdout.write = (dados, ...resto) => {
			if (!detalhado && /^\s*(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) \S+.* in [\d.]+m?s/.test(stripVTControlCharacters(String(dados)))) return true;
			return escrever(dados, ...resto);
		};
		const { Tela } = require("./tela");
		tela = new Tela({ detalhado, versao: require("../../package.json").version });
		tela.iniciar();
		process.on("exit", () => tela.encerrar());
	}
	for (const [id, nome] of Object.entries(passos)) {
		nomes.set(id, nome);
		passo(id).espera();
	}
}

module.exports = { log, passo, endereco, diagnosticar, parar, instalar, aplicar, MARCA };
