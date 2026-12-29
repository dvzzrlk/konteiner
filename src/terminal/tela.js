const { stripVTControlCharacters } = require("node:util");
const { criarCores, tomDoSistema } = require("./cores");

const QUADROS = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
const LARGURA_SISTEMA = 14;
const RECUO = 2 + 8 + 2 + LARGURA_SISTEMA + 2;
const ESPERA_INICIO = 25 * 1000;
const ESQUECER = 10 * 60 * 1000;
const PRIMEIRO_RESUMO = 30 * 1000;

const tamanho = (texto) => stripVTControlCharacters(texto).length;
const encaixar = (texto, largura) => {
	const t = String(texto);
	return t.length > largura ? `${t.slice(0, Math.max(largura - 1, 1))}…` : t.padEnd(largura);
};
const duracao = (ms) => (ms < 1000 ? `${Math.max(1, Math.round(ms))}ms` : `${(ms / 1000).toFixed(1)}s`);
const servidorEmUtc = !process.env.TZ && /^(UTC|Etc\/)/.test(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
const relogio = new Intl.DateTimeFormat("pt-BR", {
	hour: "2-digit",
	minute: "2-digit",
	second: "2-digit",
	hourCycle: "h23",
	...(servidorEmUtc ? { timeZone: "America/Sao_Paulo" } : {}),
});
const horario = (ms) => relogio.format(ms);

function saudacao(ms) {
	const hora = Number(horario(ms).slice(0, 2));
	if (hora >= 5 && hora < 12) return "Bom dia";
	return hora >= 12 && hora < 18 ? "Boa tarde" : "Boa noite";
}

function quebrar(texto, largura) {
	const linhas = [];
	for (const paragrafo of String(texto).split("\n")) {
		let linha = "";
		for (const palavra of paragrafo.split(" ")) {
			if (linha && linha.length + 1 + palavra.length > largura) {
				linhas.push(linha);
				linha = palavra;
			} else linha = linha ? `${linha} ${palavra}` : palavra;
		}
		linhas.push(linha);
	}
	return linhas;
}

class Tela {
	constructor({ saida = process.stdout, detalhado = false, animado = false, versao = "", agora = Date.now } = {}) {
		this.saida = saida;
		this.detalhado = detalhado;
		this.versao = versao;
		this.agora = agora;
		this.cor = criarCores(saida);
		this.vivo = animado && !!saida.isTTY && !detalhado;
		this.passos = new Map();
		this.enderecos = new Map();
		this.fila = [];
		this.leitura = null;
		this.repetidos = new Map();
		this.desenhadas = 0;
		this.quadro = 0;
		this.estado = "parada";
		this.contagem = { aviso: 0, erro: 0 };
	}

	get colunas() {
		return Math.min(this.saida.columns || 100, 120);
	}

	escrever(texto) {
		const pular = this.linhaVazia && texto.startsWith("\n");
		this.saida.write(`${pular ? texto.slice(1) : texto}\n`);
		this.linhaVazia = texto === "" || texto.endsWith("\n");
	}

	iniciar() {
		const { cor } = this;
		this.estado = "iniciando";
		this.comeco = this.agora();
		this.escrever(`\n  ${cor.forte("Konteiner")}  ${cor.fraco(`v${this.versao}`)}\n`);
		this.limite = setTimeout(() => this.concluir(true), ESPERA_INICIO);
		this.limite.unref?.();
		if (this.vivo) {
			this.giro = setInterval(() => {
				this.quadro++;
				this.desenhar();
			}, 90);
			this.giro.unref?.();
		}
	}

	passo(id, dados) {
		const atual = this.passos.get(id) || { nome: id, estado: "espera", detalhe: "" };
		const novo = { ...atual, ...dados };
		if (novo.estado === "andando" && !novo.comeco) novo.comeco = this.agora();
		const terminou = ["ok", "aviso", "falhou"].includes(novo.estado);
		if (terminou && !["ok", "aviso", "falhou"].includes(atual.estado)) {
			novo.ms ??= novo.comeco ? this.agora() - novo.comeco : null;
		}
		this.passos.set(id, novo);
		if (this.estado !== "iniciando") {
			if (this.estado === "pronta" && terminou && atual.estado !== novo.estado && !["ok", "aviso", "falhou"].includes(atual.estado)) {
				this.escrever(this.linhaPasso(novo));
			}
			return;
		}
		if (this.vivo) this.desenhar();
		else if (terminou && atual.estado !== novo.estado) this.escrever(this.linhaPasso(novo));
		if ([...this.passos.values()].every((p) => ["ok", "aviso", "falhou"].includes(p.estado))) this.agendarFim();
	}

	agendarFim() {
		clearTimeout(this.fim);
		this.fim = setTimeout(() => {
			if ([...this.passos.values()].every((p) => ["ok", "aviso", "falhou"].includes(p.estado))) this.concluir();
		}, 60);
	}

	linhaPasso(p) {
		const { cor } = this;
		const simbolo = {
			ok: cor.verde("✓"),
			aviso: cor.amarelo("!"),
			falhou: cor.vermelho("✗"),
			andando: cor.tom(75)(QUADROS[this.quadro % QUADROS.length]),
			espera: cor.fraco("·"),
		}[p.estado];
		const largura = Math.min(38, Math.max(8, this.colunas - 30));
		const nome = encaixar(p.nome, 14);
		const detalhe = encaixar(p.estado === "espera" ? "" : p.detalhe || "", largura);
		const tempo = p.ms && p.estado !== "falhou" ? cor.fraco(duracao(p.ms)) : "";
		const pintado = p.estado === "falhou" ? cor.vermelho(detalhe) : p.estado === "aviso" ? cor.amarelo(detalhe) : cor.fraco(detalhe);
		return `  ${simbolo} ${p.estado === "espera" ? cor.fraco(nome) : cor.forte(nome)} ${pintado} ${tempo}`.trimEnd();
	}

	desenhar() {
		if (!this.vivo || this.estado !== "iniciando" || !this.passos.size) return;
		const linhas = [...this.passos].sort(([a], [b]) => (a === "painel") - (b === "painel")).map(([, p]) => this.linhaPasso(p));
		const volta = this.desenhadas ? `\x1b[${this.desenhadas}A\x1b[0J` : "";
		this.saida.write(`${volta}${linhas.join("\n")}\n`);
		this.desenhadas = linhas.length;
	}

	concluir(incompleto = false) {
		if (this.estado !== "iniciando") return;
		clearInterval(this.giro);
		clearTimeout(this.limite);
		clearTimeout(this.fim);
		this.desenhar();
		this.desenhadas = 0;
		this.estado = "pronta";
		const { cor } = this;
		const falhas = [...this.passos.values()].filter((p) => p.estado === "falhou").length;
		const avisos = [...this.passos.values()].some((p) => p.estado === "aviso");
		if (this.leitura && !falhas) this.escrever(`\n${this.quadroDeStatus()}`);
		else if (falhas) this.leitura = null;
		if (this.enderecos.size && !falhas) {
			this.escrever("");
			for (const [nome, url] of this.enderecos) this.escrever(`    ${cor.fraco(encaixar(nome, 14))} ${cor.link(url)}`);
		}
		this.escrever("");
		const tempo = duracao(this.agora() - this.comeco);
		if (falhas) this.escrever(`  ${cor.vermelho("Não iniciou por completo.")} ${cor.fraco("Veja o motivo abaixo.")}`);
		else if (incompleto) this.escrever(`  ${cor.amarelo("Ainda iniciando.")} ${cor.fraco("Alguma parte está demorando mais que o normal.")}`);
		else this.escrever(`  ${this.leitura ? `${cor.forte(`${saudacao(this.agora())}, chefe.`)} ` : ""}${avisos ? cor.amarelo("Iniciei, mas com avisos") : cor.verde("Tudo certo")} ${cor.fraco(`em ${tempo}`)}`);
		this.escrever("");
		const quebradas = [...this.passos].filter(([, p]) => p.estado === "falhou").map(([id]) => id);
		const primeiro = (r) => (r.nivel === "erro" && quebradas.includes(r.sistema) ? 0 : 1);
		for (const registro of this.fila.splice(0).sort((a, b) => primeiro(a) - primeiro(b))) this.imprimir(registro);
	}

	diagnostico(dados) {
		if (this.leitura) return;
		this.leitura = dados;
		if (this.estado === "pronta") this.escrever(`\n${this.quadroDeStatus()}\n`);
	}

	quadroDeStatus() {
		const { cor } = this;
		const duplo = this.colunas >= 76;
		const largura = duplo ? Math.min(46, Math.floor((this.colunas - 7) / 2)) : Math.min(46, this.colunas - 5);
		const montarSecao = ({ nome, linhas }) => {
			const titulo = nome.toUpperCase();
			return [
				`${cor.tom(80)(titulo)} ${cor.fraco("─".repeat(largura - titulo.length - 1))}`,
				...linhas.map((l) => {
					const pintar = { ok: cor.verde, aviso: cor.amarelo, falhou: cor.vermelho }[l.estado];
					const valor = encaixar(l.valor, largura - 11 - (pintar ? 2 : 0));
					return `${cor.fraco(l.nome.padEnd(11))}${pintar ? `${pintar("●")} ` : ""}${valor}`;
				}),
			];
		};
		const blocos = this.leitura.secoes.map(montarSecao);
		const partes = [];
		for (let i = 0; i < blocos.length; i += duplo ? 2 : 1) {
			const [a, b = []] = duplo ? [blocos[i], blocos[i + 1]] : [blocos[i]];
			const altura = Math.max(a.length, b.length);
			partes.push(
				Array.from({ length: altura }, (_, n) => {
					const esquerda = a[n] || "";
					return `    ${esquerda}${b[n] ? " ".repeat(largura - tamanho(esquerda) + 3) + b[n] : ""}`.trimEnd();
				}).join("\n")
			);
		}
		return partes.join("\n\n");
	}

	registrar(registro) {
		if (registro.nivel === "detalhe" && !this.detalhado) return;
		if (this.estado === "iniciando" && !this.detalhado) {
			this.fila.push(registro);
			return;
		}
		this.imprimir(registro);
	}

	imprimir(registro) {
		if (registro.nivel === "erro" || registro.nivel === "aviso") {
			if (this.ehRepetido(registro)) return;
			this.contagem[registro.nivel]++;
		}
		if (registro.nivel === "erro") this.blocoDeErro(registro);
		else this.linha(registro);
	}

	chave(r) {
		return [r.nivel, r.sistema, r.titulo, r.causa].join("|").replace(/\d+/g, "#");
	}

	ehRepetido(registro) {
		const chave = this.chave(registro);
		const agora = this.agora();
		const anterior = this.repetidos.get(chave);
		if (!anterior || agora - anterior.ultimo > ESQUECER) {
			if (anterior) this.resumir(anterior, false);
			this.repetidos.set(chave, { registro, ultimo: agora, vezes: 0, espera: PRIMEIRO_RESUMO, timer: null });
			if (this.repetidos.size > 300) this.esquecerAntigos(agora);
			return false;
		}
		anterior.ultimo = agora;
		anterior.vezes++;
		if (!anterior.timer) {
			anterior.timer = setTimeout(() => this.resumir(anterior), anterior.espera);
			anterior.timer.unref?.();
		}
		return true;
	}

	resumir(item, continuar = true) {
		clearTimeout(item.timer);
		item.timer = null;
		if (!item.vezes) return;
		const { registro, vezes } = item;
		item.vezes = 0;
		if (continuar) item.espera = Math.min(item.espera * 4, ESQUECER);
		const texto = registro.titulo || registro.causa;
		this.linha({ ...registro, hora: this.agora(), nivel: registro.nivel, titulo: texto, causa: null, vezes });
	}

	esquecerRepetidos() {
		for (const item of this.repetidos.values()) clearTimeout(item.timer);
		this.repetidos.clear();
	}

	esquecerAntigos(agora) {
		for (const [chave, item] of this.repetidos) {
			if (!item.timer && agora - item.ultimo > ESQUECER) this.repetidos.delete(chave);
		}
		while (this.repetidos.size > 300) {
			const [chave, item] = this.repetidos.entries().next().value;
			this.resumir(item, false);
			this.repetidos.delete(chave);
		}
	}

	linha(r) {
		const { cor } = this;
		const simbolo = { aviso: cor.amarelo("!"), erro: cor.vermelho("✗"), detalhe: cor.fraco("·") }[r.nivel] || " ";
		const corpo = [r.titulo, r.causa].filter(Boolean).join(": ");
		const pintar = { aviso: cor.amarelo, detalhe: cor.fraco, erro: cor.vermelho }[r.nivel] || ((t) => t);
		const linhas = quebrar(corpo, Math.max(24, this.colunas - RECUO - 1));
		const vezes = r.vezes ? ` ${cor.fraco(`mais ${r.vezes} ${r.vezes === 1 ? "vez" : "vezes"}`)}` : "";
		const sistema = cor.tom(tomDoSistema(r.sistema))(encaixar(r.sistema, LARGURA_SISTEMA));
		const cabeca = `  ${cor.fraco(horario(r.hora))}  ${sistema}${simbolo} `;
		const recuo = " ".repeat(tamanho(cabeca));
		this.escrever(linhas.map((l, i) => `${i ? recuo : cabeca}${pintar(l)}`).join("\n") + vezes);
	}

	blocoDeErro(r) {
		const { cor } = this;
		const barra = cor.vermelho("┃");
		const largura = Math.max(30, this.colunas - 8);
		const sistema = cor.tom(tomDoSistema(r.sistema))(r.sistema);
		const linhas = [`${cor.fundoVermelho(" ERRO ")}  ${sistema}  ${cor.fraco(horario(r.hora))}`];
		if (r.titulo) linhas.push(...quebrar(r.titulo, largura).map(cor.forte));
		if (r.causa) linhas.push(...quebrar(r.causa, largura).map((l) => (r.titulo ? cor.vermelho(l) : cor.forte(l))));
		if (r.dica || r.onde) linhas.push("");
		const campo = (nome, texto, pintar) => {
			const partes = quebrar(texto, largura - 16);
			partes.forEach((l, i) => linhas.push(`${cor.fraco((i ? "" : nome).padEnd(16))}${pintar(l)}`));
		};
		if (r.dica) campo("Como resolver", r.dica, cor.verde);
		if (r.onde) campo("Onde", r.onde, cor.link);
		if (this.detalhado && r.pilha) linhas.push("", ...r.pilha.split("\n").slice(1).map((l) => cor.fraco(l.trimEnd())));
		this.escrever(`\n${linhas.map((l) => `  ${barra} ${l}`.trimEnd()).join("\n")}\n`);
	}

	encerrar() {
		if (this.estado === "iniciando") this.concluir(true);
		for (const item of this.repetidos.values()) this.resumir(item, false);
	}
}

module.exports = { Tela, duracao };
