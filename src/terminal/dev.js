const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { Tela, duracao } = require("./tela");
const { aplicar, MARCA } = require("./index");
const { RAIZ, ANSI, ehRuido, montar, lerTextoDeErro } = require("./formato");

const FRONTEND = path.join(RAIZ, "src", "dashboard", "frontend");
const args = process.argv.slice(2);
const soBot = args.includes("--so-bot");
const repassar = args.filter((a) => a !== "--so-bot");
const detalhado = repassar.some((a) => a === "--verbose" || a === "--detalhado");
const tela = new Tela({ detalhado, animado: true, versao: require("../../package.json").version });

let bot = null;
let painel = null;
let saindo = false;
let reinicio = null;
let espera = null;
let ligadoEm = 0;

const registrar = (dados) => tela.registrar(montar(dados));

function porLinha(aoLer) {
	let resto = "";
	return (pedaco) => {
		const linhas = (resto + pedaco).split("\n");
		resto = linhas.pop();
		for (const linha of linhas) aoLer(linha.replace(/\r$/, ""));
	};
}

function juntar(aoFechar, pausa = 150) {
	let linhas = [];
	let timer = null;
	const fechar = () => {
		clearTimeout(timer);
		const texto = linhas.join("\n").trim();
		linhas = [];
		if (texto) aoFechar(texto);
	};
	return {
		fechar,
		somar(linha) {
			linhas.push(linha);
			clearTimeout(timer);
			timer = setTimeout(fechar, pausa);
		},
	};
}

function encerrarProcesso(processo) {
	if (!processo || processo.exitCode !== null || processo.signalCode) return;
	if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(processo.pid), "/T", "/F"], { stdio: "ignore", windowsHide: true });
	else processo.kill("SIGTERM");
}

function textoSolto(sistema) {
	return (texto) => {
		const limpo = texto.replace(ANSI, "");
		const lido = lerTextoDeErro(limpo);
		if (lido) registrar({ nivel: "erro", sistema, titulo: "", detalhes: lido.causa, onde: lido.onde, pilha: limpo });
		else registrar({ nivel: "detalhe", sistema, titulo: limpo.replace(/\s*\n\s*/g, " ") });
	};
}

function eventoDoBot(evento) {
	if (!reinicio) return aplicar(tela, evento);
	if (evento.tipo !== "passo") return aplicar(tela, evento);
	reinicio.passos.set(evento.id, evento.dados.estado);
	const estados = [...reinicio.passos.values()];
	if (estados.includes("falhou") || !estados.every((e) => e === "ok" || e === "aviso")) return;
	const { comeco } = reinicio;
	reinicio = null;
	registrar({ nivel: "info", sistema: "bot", titulo: `De volta em ${duracao(Date.now() - comeco)}` });
}

function ligarBot() {
	ligadoEm = Date.now();
	const processo = spawn(process.execPath, ["src/index.js", ...repassar], {
		cwd: RAIZ,
		env: { ...process.env, KONTEINER_TERMINAL: "1", ...(soBot ? {} : { FRONTEND_SEPARADO: "true" }) },
		stdio: ["ignore", "pipe", "pipe"],
		windowsHide: true,
	});
	bot = processo;
	const solto = juntar(textoSolto("bot"));
	const ler = porLinha((linha) => {
		if (!linha.startsWith(MARCA)) return linha.trim() && solto.somar(linha);
		try {
			eventoDoBot(JSON.parse(linha.slice(MARCA.length)));
		} catch {
			solto.somar(linha.slice(MARCA.length));
		}
	});
	processo.stdout.setEncoding("utf8").on("data", ler);
	processo.stderr.setEncoding("utf8").on("data", porLinha((linha) => solto.somar(linha)));
	processo.on("close", () => {
		if (bot !== processo || saindo) return;
		solto.fechar();
		bot = null;
		reinicio = null;
		for (const [id, p] of tela.passos) {
			if (id !== "painel" && ["espera", "andando"].includes(p.estado)) tela.passo(id, { estado: "falhou", detalhe: p.estado === "andando" ? "parou aqui" : "não chegou a iniciar" });
		}
		registrar({ nivel: "aviso", sistema: "bot", titulo: "O bot parou. Corrija e salve qualquer arquivo para ele ligar de novo." });
	});
}

async function religarBot(arquivo) {
	const antigo = bot;
	bot = null;
	if (tela.estado === "iniciando") tela.concluir(true);
	registrar({ nivel: "info", sistema: "bot", titulo: `Reiniciando, ${arquivo} mudou` });
	tela.esquecerRepetidos();
	reinicio = { comeco: Date.now(), passos: new Map() };
	if (antigo && antigo.exitCode === null && !antigo.signalCode) {
		await new Promise((pronto) => {
			antigo.once("close", pronto);
			encerrarProcesso(antigo);
		});
	}
	if (!saindo && !bot) ligarBot();
}

function observar() {
	const src = path.join(RAIZ, "src");
	const alvos = [[src, false], [path.join(src, "dashboard"), false], [RAIZ, false]];
	for (const pasta of ["comandos", "database", "eventos", "handlers", "utils"]) alvos.push([path.join(src, pasta), true]);
	for (const pasta of ["middlewares", "rbac", "rotas"]) alvos.push([path.join(src, "dashboard", pasta), true]);
	for (const [pasta, recursive] of alvos) {
		if (!fs.existsSync(pasta)) continue;
		fs.watch(pasta, { recursive }, (_tipo, nome) => {
			if (!nome) return;
			const arquivo = String(nome).replace(/\\/g, "/");
			if (pasta === RAIZ ? !/^\.env(\.local)?$/.test(arquivo) : !/\.(js|json)$/.test(arquivo)) return;
			const salvo = fs.statSync(path.join(pasta, arquivo), { throwIfNoEntry: false });
			if (salvo && salvo.mtimeMs <= ligadoEm) return;
			clearTimeout(espera);
			espera = setTimeout(() => religarBot(path.basename(arquivo)), 250);
		}).on("error", () => {});
	}
}

const MARCAS_NEXT = /^\s*(✓|○|⚠|⨯|-|▲|GET|POST|PUT|PATCH|DELETE|HEAD)(\s|$)/;

function lerPainel(texto) {
	const limpo = texto.trim();
	const porta = limpo.match(/Port (\d+) is in use[\s\S]*?port (\d+)/);
	if (porta) return registrar({ nivel: "aviso", sistema: "painel", titulo: `A porta ${porta[1]} já está em uso, o painel abriu na ${porta[2]}. O login só funciona no endereço do FRONTEND_URL.` });
	const pronto = limpo.match(/Ready in ([\d.]+)\s*(ms|s)/);
	if (pronto) return tela.passo("painel", { estado: "ok", detalhe: "Next.js", ms: Number(pronto[1]) * (pronto[2] === "s" ? 1000 : 1) });
	const local = limpo.match(/Local:\s+(\S+)/);
	if (local) return tela.enderecos.set("Painel", local[1]);
	const corpo = limpo.replace(/^(⨯|⚠)\s*/, "");
	if (limpo.startsWith("⨯") || /^(\w*Error|Failed to compile)\b/.test(limpo)) {
		const lido = lerTextoDeErro(corpo);
		const linhas = corpo.split("\n").map((l) => l.trim()).filter(Boolean);
		const lugar = corpo.match(/(?:^|\s)\.?\/?((?:app|components|hooks|lib|contexts)\/[^\s:()]+):(\d+)/);
		return registrar({
			nivel: "erro",
			sistema: "painel",
			titulo: lido ? "" : linhas[0],
			detalhes: lido?.causa || linhas.slice(1, 4).join("\n") || null,
			onde: lugar ? `src/dashboard/frontend/${lugar[1]}:${lugar[2]}` : lido?.onde,
			pilha: corpo,
		});
	}
	registrar({ nivel: limpo.startsWith("⚠") && !ehRuido(corpo) ? "aviso" : "detalhe", sistema: "painel", titulo: corpo.replace(/\s*\n\s*/g, " ") });
}

function ligarPainel() {
	tela.passo("painel", { nome: "Painel", estado: "andando", detalhe: "preparando" });
	const next = path.join(FRONTEND, "node_modules", "next", "dist", "bin", "next");
	if (!fs.existsSync(next)) {
		tela.passo("painel", { estado: "falhou", detalhe: "faltam as dependências" });
		return registrar({ nivel: "erro", sistema: "painel", titulo: "O painel ainda não foi instalado", dica: "Rode npm run install:all e inicie de novo." });
	}
	painel = spawn(process.execPath, [next, "dev", "--turbopack"], {
		cwd: FRONTEND,
		env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
		stdio: ["ignore", "pipe", "pipe"],
		windowsHide: true,
	});
	const bloco = juntar(lerPainel);
	const ultimas = [];
	const ler = porLinha((bruta) => {
		const linha = bruta.replace(ANSI, "");
		if (MARCAS_NEXT.test(linha)) bloco.fechar();
		if (!linha.trim()) return;
		if (!/^\W*$/.test(linha)) ultimas.push(linha.trim().slice(0, 160));
		if (ultimas.length > 40) ultimas.shift();
		bloco.somar(linha);
	});
	painel.stdout.setEncoding("utf8").on("data", ler);
	painel.stderr.setEncoding("utf8").on("data", ler);
	painel.on("close", () => {
		if (saindo) return;
		bloco.fechar();
		if (tela.passos.get("painel").estado === "andando") tela.passo("painel", { estado: "falhou", detalhe: "não iniciou" });
		const inicio = Math.max(0, ultimas.findIndex((l) => /error|fatal|cannot|failed/i.test(l)));
		registrar({ nivel: "erro", sistema: "painel", titulo: "O painel parou", detalhes: ultimas.slice(inicio, inicio + 4).join("\n"), dica: "Corrija o motivo acima, pare com Ctrl+C e inicie de novo." });
	});
}

function sair() {
	if (saindo) return;
	saindo = true;
	encerrarProcesso(bot);
	encerrarProcesso(painel);
	tela.encerrar();
	process.exit(0);
}

process.on("SIGINT", sair);
process.on("SIGTERM", sair);
process.on("SIGHUP", sair);

tela.iniciar();
tela.passo("config", { nome: "Configuração" });
ligarBot();
if (!soBot) ligarPainel();
observar();
