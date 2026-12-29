const path = require("path");
const { createCanvas, loadImage, GlobalFonts, Path2D } = require("@napi-rs/canvas");
const { FONTES, limparVisualBoasVindas, limparVisualTell, limparVisualTempo } = require("./visualCard");

for (const { pacote, nome, pesos } of Object.values(FONTES)) {
	for (const peso of pesos) {
		for (const [faixa, sufixo] of [
			["latin", ""],
			["latin-ext", "x"],
		]) {
			try {
				GlobalFonts.registerFromPath(require.resolve(`@fontsource/${pacote}/files/${pacote}-${faixa}-${peso}-normal.woff2`), `${nome}${sufixo}${peso}`);
			} catch {
			}
		}
	}
}

const ASSINATURA = { serifada: "assinaturaSerifada", manuscrita: "assinaturaManuscrita" };
for (const [nome, arquivo] of [
	[ASSINATURA.serifada, "playfair-display/files/playfair-display-latin-500-italic.woff2"],
	[ASSINATURA.manuscrita, "dancing-script/files/dancing-script-latin-700-normal.woff2"],
]) {
	try {
		GlobalFonts.registerFromPath(require.resolve(`@fontsource/${arquivo}`), nome);
	} catch {
	}
}

const MARCA = path.join(__dirname, "../assets/marca");
const FONTE_MONO = "eaeMono";
for (const origem of [() => require.resolve("@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2"), () => path.join(MARCA, "EaeMono-600.ttf")]) {
	try {
		if (GlobalFonts.registerFromPath(origem(), FONTE_MONO)) break;
	} catch {
	}
}
const mono = (peso, px) => `${px}px ${FONTE_MONO}, inter${peso}, interx${peso}, sans-serif`;
mono.maiuscula = 0.72;

function letra(fonte) {
	const { nome, pesos, escala = 1 } = FONTES[fonte] || FONTES.inter;
	const F = (peso, px) => {
		const p = pesos.reduce((a, b) => (Math.abs(b - peso) < Math.abs(a - peso) ? b : a));
		return `${px * escala}px ${nome}${p}, ${nome}x${p}, inter${peso}, interx${peso}, sans-serif`;
	};
	F.maiuscula = 0.72 * escala;
	F.aperto = fonte === "bebas" ? 0 : -0.04;
	F.padrao = fonte === "inter";
	return F;
}

const PALETA = {
	escuro: { fundo: "#050505", cartao: "#0E0E0E", linha: "#262626", forte: "#5C5C5C", destaque: "#FFFFFF", texto: "#FFFFFF", suave: "#A3A3A3", vazio: "#171717", vazio2: "#5C5C5C" },
	claro: { fundo: "#FAFAFA", cartao: "#F2F2F2", linha: "#E0E0E0", forte: "#A3A3A3", destaque: "#0A0A0A", texto: "#0A0A0A", suave: "#5C5C5C", vazio: "#E0E0E0", vazio2: "#A3A3A3" },
};
const TEMA = { destaque: PALETA.escuro.destaque };
const paletaDe = (v) => {
	const p = PALETA[v.tema];
	const texto = v.cor_texto || p.texto;
	const original = v.textura !== "eae" && !v.cor_fundo && !v.cor_fundo2 && !v.cor_texto;
	return {
		...p,
		cor: v.cor || v.cor2 || p.destaque,
		cor2: v.cor2 || v.cor || p.destaque,
		fundo: v.cor_fundo || p.fundo,
		texto,
		suave: v.cor_suave || p.suave,
		linha: original ? p.linha : rgba(texto, 0.18),
		forte: original ? p.forte : rgba(texto, 0.4),
		sobrio: !v.cor && !v.cor2,
		original,
		linhaAlfa: original ? 1 : 0.18,
		limpo: !v.cor_fundo && !v.cor_fundo2,
	};
};
const contraste = (cor) => {
	const n = Number.parseInt(cor.slice(1), 16);
	return ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 > 150 ? "#050505" : "#FFFFFF";
};

function rgba(cor, alfa) {
	const n = Number.parseInt(cor.slice(1), 16);
	return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alfa})`;
}

const cacheImg = new Map();
async function carregar(url) {
	if (!url || !/^(https:\/\/|data:image\/)/.test(url)) return null;
	if (cacheImg.has(url)) return cacheImg.get(url);
	const p = loadImage(url.startsWith("data:") ? Buffer.from(url.slice(url.indexOf(",") + 1), "base64") : url).catch(() => {
		cacheImg.delete(url);
		return null;
	});
	cacheImg.set(url, p);
	if (cacheImg.size > 400) cacheImg.delete(cacheImg.keys().next().value);
	return p;
}

function caminhoArredondado(ctx, x, y, w, h, raio) {
	const r = Math.min(raio, w / 2, h / 2);
	ctx.beginPath();
	ctx.moveTo(x + r, y);
	ctx.arcTo(x + w, y, x + w, y + h, r);
	ctx.arcTo(x + w, y + h, x, y + h, r);
	ctx.arcTo(x, y + h, x, y, r);
	ctx.arcTo(x, y, x + w, y, r);
	ctx.closePath();
}

function cover(ctx, img, x, y, w, h) {
	const e = Math.max(w / img.width, h / img.height);
	ctx.drawImage(img, x + (w - img.width * e) / 2, y + (h - img.height * e) / 2, img.width * e, img.height * e);
}

const RE_TOKEN =
	/(<a?:\w{2,32}:\d{17,20}>)|((?:\p{Regional_Indicator}{2})|(?:\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})?(?:‍\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})?)*)|(?:[0-9#*]️?⃣))/gu;

function urlEmoji(e) {
	const custom = e.match(/^<(a?):\w+:(\d+)>$/);
	if (custom) return `https://cdn.discordapp.com/emojis/${custom[2]}.png?size=64`;
	const pontos = [...e].map((c) => c.codePointAt(0).toString(16));
	const semFe0f = e.includes("‍") ? pontos : pontos.filter((p) => p !== "fe0f");
	return `https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/72x72/${semFe0f.join("-")}.png`;
}

const palavras = (s) =>
	s
		.split(/(\s+)/)
		.filter(Boolean)
		.map((p) => ({ tipo: /^\s+$/.test(p) ? "espaco" : "texto", valor: p }));

function tokens(texto) {
	const out = [];
	const linhas = String(texto ?? "").split("\n");
	linhas.forEach((linha, i) => {
		if (i > 0) out.push({ tipo: "quebra" });
		let ultimo = 0;
		for (const m of linha.matchAll(RE_TOKEN)) {
			if (m.index > ultimo) out.push(...palavras(linha.slice(ultimo, m.index)));
			out.push({ tipo: "emoji", valor: m[0] });
			ultimo = m.index + m[0].length;
		}
		if (ultimo < linha.length) out.push(...palavras(linha.slice(ultimo)));
	});
	return out;
}

function layoutTexto(ctx, tks, fonte, px, largura) {
	ctx.font = fonte;
	const emojiW = px * 1.15;
	const linhas = [[]];
	let w = 0;
	const por = (t) => {
		linhas[linhas.length - 1].push(t);
		w += t.w;
	};
	const novaLinha = () => {
		linhas.push([]);
		w = 0;
	};
	for (const t of tks) {
		if (t.tipo === "quebra") {
			novaLinha();
			continue;
		}
		if (t.tipo === "espaco") {
			if (w > 0) por({ tipo: "espaco", valor: " ", w: ctx.measureText(" ").width });
			continue;
		}
		const tw = t.tipo === "emoji" ? emojiW : ctx.measureText(t.valor).width;
		if (w + tw > largura && w > 0) novaLinha();
		if (t.tipo === "texto" && tw > largura) {
			let resto = [...t.valor];
			while (resto.length) {
				let n = resto.length;
				while (n > 1 && ctx.measureText(resto.slice(0, n).join("")).width > largura - w) n--;
				const valor = resto.slice(0, n).join("");
				por({ tipo: "texto", valor, w: ctx.measureText(valor).width });
				resto = resto.slice(n);
				if (resto.length) novaLinha();
			}
			continue;
		}
		por({ ...t, w: tw });
	}
	for (const l of linhas) while (l.length && l[l.length - 1].tipo === "espaco") l.pop();
	return linhas;
}

function ajustarTexto(ctx, F, texto, { largura, altura, max, min, peso = 500, entrelinha = 1.34 }) {
	const tks = tokens(texto);
	const pronto = (linhas, px) => ({ linhas, px, entrelinha, fonte: F(peso, px), largura, altura: linhas.length * px * entrelinha });
	for (let px = max; px >= min; px -= 2) {
		const linhas = layoutTexto(ctx, tks, F(peso, px), px, largura);
		if (linhas.length * px * entrelinha <= altura) return pronto(linhas, px);
	}
	const cabem = Math.max(1, Math.floor(altura / (min * entrelinha)));
	const linhas = layoutTexto(ctx, tks, F(peso, min), min, largura).slice(0, cabem);
	ctx.font = F(peso, min);
	const w = ctx.measureText("…").width;
	const ultima = linhas[cabem - 1];
	if (ultima) {
		while (ultima.length && ultima.reduce((a, t) => a + t.w, 0) + w > largura) ultima.pop();
		ultima.push({ tipo: "texto", valor: "…", w });
	}
	return pronto(linhas, min);
}

async function desenharTexto(ctx, { linhas, px, entrelinha, fonte, largura }, x, yTopo, cor, centro = false) {
	ctx.font = fonte;
	ctx.fillStyle = cor;
	ctx.textBaseline = "alphabetic";
	ctx.textAlign = "left";
	const alturaLinha = px * entrelinha;
	for (let i = 0; i < linhas.length; i++) {
		let cx = centro ? x + (largura - linhas[i].reduce((a, t) => a + t.w, 0)) / 2 : x;
		const base = yTopo + i * alturaLinha + (alturaLinha - px) / 2 + px * 0.82;
		for (const t of linhas[i]) {
			if (t.tipo === "emoji") {
				const img = await carregar(urlEmoji(t.valor));
				const tam = px * 1.05;
				if (img) ctx.drawImage(img, cx + (t.w - tam) / 2, base - px * 0.86, tam, tam);
			} else if (t.tipo === "texto") ctx.fillText(t.valor, cx, base);
			cx += t.w;
		}
	}
}

function linha(ctx, F, texto, { peso, max, min = max, largura = Infinity, espaco = 0, aperto = 0 }) {
	const vao = (px) => `${espaco + aperto * px}px`;
	const medir = (tks, px) => {
		ctx.font = F(peso, px);
		ctx.letterSpacing = vao(px);
		const partes = tks.map((t) => ({ ...t, w: t.tipo === "emoji" ? px * 1.15 : ctx.measureText(t.valor).width }));
		ctx.letterSpacing = "0px";
		return { partes, w: partes.reduce((a, t) => a + t.w, 0) - (partes.at(-1)?.tipo === "texto" ? espaco + aperto * px : 0) };
	};
	const juntar = (t) =>
		tokens(t.replace(/\s+/g, " ")).reduce((a, k) => {
			const ant = a[a.length - 1];
			if (k.tipo !== "emoji" && ant?.tipo === "texto") ant.valor += k.valor;
			else a.push(k.tipo === "emoji" ? k : { tipo: "texto", valor: k.valor });
			return a;
		}, []);
	const original = String(texto ?? "").trim();
	let px = max;
	let m = medir(juntar(original), px);
	while (px > min && m.w > largura) m = medir(juntar(original), --px);
	if (m.w > largura) {
		let chars = [...original];
		while (chars.length > 1 && m.w > largura) {
			chars = chars.slice(0, -1);
			m = medir(juntar(`${chars.join("").trimEnd()}…`), px);
		}
	}
	return {
		w: m.w,
		px,
		async desenhar(x, yMeio, cor, alinhar = "left") {
			let cx = alinhar === "center" ? x - m.w / 2 : alinhar === "right" ? x - m.w : x;
			const base = yMeio + (px * F.maiuscula) / 2;
			for (const t of m.partes) {
				if (t.tipo === "emoji") {
					const img = await carregar(urlEmoji(t.valor));
					if (img) ctx.drawImage(img, cx + px * 0.05, base - px * 0.88, px * 1.05, px * 1.05);
				} else {
					ctx.font = F(peso, px);
					ctx.letterSpacing = vao(px);
					ctx.fillStyle = cor;
					ctx.textAlign = "left";
					ctx.textBaseline = "alphabetic";
					ctx.fillText(t.valor, cx, base);
					ctx.letterSpacing = "0px";
				}
				cx += t.w;
			}
		},
	};
}

const rotuloDe = (ctx, F, texto, { max, min = max, largura }) =>
	F.padrao
		? linha(ctx, mono, `// ${String(texto).toUpperCase()}`, { peso: 600, max, min, largura, aperto: 0.04 })
		: linha(ctx, F, String(texto).toUpperCase(), { peso: 700, max, min, largura, aperto: 0.1 });

function caminhoAvatar(ctx, forma, cx, cy, r) {
	if (forma === "quadrado") return caminhoArredondado(ctx, cx - r, cy - r, r * 2, r * 2, 4);
	if (forma === "arredondado") return caminhoArredondado(ctx, cx - r, cy - r, r * 2, r * 2, r * 0.52);
	if (forma === "hexagono") {
		const ponto = (i) => [cx + r * 1.06 * Math.sin((i * Math.PI) / 3), cy - r * 1.06 * Math.cos((i * Math.PI) / 3)];
		ctx.beginPath();
		const [ax, ay] = ponto(0);
		const [bx, by] = ponto(1);
		ctx.moveTo((ax + bx) / 2, (ay + by) / 2);
		for (let i = 1; i <= 6; i++) ctx.arcTo(...ponto(i), ...ponto(i + 1), r * 0.2);
		return ctx.closePath();
	}
	ctx.beginPath();
	ctx.arc(cx, cy, r, 0, Math.PI * 2);
	ctx.closePath();
}

async function avatar(ctx, url, cx, cy, r, { forma = "quadrado", p, anel = 0, brilho = 0 }) {
	const img = await carregar(url);
	if (anel) {
		ctx.save();
		if (brilho) {
			ctx.shadowColor = rgba(p.cor, Math.min(1, 0.55 * brilho));
			ctx.shadowBlur = 55 * brilho;
		}
		caminhoAvatar(ctx, forma, cx, cy, r + anel * 2);
		const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
		g.addColorStop(0, p.cor);
		g.addColorStop(1, p.cor2 === p.cor ? rgba(p.cor, 0.35) : p.cor2);
		ctx.fillStyle = p.fundo;
		ctx.fill();
		ctx.shadowBlur = 0;
		ctx.shadowColor = "transparent";
		ctx.fillStyle = g;
		ctx.fill();
		caminhoAvatar(ctx, forma, cx, cy, r + anel);
		ctx.fillStyle = p.fundo;
		ctx.fill();
		ctx.restore();
	}
	ctx.save();
	caminhoAvatar(ctx, forma, cx, cy, r);
	ctx.clip();
	if (img) cover(ctx, img, cx - r * 1.06, cy - r * 1.06, r * 2.12, r * 2.12);
	else {
		ctx.fillStyle = p.vazio;
		ctx.fillRect(cx - r * 1.1, cy - r * 1.1, r * 2.2, r * 2.2);
		ctx.fillStyle = p.vazio2;
		ctx.beginPath();
		ctx.arc(cx, cy - r * 0.2, r * 0.36, 0, Math.PI * 2);
		ctx.fill();
		ctx.beginPath();
		ctx.ellipse(cx, cy + r * 0.82, r * 0.64, r * 0.56, 0, Math.PI, 0);
		ctx.fill();
	}
	ctx.restore();
	if (forma === "quadrado" && !anel) {
		caminhoArredondado(ctx, cx - r + 0.5, cy - r + 0.5, r * 2 - 1, r * 2 - 1, 4);
		ctx.strokeStyle = p.forte;
		ctx.lineWidth = 1;
		ctx.stroke();
	}
}

async function textura(ctx, W, H, tipo, cor, claro) {
	if (tipo === "nenhuma") return;
	if (tipo === "eae") {
		const lado = Math.max(H * 1.5, W * 0.62);
		ctx.save();
		ctx.globalAlpha = claro ? 0.14 : 0.17;
		ctx.fillStyle = cor;
		ctx.font = `900 ${lado * 0.28}px sans-serif`;
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		ctx.fillText("KTN", W - lado * 0.45, H * 0.42);
		ctx.restore();
		return;
	}
	ctx.save();
	ctx.strokeStyle = ctx.fillStyle = rgba(cor, claro ? 0.13 : 0.09);
	ctx.lineWidth = 1.2;
	const risco = (x1, y1, x2, y2) => {
		ctx.beginPath();
		ctx.moveTo(x1, y1);
		ctx.lineTo(x2, y2);
		ctx.stroke();
	};
	if (tipo === "grade") {
		for (let x = W % 48 / 2; x <= W; x += 48) risco(x, 0, x, H);
		for (let y = H % 48 / 2; y <= H; y += 48) risco(0, y, W, y);
	} else if (tipo === "linhas") {
		for (let x = -H; x <= W; x += 26) risco(x, H, x + H, 0);
	} else if (tipo === "pontos") {
		ctx.fillStyle = rgba(cor, claro ? 0.3 : 0.28);
		for (let y = 12; y < H; y += 24) for (let x = 12; x < W; x += 24) ctx.fillRect(x, y, 1, 1);
	} else {
		ctx.lineWidth = 1.6;
		ctx.strokeStyle = rgba(cor, claro ? 0.2 : 0.16);
		for (let i = 1; i <= 26; i++) {
			ctx.beginPath();
			for (let a = 0; a <= 64; a++) {
				const t = (a / 64) * Math.PI * 2;
				const r = i * 46 * (1 + 0.13 * Math.sin(t * 3 + i * 0.22) + 0.07 * Math.cos(t * 5 - i * 0.3));
				ctx.lineTo(W * 0.93 + r * Math.cos(t) * 1.25, H * 0.02 + r * Math.sin(t));
			}
			ctx.closePath();
			ctx.stroke();
		}
	}
	ctx.restore();
}

async function pintarFundo(ctx, W, H, v, p, urlFundo, focoX, focoY) {
	const claro = v.tema === "claro";
	ctx.fillStyle = p.fundo;
	if (v.cor_fundo2) {
		const g = ctx.createLinearGradient(0, 0, W, H);
		g.addColorStop(0, p.fundo);
		g.addColorStop(1, v.cor_fundo2);
		ctx.fillStyle = g;
	}
	ctx.fillRect(0, 0, W, H);
	const imagem = await carregar(urlFundo);
	if (imagem) {
		ctx.save();
		const sobra = v.desfoque * 3;
		if (v.desfoque) ctx.filter = `blur(${v.desfoque}px)`;
		cover(ctx, imagem, -sobra, -sobra, W + sobra * 2, H + sobra * 2);
		ctx.restore();
		ctx.fillStyle = rgba(p.fundo, v.escurecer);
		ctx.fillRect(0, 0, W, H);
	}
	if (imagem) {
		p.original = p.limpo = false;
		p.linhaAlfa = 0.24;
		p.linha = rgba(p.texto, 0.24);
		p.forte = rgba(p.texto, 0.5);
		if (!v.cor_suave) p.suave = rgba(p.texto, 0.82);
	}
	await textura(ctx, W, H, v.textura, p.cor, claro);
	if (!v.brilho) return;
	for (const [fx, fy, raio, alfa, cor] of [
		[focoX, focoY, 1.05, claro ? 0.2 : 0.26, p.cor],
		[focoX > 0.5 ? 0.04 : 0.96, 1, 1, claro ? 0.12 : 0.18, p.cor2],
	]) {
		const g = ctx.createRadialGradient(W * fx, H * fy, 0, W * fx, H * fy, H * raio);
		g.addColorStop(0, rgba(cor, Math.min(1, alfa * v.brilho)));
		g.addColorStop(1, rgba(cor, 0));
		ctx.fillStyle = g;
		ctx.fillRect(0, 0, W, H);
	}
}

const riscos = (ctx, lista) => {
	for (const [x1, y1, x2, y2] of lista) {
		const dx = x1 === x2 ? 0.5 : 0;
		const dy = y1 === y2 ? 0.5 : 0;
		ctx.moveTo(x1 + dx, y1 + dy);
		ctx.lineTo(x2 + dx, y2 + dy);
	}
};

function pintarMoldura(ctx, W, H, v, p, margem = 24, divisoes = []) {
	if (v.moldura === "nenhuma") return;
	const neon = v.moldura === "neon";
	const tom = (cor, alfa) => (p.sobrio && !neon ? p.linha : neon ? cor : rgba(cor, alfa));
	ctx.save();
	const g = ctx.createLinearGradient(0, 0, W, H);
	g.addColorStop(0, tom(p.cor, 0.45));
	g.addColorStop(1, tom(p.cor2, 0.2));
	ctx.strokeStyle = g;
	ctx.lineWidth = 1;
	ctx.globalAlpha = neon ? 0.4 : 1;
	ctx.beginPath();
	riscos(ctx, divisoes);
	ctx.stroke();
	ctx.globalAlpha = 1;
	if (neon) {
		ctx.lineWidth = 4;
		ctx.shadowColor = p.cor;
		ctx.shadowBlur = 26;
	}
	caminhoArredondado(ctx, margem + 0.5, margem + 0.5, W - margem * 2, H - margem * 2, v.moldura_raio);
	ctx.stroke();
	ctx.restore();
}

async function pilula(ctx, l, x, y, { cor, fundo, borda, padX = 18, alt = 40, raio = alt / 2, alinhar = "left" }) {
	const w = l.w + padX * 2;
	const x0 = alinhar === "right" ? x - w : alinhar === "center" ? x - w / 2 : x;
	if (fundo) {
		caminhoArredondado(ctx, x0, y, w, alt, raio);
		ctx.fillStyle = fundo;
		ctx.fill();
	}
	if (borda) {
		caminhoArredondado(ctx, x0 + 0.5, y + 0.5, w - 1, alt - 1, raio);
		ctx.strokeStyle = borda;
		ctx.lineWidth = 1;
		ctx.stroke();
	}
	await l.desenhar(x0 + padX, y + alt / 2, cor);
	return w;
}

const ALTURA = { padrao: 480, faixa: 360, alto: 630 };

async function cardBoasVindas(o) {
	const v = limparVisualBoasVindas(o.visual);
	const p = paletaDe(v);
	const F = letra(v.fonte);
	const W = 1200;
	const H = ALTURA[v.formato];
	const canvas = createCanvas(W, H);
	const ctx = canvas.getContext("2d");
	const centro = v.layout === "centro";
	const direita = v.layout === "direita";
	const M = 24;
	const servidor = v.mostrar_servidor ? String(o.servidor || "") : "";
	const faixa = v.formato === "faixa" ? 50 : 60;
	const topo = servidor || o.selo ? faixa : 0;
	const rodape = o.subtitulo ? faixa : 0;
	const y0 = M + topo;
	const y1 = H - M - rodape;
	const alt = y1 - y0;
	const anelDe = (r) => (v.avatar_anel ? Math.max(4, Math.round(r * 0.045)) : 0);
	const r = Math.round(centro ? alt * 0.21 * v.avatar_tamanho : Math.min(alt * 0.41 * v.avatar_tamanho, alt / 2 - 18 - anelDe(alt / 2) * 2));
	const anel = anelDe(r);
	const raioTotal = r + anel * 2;
	const coluna = centro ? 0 : (raioTotal + 28) * 2;
	const ax = centro ? W / 2 : direita ? W - M - coluna / 2 : M + coluna / 2;

	await pintarFundo(ctx, W, H, v, p, { avatar: o.avatar, imagem: v.fundo }[v.fundo_tipo], ax / W, centro ? 0.3 : 0.5);

	const temMoldura = v.moldura !== "nenhuma";
	const selo = o.selo ? rotuloDe(ctx, F, o.selo, { max: 18, min: 13, largura: 380 }) : null;
	ctx.save();
	if (temMoldura) {
		caminhoArredondado(ctx, M + 0.5, M + 0.5, W - M * 2, H - M * 2, v.moldura_raio);
		ctx.clip();
		if (p.limpo) {
			ctx.fillStyle = p.cartao;
			ctx.fillRect(M, M, W - M * 2, topo);
			ctx.fillRect(M, y1, W - M * 2, rodape);
		}
	}
	const wSelo = selo ? selo.w + 56 : 0;
	const xSelo = W - M - wSelo;
	if (selo) {
		ctx.fillStyle = p.sobrio ? p.cor : rgba(p.cor, 0.16);
		ctx.fillRect(xSelo, M, wSelo, topo);
	}
	ctx.restore();
	const xDiv = direita ? W - M - coluna : M + coluna;
	pintarMoldura(ctx, W, H, v, p, M, [
		...(topo ? [[M, y0, W - M, y0]] : []),
		...(rodape ? [[M, y1, W - M, y1]] : []),
		...(centro ? [] : [[xDiv, y0, xDiv, y1]]),
		...(selo && !p.sobrio ? [[xSelo, M, xSelo, y0]] : []),
	]);

	if (selo) await selo.desenhar(xSelo + 28, M + topo / 2, p.sobrio ? contraste(p.cor) : p.cor);
	if (servidor) {
		const icone = await carregar(o.servidorIcone);
		const lado = icone ? 30 : 0;
		const x = M + 28;
		const yi = M + topo / 2 - 15;
		if (icone) {
			ctx.save();
			caminhoArredondado(ctx, x, yi, lado, lado, 4);
			ctx.clip();
			cover(ctx, icone, x, yi, lado, lado);
			ctx.restore();
		}
		const dx = icone ? lado + 16 : 0;
		await rotuloDe(ctx, F, servidor, { max: 18, min: 13, largura: W - M * 2 - 56 - dx - wSelo - 24 }).desenhar(x + dx, M + topo / 2, p.suave);
	}
	if (o.subtitulo) await linha(ctx, F, o.subtitulo, { peso: 500, max: 23, min: 16, largura: W - M * 2 - 56 }).desenhar(centro ? W / 2 : M + 28, y1 + rodape / 2, p.suave, centro ? "center" : "left");

	const xt = centro ? W / 2 : direita ? M + 44 : xDiv + 44;
	const largura = centro ? W - 200 : W - M * 2 - coluna - 88;
	const montar = (k) => {
		const L = (texto, peso, max, min) => linha(ctx, F, texto, { peso, max: Math.round(max * k), min: Math.round(min * k), largura, aperto: F.aperto });
		const texto = String(o.titulo || "BEM-VINDO(A)").trim();
		let titulo = [L(texto, 800, centro ? 76 : 104, 38)];
		const pedacos = texto.split(/\s+/);
		if (pedacos.length > 1 && titulo[0].px < 58 * k) {
			const partido = pedacos.slice(1).map((_, i) => [pedacos.slice(0, i + 1).join(" "), pedacos.slice(i + 1).join(" ")]);
			const [a, b] = partido.reduce((x, y) => (Math.max(...y.map((l) => l.length)) < Math.max(...x.map((l) => l.length)) ? y : x));
			const px = Math.min(L(a, 800, 72, 30).px, L(b, 800, 72, 30).px) / k;
			titulo = [L(a, 800, px, 26), L(b, 800, px, 26)];
		}
		const altTitulo = titulo[0].px * (0.72 + (titulo.length - 1) * 1.06);
		const nome = L(o.nome, 700, centro ? 40 : 50, 26);
		const foto = centro ? { alt: raioTotal * 2 * k, depois: 30 * k } : { alt: 0, depois: 0 };
		const entre = (centro ? 32 : 40) * k;
		return { titulo, altTitulo, nome, foto, entre, total: foto.alt + foto.depois + altTitulo + entre + nome.px * 0.72 };
	};
	let k = 1;
	let bloco = montar(k);
	while (bloco.total > alt - 48 && k > 0.5) bloco = montar((k -= 0.04));
	const alinhar = centro ? "center" : "left";
	const foto = { forma: v.avatar_forma, p, anel, brilho: v.brilho };
	let y = y0 + (alt - bloco.total) / 2;
	if (centro) await avatar(ctx, o.avatar, W / 2, y + bloco.foto.alt / 2, r * k, foto);
	else await avatar(ctx, o.avatar, ax, y0 + alt / 2, r, foto);
	y += bloco.foto.alt + bloco.foto.depois;
	for (const [i, l] of bloco.titulo.entries()) await l.desenhar(xt, y + l.px * (0.36 + i * 1.06), p.texto, alinhar);
	y += bloco.altTitulo + bloco.entre;
	const xn = centro ? xt - bloco.nome.w / 2 : xt;
	const g = ctx.createLinearGradient(xn, 0, xn + Math.max(1, bloco.nome.w), 0);
	g.addColorStop(0, p.sobrio ? p.suave : p.cor);
	g.addColorStop(1, p.sobrio ? p.suave : p.cor2);
	await bloco.nome.desenhar(xt, y + bloco.nome.px * 0.36, g, alinhar);
	return canvas.toBuffer("image/png");
}

function tempoRelativo(data) {
	const s = Math.max(0, Math.floor((Date.now() - new Date(data || Date.now()).getTime()) / 1000));
	if (s < 60) return "há poucos segundos";
	const m = Math.floor(s / 60);
	if (m < 60) return `há ${m} min`;
	const h = Math.floor(m / 60);
	if (h < 24) return `há ${h} h`;
	const d = Math.floor(h / 24);
	if (d < 30) return `há ${d} dia${d > 1 ? "s" : ""}`;
	return new Date(data).toLocaleDateString("pt-BR");
}

function iconeComentario(ctx, x, y, cor, tam = 30) {
	const k = tam / 30;
	ctx.save();
	ctx.translate(x, y);
	ctx.scale(k, k);
	ctx.strokeStyle = cor;
	ctx.lineWidth = 2.6;
	ctx.lineJoin = "round";
	ctx.lineCap = "round";
	ctx.beginPath();
	ctx.moveTo(3, 0);
	ctx.lineTo(27, 0);
	ctx.quadraticCurveTo(30, 0, 30, 3);
	ctx.lineTo(30, 19);
	ctx.quadraticCurveTo(30, 22, 27, 22);
	ctx.lineTo(12, 22);
	ctx.lineTo(5, 29);
	ctx.lineTo(5, 22);
	ctx.lineTo(3, 22);
	ctx.quadraticCurveTo(0, 22, 0, 19);
	ctx.lineTo(0, 3);
	ctx.quadraticCurveTo(0, 0, 3, 0);
	ctx.stroke();
	ctx.lineWidth = 2.2;
	for (const ly of [7, 11.5, 16]) {
		ctx.beginPath();
		ctx.moveTo(7, ly);
		ctx.lineTo(23, ly);
		ctx.stroke();
	}
	ctx.restore();
}

async function cardTellonym(o) {
	const v = limparVisualTell(o.visual);
	const p = paletaDe(v);
	const F = letra(v.fonte);
	const W = v.formato === "quadrado" ? 1080 : 1200;
	const M = 40;
	const P = 40;
	const x0 = M + P;
	const x1 = W - M - P;
	const largura = x1 - x0;
	const centro = v.texto_alinhamento === "centro";
	const comentarios = v.mostrar_comentarios ? Number(o.comentarios) || 0 : null;
	const titulo = v.rotulo.trim();
	const numero = v.mostrar_numero && o.numero ? `#${o.numero}` : "";
	const servidor = v.mostrar_servidor ? String(o.servidor || "") : "";
	const temTopo = !!(titulo || numero || servidor);
	const temRodape = comentarios !== null || v.mostrar_data;

	const topo = temTopo ? 88 : M;
	const altPessoas = 128;
	const altRodape = temRodape ? 76 : 0;
	const respiro = 52;
	const altAspas = v.aspas ? 84 : 0;
	const fixo = topo + altPessoas + respiro * 2 + altAspas + altRodape + M;
	const medida = createCanvas(1, 1).getContext("2d");
	const limite = { auto: 900, padrao: 675, quadrado: 1080 }[v.formato];
	const ajuste = ajustarTexto(medida, F, o.texto, { largura, altura: limite - fixo, max: v.texto_tamanho, min: 22, peso: 600 });
	const H = v.formato === "auto" ? Math.round(Math.max(470, fixo + ajuste.altura)) : limite;

	const canvas = createCanvas(W, H);
	const ctx = canvas.getContext("2d");
	await pintarFundo(ctx, W, H, v, p, v.fundo, 0.9, 0);

	if (temTopo) {
		const meio = topo / 2 + 2;
		let x = M;
		if (titulo) {
			const l = rotuloDe(ctx, F, titulo, { max: 20, min: 15, largura: 520 });
			await l.desenhar(x, meio, p.texto);
			x += l.w + 20;
		}
		if (numero) {
			const l = linha(ctx, F.padrao ? mono : F, numero, { peso: 700, max: 18 });
			await pilula(ctx, l, x, meio - 17, { cor: p.sobrio ? contraste(p.cor) : p.cor, fundo: p.sobrio ? p.cor : rgba(p.cor, 0.16), alt: 34, padX: 12, raio: Math.min(17, v.cartao_raio) });
			x += l.w + 44;
		}
		if (servidor) await linha(ctx, F, servidor, { peso: 600, max: 20, min: 14, largura: Math.min(480, W - M - x) }).desenhar(W - M, meio, p.suave, "right");
	}

	const cw = W - M * 2;
	const ch = H - topo - M;
	const corCartao = v.cor_cartao || p.cartao;
	const yTexto = topo + altPessoas;
	const yRodape = H - M - altRodape;
	const marcados = (o.marcados || []).slice(0, 3);
	const meioX = Math.round(W / 2);
	if (v.cartao_opacidade > 0) {
		ctx.save();
		if (v.cartao_opacidade === 1 && v.cartao_raio) {
			ctx.shadowColor = v.tema === "claro" ? "rgba(0,0,0,0.12)" : "rgba(0,0,0,0.5)";
			ctx.shadowBlur = 44;
			ctx.shadowOffsetY = 14;
		}
		caminhoArredondado(ctx, M, topo, cw, ch, v.cartao_raio);
		ctx.fillStyle = rgba(corCartao, v.cartao_opacidade);
		ctx.fill();
		ctx.restore();
	}
	const g = ctx.createLinearGradient(M, topo, M + cw, topo + ch);
	g.addColorStop(0, p.sobrio ? p.linha : rgba(p.cor, 0.45));
	g.addColorStop(0.5, p.sobrio ? p.linha : rgba(p.cor, 0.16));
	g.addColorStop(1, p.sobrio ? p.linha : rgba(p.cor2, 0.35));
	ctx.strokeStyle = g;
	ctx.lineWidth = 1;
	if (v.cartao_opacidade > 0) caminhoArredondado(ctx, M + 0.5, topo + 0.5, cw, ch, v.cartao_raio);
	else ctx.beginPath();
	riscos(ctx, [[M, yTexto, W - M, yTexto], ...(temRodape ? [[M, yRodape, W - M, yRodape]] : []), ...(marcados.length ? [[meioX, topo, meioX, yTexto]] : [])]);
	ctx.stroke();

	const pc = { ...p, fundo: corCartao };
	const yAv = topo + altPessoas / 2;
	const pessoa = async (x, limiteX, fotos, legenda, nome) => {
		const r = fotos.length > 1 ? 25 : 34;
		const passo = v.avatar_forma === "quadrado" ? r * 2 + 8 : r * 1.45;
		for (let i = fotos.length - 1; i >= 0; i--) await avatar(ctx, fotos[i], x + r + passo * i, yAv, r, { forma: v.avatar_forma, p: pc, anel: fotos.length > 1 && v.avatar_forma !== "quadrado" ? 1.5 : 0 });
		const xn = x + r * 2 + passo * (fotos.length - 1) + 22;
		const espaco = limiteX - xn;
		const emDuas = linha(ctx, F, nome, { peso: 800, max: 20, aperto: F.aperto / 2 }).w > espaco;
		await rotuloDe(ctx, F, legenda, { max: 15, min: 11, largura: espaco }).desenhar(xn, yAv - (emDuas ? 31 : 19), p.suave);
		if (emDuas) return desenharTexto(ctx, ajustarTexto(ctx, F, nome, { largura: espaco, altura: 54, max: 20, min: 16, peso: 700, entrelinha: 1.25 }), xn, yAv - 14, p.texto);
		await linha(ctx, F, nome, { peso: 800, max: 30, min: 20, largura: limiteX - xn, aperto: F.aperto / 2 }).desenhar(xn, yAv + 14, p.texto);
	};
	await pessoa(x0, marcados.length ? meioX - 24 : x1, [o.autor?.avatar], o.autor ? "mandou um tell" : "mandou anonimamente", o.autor ? o.autor.nome : "Anônimo");
	if (marcados.length) await pessoa(meioX + P, x1, marcados.map((m) => m.avatar), "para", marcados.map((m) => m.nome).join(", "));

	const area = yRodape - yTexto;
	const yBloco = yTexto + (area - altAspas - ajuste.altura) / 2;
	if (v.aspas) {
		ctx.font = F(800, 170);
		ctx.fillStyle = p.cor;
		ctx.textAlign = centro ? "center" : "left";
		ctx.textBaseline = "alphabetic";
		ctx.fillText("“", centro ? W / 2 : x0 - 8, yBloco + 124);
		ctx.textAlign = "left";
	}
	await desenharTexto(ctx, ajuste, x0, yBloco + altAspas, p.texto, centro);

	if (temRodape) {
		const meio = yRodape + altRodape / 2;
		if (comentarios !== null) {
			iconeComentario(ctx, x0, meio - 11, p.sobrio ? p.suave : p.cor, 24);
			const t = comentarios ? `${comentarios} ${comentarios === 1 ? "comentário" : "comentários"}` : "Seja o primeiro a comentar";
			await linha(ctx, F, t, { peso: 600, max: 20 }).desenhar(x0 + 40, meio, p.suave);
		}
		if (v.mostrar_data) await linha(ctx, F.padrao ? mono : F, tempoRelativo(o.data), { peso: 500, max: F.padrao ? 18 : 20, aperto: F.padrao ? -0.05 : 0 }).desenhar(x1, meio, p.suave, "right");
	}
	return canvas.toBuffer("image/png");
}

const DIAS_CURTOS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
function horas(ms, segundos = false) {
	const s = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
	const m = Math.floor(s / 60);
	const seg = segundos ? ` ${s % 60}s` : "";
	return m >= 60 || segundos ? `${Math.floor(m / 60).toLocaleString("pt-BR")}h ${m % 60}m${seg}` : `${m}m`;
}

const ICONES = {
	tempo: "M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M12 6v6l4 2",
	mutado: "M12 19v3M15 9.34V5a3 3 0 0 0-5.68-1.33M16.95 16.95A7 7 0 0 1 5 12v-2M18.89 13.23A7 7 0 0 0 19 12v-2M2 2l20 20M9 9v3a3 3 0 0 0 5.12 2.12",
	surdo: "M21 14h-1.343M9.128 3.47A9 9 0 0 1 21 12v3.343M2 2l20 20M20.414 20.414A2 2 0 0 1 19 21h-1a2 2 0 0 1-2-2v-3M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 2.636-6.364",
	hoje: "M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41",
	semana: "M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM16 2v4M3 10h18M8 2v4M17 14h-6M13 18H7M7 14h.01M17 18h.01",
	mes: "M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM8 2v4M16 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01",
	ranking: "M10 14.66v1.626a2 2 0 0 1-.976 1.696A5 5 0 0 0 7 21.978M14 14.66v1.626a2 2 0 0 0 .976 1.696A5 5 0 0 1 17 21.978M18 9h1.5a1 1 0 0 0 0-5H18M4 22h16M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1zM6 9H4.5a1 1 0 0 1 0-5H6",
	sequencia: "M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z",
	grafico: "M3 3v16a2 2 0 0 0 2 2h16M18 17V9M13 17V5M8 17v-3",
	subir: "M16 7h6v6M22 7l-8.5 8.5-5-5L2 17",
	melhor: "M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z",
	meta: "M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M12 6a6 6 0 1 0 0 12a6 6 0 1 0 0-12M12 10a2 2 0 1 0 0 4a2 2 0 1 0 0-4",
	ultima: "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5M12 7v5l4 2",
	detalhes: "M3 5h.01M3 12h.01M3 19h.01M8 5h13M8 12h13M8 19h13",
};
function iconeTempo(ctx, tipo, x, y, cor, tam = 52) {
	ctx.save();
	ctx.translate(x, y);
	ctx.scale(tam / 24, tam / 24);
	ctx.translate(-12, -12);
	ctx.strokeStyle = cor;
	ctx.lineWidth = tam > 40 ? 1.7 : 2.1;
	ctx.lineCap = ctx.lineJoin = "round";
	ctx.stroke(new Path2D(ICONES[tipo]));
	ctx.restore();
}

async function cardTempoCall(o) {
	const v = limparVisualTempo(o.visual);
	const p = paletaDe(v);
	const F = letra(v.fonte);
	const W = 1200;
	const M = 40;
	const cheia = W - M * 2;
	const grade = v.cartao_raio === 0;
	const VAO = grade ? 0 : 20;
	const completo = v.formato === "completo";
	const comparativo = v.formato === "comparativo";
	const H_ = (ms) => horas(ms, v.mostrar_segundos);
	const grafico = completo && v.mostrar_grafico;
	const detalhes = completo && v.mostrar_detalhes;
	const meta = v.mostrar_metas && (o.meta || o.metaTexto);
	const ALT = { topo: grade ? 192 : 160, tempos: 168, meio: 308, meta: o.meta ? 132 : 80 };
	const linhas = comparativo ? ["tempo", "mutado", "surdo"].filter((l) => v[`mostrar_linha_${l}`]) : [];
	const altCab = v.mostrar_datas ? 92 : 64;
	const altLinha = v.mostrar_barras ? 132 : 104;
	const entre = grade ? 0 : 16;
	const altColunas = altCab + linhas.length * (altLinha + entre);
	const assinatura = v.assinatura.trim().replace(/\{servidor\}/g, o.servidor || "");
	const assinaturaEmbaixo = !!assinatura && (v.assinatura_lado === "esquerda" || comparativo || (v.mostrar_posicao && !!o.posicao));
	const H = Math.round((assinaturaEmbaixo ? v.assinatura_tamanho * 0.95 : 0) + M * 2 + ALT.topo + VAO + (comparativo ? altColunas : ALT.tempos) + (grafico || detalhes ? VAO + ALT.meio : 0) + (meta ? VAO + ALT.meta : 0));

	const canvas = createCanvas(W, H);
	const ctx = canvas.getContext("2d");
	await pintarFundo(ctx, W, H, v, p, { avatar: o.avatar, imagem: v.fundo }[v.fundo_tipo], 0.08, 0.05);
	pintarMoldura(ctx, W, H, v, p, 18);

	const comBrilho = (l) => ({
		...l,
		async desenhar(...a) {
			ctx.save();
			if (v.texto_brilho) {
				ctx.shadowColor = rgba(v.cor_borda || p.cor, v.texto_brilho);
				ctx.shadowBlur = 22 * v.texto_brilho;
			}
			await l.desenhar(...a);
			ctx.restore();
		},
	});
	const L = (t, peso, max, min = max, largura = Infinity) => comBrilho(linha(ctx, F, t, { peso, max, min, largura, aperto: peso >= 800 ? F.aperto * 0.9 : 0 }));
	const R = (t, max, min, largura) => comBrilho(rotuloDe(ctx, F, t, { max, min, largura }));
	const T = (chave, padrao) => v.textos[chave].trim() || padrao;
	const degrade = (x, w) => {
		const g = ctx.createLinearGradient(x, 0, x + Math.max(1, w), 0);
		g.addColorStop(0, p.cor);
		g.addColorStop(1, p.cor2);
		return g;
	};
	const cartao = v.cor_cartao || p.cartao;
	const inverte = grade && p.sobrio && !v.cor_cartao && !v.cor_texto && v.cartao_opacidade > 0.5;
	const corInv = contraste(p.cor);
	const suaveInv = rgba(corInv, 0.66);
	const quadros = [];
	const divisas = [];
	const painel = (x, y, w, h, { destaque = false, invertido = false, vazado = false } = {}) => {
		if (grade) quadros.push([x, y, w, h]);
		if (invertido) {
			ctx.fillStyle = p.cor;
			ctx.fillRect(x, y, w, h);
			return;
		}
		if (v.cartao_opacidade > 0 && !vazado) {
			caminhoArredondado(ctx, x, y, w, h, v.cartao_raio);
			ctx.fillStyle = rgba(cartao, v.cartao_opacidade);
			ctx.fill();
			if (destaque && !p.sobrio) {
				const g = ctx.createLinearGradient(x, y, x + w, y + h);
				g.addColorStop(0, rgba(p.cor, 0.22));
				g.addColorStop(1, rgba(p.cor2, 0.03));
				ctx.fillStyle = g;
				ctx.fill();
			}
		}
		if (!grade && v.borda_espessura > 0) {
			ctx.save();
			caminhoArredondado(ctx, x, y, w, h, v.cartao_raio);
			ctx.strokeStyle = v.cor_borda || (destaque && !p.sobrio ? rgba(p.cor, 0.4) : p.linha);
			ctx.lineWidth = v.borda_espessura;
			if (v.borda_brilho) {
				ctx.shadowColor = v.cor_borda || p.cor;
				ctx.shadowBlur = 30 * v.borda_brilho;
			}
			ctx.stroke();
			ctx.restore();
		}
	};
	const fecharGrade = () => {
		if (!grade || !v.borda_espessura) return;
		const folha = createCanvas(W, H);
		const cf = folha.getContext("2d");
		cf.beginPath();
		for (const [x, y, w, h] of quadros) cf.rect(x + 0.5, y + 0.5, w, h);
		riscos(cf, divisas);
		cf.strokeStyle = v.cor_borda || (p.linhaAlfa < 1 ? p.texto : p.linha);
		cf.lineWidth = v.borda_espessura;
		cf.stroke();
		ctx.save();
		ctx.globalAlpha = v.cor_borda ? 1 : p.linhaAlfa;
		if (v.borda_brilho) {
			ctx.shadowColor = v.cor_borda || p.cor;
			ctx.shadowBlur = 30 * v.borda_brilho;
		}
		ctx.drawImage(folha, 0, 0);
		ctx.restore();
	};
	const corIcone = v.cor_icone || (p.sobrio ? p.suave : p.cor);
	const icone = (tipo, x, y, tam, cor = corIcone) => {
		if (!v.mostrar_icones) return 0;
		iconeTempo(ctx, tipo, x + tam / 2, y, cor, tam);
		return tam + tam * 0.5;
	};
	const rotulo = async (tipo, t, x, y, largura, cor = p.suave, corIc = corIcone) => {
		const dx = v.mostrar_icones ? 32 : 0;
		if (grade) icone(tipo, x + largura - 22, y, 22, corIc);
		else icone(tipo, x, y, 20, corIc);
		await R(t, 15, 11, largura - dx).desenhar(x + (grade ? 0 : dx), y, cor);
	};

	let y = M;
	const meioTopo = y + ALT.topo / 2;
	const r = Math.round(62 * v.avatar_tamanho);
	if (grade) {
		painel(M, y, cheia, ALT.topo, { vazado: p.limpo && !v.cor_cartao });
		divisas.push([M + ALT.topo, y, M + ALT.topo, y + ALT.topo]);
	}
	const quadrado = v.avatar_forma === "quadrado";
	await avatar(ctx, o.avatar, grade ? M + ALT.topo / 2 : M + r + 8, meioTopo, r, { forma: v.avatar_forma, p, anel: quadrado ? 0 : 4, brilho: v.brilho * 0.7 });
	const xt = grade ? M + ALT.topo + 36 : M + r * 2 + 44;
	const posicao = v.mostrar_posicao && o.posicao ? o.posicao.toLocaleString("pt-BR") : "";
	const pos = comparativo ? L(H_(o.total), 900, 62, 34, 380) : posicao ? L(`#${posicao}`, 900, 88, 44, 250) : null;
	const posSub = comparativo ? L(posicao ? `${T("total", "Tempo total")} · #${posicao} no ranking` : T("total", "Tempo total"), 600, 18, 13, 350) : pos ? L(`de ${o.participantes.toLocaleString("pt-BR")} no ranking`, 600, 18) : null;
	const dxPos = v.mostrar_icones ? 30 : 0;
	const wPos = pos ? Math.ceil(Math.max(pos.w, posSub.w + dxPos)) : 0;
	const folga = grade ? 36 : 4;
	const xPos = W - M - folga - wPos;
	if (pos && grade) divisas.push([Math.round(xPos - folga), y, Math.round(xPos - folga), y + ALT.topo]);
	const lt = (pos ? xPos - folga : W - M) - xt - 36;
	const sobre = [v.rotulo.trim(), v.mostrar_servidor ? String(o.servidor || "") : ""].filter(Boolean).join(" · ");
	const temStatus = v.mostrar_call && (o.call || o.ultima);
	const yn = meioTopo + (temStatus ? (sobre ? -2 : -20) : sobre ? 16 : 0);
	if (sobre) {
		const marca = v.mostrar_servidor ? await carregar(o.servidorIcone) : null;
		if (marca) {
			ctx.save();
			caminhoArredondado(ctx, xt, yn - 63, 26, 26, grade ? 4 : 8);
			ctx.clip();
			cover(ctx, marca, xt, yn - 63, 26, 26);
			ctx.restore();
		}
		const dx = marca ? 38 : 0;
		await R(sobre, 15, 11, lt - dx).desenhar(xt + dx, yn - 50, p.suave);
	}
	const nome = L(o.nome, 900, 48, 22, lt);
	await nome.desenhar(xt, yn, p.texto);
	if (v.mostrar_usuario && o.usuario && lt - nome.w > 120) await L(`@${o.usuario}`, 500, 20, 15, lt - nome.w - 16).desenhar(xt + nome.w + 16, yn + 7, p.suave);
	if (temStatus) {
		const ys = yn + 53;
		if (o.call) {
			const l = L(`Em call agora · ${o.call.canal} · ${H_(o.call.tempo)}`, 700, 18, 13, lt - 54);
			const w = l.w + 52;
			const raio = grade ? 0 : 19;
			caminhoArredondado(ctx, xt + 0.5, ys - 18.5, w, 37, raio);
			if (p.sobrio) {
				ctx.strokeStyle = p.forte;
				ctx.lineWidth = 1;
				ctx.stroke();
			} else {
				ctx.fillStyle = rgba(p.cor, 0.15);
				ctx.fill();
			}
			ctx.save();
			ctx.fillStyle = p.cor;
			if (v.brilho) {
				ctx.shadowColor = p.cor;
				ctx.shadowBlur = 12 * v.brilho;
			}
			if (grade) ctx.fillRect(xt + 16, Math.round(ys) - 4, 8, 8);
			else {
				ctx.beginPath();
				ctx.arc(xt + 20, ys, 5, 0, Math.PI * 2);
				ctx.fill();
			}
			ctx.restore();
			await l.desenhar(xt + 36, ys, p.cor);
		} else {
			const dx = icone("ultima", xt, ys, 20);
			await L(`Última call ${tempoRelativo(o.ultima.quando)}${o.ultima.canal ? ` em ${o.ultima.canal}` : ""}`, 500, 20, 14, lt - dx).desenhar(xt + dx, ys, p.suave);
		}
	}
	if (pos) {
		await pos.desenhar(xPos, meioTopo - 16, degrade(xPos, pos.w));
		icone(comparativo ? "tempo" : "ranking", xPos, meioTopo + 46, 20);
		await posSub.desenhar(xPos + dxPos, meioTopo + 46, p.suave);
	}
	y += ALT.topo + VAO;
	if (assinatura) {
		ctx.save();
		const fonte = ASSINATURA[v.assinatura_fonte];
		const escreve = (px) => (fonte ? `${px}px ${fonte}, serif` : F(800, px));
		let px = v.assinatura_tamanho;
		ctx.font = escreve(px);
		while (px > 20 && ctx.measureText(assinatura).width > 420) ctx.font = escreve(--px);
		ctx.fillStyle = v.cor_assinatura || p.cor;
		ctx.textAlign = v.assinatura_lado === "direita" ? "right" : "left";
		ctx.textBaseline = "alphabetic";
		if (!p.original) {
			ctx.shadowColor = rgba(p.fundo, 0.6);
			ctx.shadowBlur = 10;
		}
		const dentro = grade && !assinaturaEmbaixo ? 24 : 4;
		ctx.fillText(assinatura, v.assinatura_lado === "direita" ? W - M - dentro : M + 4, assinaturaEmbaixo ? H - M + 4 : M + ALT.topo - (grade ? 22 : -4));
		ctx.restore();
	}
	if (comparativo) {
		await colunas();
		y += altColunas - (linhas.length ? entre : 0);
	} else {
		await totais();
		y += ALT.tempos;
	}

	async function colunas() {
		const nomes = { semana: ["Esta semana", "Semana passada"], dia: ["Hoje", "Ontem"], mes: ["Este mês", "Mês passado"] }[v.comparar];
		const legenda = { tempo: T("linha_tempo", "Tempo em call"), mutado: T("linha_mutado", "Tempo mutado"), surdo: T("linha_surdo", "Fone desligado") };
		const [atual, anterior] = o.comparacao || [];
		if (!atual || !anterior) return;
		const wLeg = v.mostrar_icones ? 268 : 220;
		const wVar = v.mostrar_variacao ? 152 : 0;
		const w = (cheia - wLeg - wVar) / 2;
		const xs = [M + wLeg, M + wLeg + w];
		if (grade) {
			painel(M, y, cheia, altCab);
			for (const x of [...xs, ...(wVar ? [xs[1] + w] : [])]) divisas.push([x, y, x, y + altColunas]);
			if (inverte) painel(xs[0], y, w, altCab, { invertido: true });
		}
		for (const [i, d] of [atual, anterior].entries()) {
			const x = xs[i] + 28;
			const claro = !i && inverte;
			const meio = y + altCab / 2;
			await L(T(i ? "coluna_anterior" : "coluna_atual", nomes[i]), 800, 26, 16, w - 56).desenhar(x, v.mostrar_datas ? meio - 14 : meio, claro ? corInv : i ? p.suave : p.texto);
			if (v.mostrar_datas) await comBrilho(linha(ctx, F.padrao ? mono : F, d.datas, { peso: 500, max: 16, min: 12, largura: w - 56 })).desenhar(x, meio + 18, claro ? suaveInv : p.suave);
		}
		let yl = y + altCab;
		for (const l of linhas) {
			painel(M, yl, cheia, altLinha, { destaque: l === "tempo" });
			const meio = yl + altLinha / 2;
			const dx = v.mostrar_icones ? 48 : 0;
			if (v.mostrar_icones) iconeTempo(ctx, l, M + 28 + 14, meio, corIcone, 28);
			await L(legenda[l], 700, 20, 13, wLeg - 44 - dx).desenhar(M + 28 + dx, meio, l === "tempo" ? p.texto : p.suave);
			const maior = Math.max(atual[l], anterior[l], 1);
			for (const [i, d] of [atual, anterior].entries()) {
				const x = xs[i] + 28;
				const wb = w - 56;
				await L(H_(d[l]), i ? 700 : 900, i ? 34 : 44, 20, wb).desenhar(x, v.mostrar_barras ? meio - 14 : meio, i ? p.suave : p.texto);
				if (!v.mostrar_barras) continue;
				const yb = Math.round(meio + 30);
				const raio = grade ? 0 : 4;
				caminhoArredondado(ctx, x, yb, wb, 8, raio);
				ctx.fillStyle = rgba(p.texto, 0.12);
				ctx.fill();
				if (d[l] > 0) {
					caminhoArredondado(ctx, x, yb, Math.max(8, (wb * d[l]) / maior), 8, raio);
					ctx.fillStyle = i ? rgba(p.cor, 0.4) : degrade(x, wb);
					ctx.fill();
				}
			}
			if (wVar) {
				const bruto = anterior[l] ? Math.round(((atual[l] - anterior[l]) / anterior[l]) * 100) : null;
				const dif = bruto === -100 && atual[l] ? -99 : bruto;
				const t = dif === null ? (atual[l] ? "novo" : "igual") : dif === 0 ? "igual" : `${dif > 0 ? "+" : "−"}${Math.min(999, Math.abs(dif))}%`;
				const destaque = l === "tempo" && atual[l] > anterior[l];
				const lv = L(t, 800, grade ? 26 : 20);
				const cx = xs[1] + w + wVar / 2;
				if (grade) await lv.desenhar(cx, meio, destaque ? p.cor : p.suave, "center");
				else await pilula(ctx, lv, cx, meio - 21, { cor: destaque ? p.cor : p.texto, fundo: destaque ? rgba(p.cor, 0.16) : rgba(p.texto, 0.09), alt: 42, alinhar: "center" });
			}
			yl += altLinha + entre;
		}
	}

	async function totais() {
		const wTotal = v.mostrar_periodos ? 430 : cheia;
		const vizinho = v.mostrar_vizinho && o.vizinho;
		const corSuave = inverte ? suaveInv : p.suave;
		const corIc = v.cor_icone || (inverte ? corInv : corIcone);
		painel(M, y, wTotal, ALT.tempos, { destaque: true, invertido: inverte });
		await rotulo("tempo", T("total", "Tempo total"), M + 28, y + 36, wTotal - 56, corSuave, corIc);
		const total = L(H_(o.total), 900, 62, 34, wTotal - 56);
		await total.desenhar(M + 28, y + (vizinho ? 88 : 102), inverte ? corInv : degrade(M + 28, total.w));
		if (vizinho) {
			const dv = icone("subir", M + 28, y + 138, 20, corIc);
			await L(`Faltam ${horas(o.vizinho.falta)} para passar ${o.vizinho.nome}`, 500, 18, 13, wTotal - 56 - dv).desenhar(M + 28 + dv, y + 138, corSuave);
		}
		if (!v.mostrar_periodos) return;
		const w = (cheia - wTotal - VAO * 3) / 3;
		const lista = [["hoje", T("hoje", "Hoje"), o.hoje], ["semana", T("semana", "Esta semana"), o.semana], ["mes", T("mes", "Este mês"), o.mes]];
		const px = Math.min(...lista.map(([, , ms]) => L(H_(ms), 800, 40, 20, w - 48).px));
		for (const [i, [tipo, t, ms]] of lista.entries()) {
			const x = M + wTotal + VAO + i * (w + VAO);
			painel(x, y, w, ALT.tempos);
			await rotulo(tipo, t, x + 24, y + 36, w - 48);
			await L(H_(ms), 800, px, 20, w - 48).desenhar(x + 24, y + 90, p.texto);
			const parte = o.total ? Math.min(100, (ms / o.total) * 100) : 0;
			await L(`${parte > 0 && parte < 1 ? "menos de 1" : Math.round(parte)}% do total`, 500, 17, 13, w - 48).desenhar(x + 24, y + 138, p.suave);
		}
	}

	if (grafico || detalhes) {
		y += VAO;
		const dias = o.dias.slice(-v.dias_grafico);
		const maior = dias.reduce((a, d) => (d.tempo > (a?.tempo || 0) ? d : a), null);
		const media = dias.length ? dias.reduce((a, d) => a + d.tempo, 0) / dias.length : 0;
		const wLado = detalhes ? (grafico ? (grade ? 460 : 380) : cheia) : 0;
		const wGraf = grafico ? cheia - (detalhes ? wLado + VAO : 0) : 0;
		const curto = (dia) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
		if (grafico) {
			painel(M, y, wGraf, ALT.meio);
			await rotulo("grafico", T("grafico", `Últimos ${dias.length} dias`), M + 28, y + 36, wGraf - 56);
			const base = y + ALT.meio - 52;
			const teto = y + 96;
			const x0 = M + 28;
			const passo = (wGraf - 56) / dias.length;
			const bw = Math.max(4, Math.round(Math.min(44, passo * 0.64)));
			const max = Math.max(maior?.tempo || 0, 3600_000);
			ctx.fillStyle = p.linha;
			ctx.fillRect(x0, base, wGraf - 56, 1);
			for (const [i, d] of dias.entries()) {
				const cx = x0 + passo * (i + 0.5);
				const hoje = i === dias.length - 1;
				const h = d.tempo ? Math.max(4, Math.round(((base - teto) * d.tempo) / max)) : 0;
				if (h) {
					const xb = Math.round(cx - bw / 2);
					const raio = grade ? 0 : Math.min(6, bw / 2, h);
					ctx.beginPath();
					ctx.moveTo(xb, base);
					ctx.arcTo(xb, base - h, xb + bw / 2, base - h, raio);
					ctx.arcTo(xb + bw, base - h, xb + bw, base, raio);
					ctx.lineTo(xb + bw, base);
					ctx.closePath();
					ctx.fillStyle = hoje || d === maior ? p.cor : rgba(p.cor, 0.32);
					ctx.fill();
				}
				if (h && d === maior) await L(horas(d.tempo), 700, 16).desenhar(Math.min(M + wGraf - 60, Math.max(x0 + 32, cx)), base - h - 18, p.texto, "center");
				const cada = dias.length > 14 ? 5 : dias.length > 7 ? 2 : 1;
				if ((dias.length - 1 - i) % cada === 0) {
					const semana = DIAS_CURTOS[new Date(`${d.dia}T12:00:00Z`).getUTCDay()];
					const texto = hoje ? "hoje" : dias.length <= 7 ? semana : curto(d.dia);
					const l = comBrilho(linha(ctx, F.padrao ? mono : F, texto, { peso: 600, max: 14 }));
					await l.desenhar(Math.min(cx, M + wGraf - 28 - l.w / 2), base + 25, hoje ? p.texto : p.suave, "center");
				}
			}
			if (!maior) await L("Sem tempo registrado nesses dias", 500, 20).desenhar(M + wGraf / 2, (base + teto) / 2, p.suave, "center");
		}
		if (detalhes) {
			const x = W - M - wLado;
			painel(x, y, wLado, ALT.meio);
			const topoLista = grade ? 68 : 56;
			await rotulo("detalhes", T("detalhes", "Detalhes"), x + 28, y + (grade ? topoLista / 2 : 36), wLado - 56);
			const itens = [
				["grafico", "Média por dia", horas(media)],
				["melhor", "Melhor dia", maior ? `${horas(maior.tempo)} · ${curto(maior.dia)}` : "-"],
				["sequencia", "Dias seguidos", o.sequencia ? `${o.sequencia} ${o.sequencia === 1 ? "dia" : "dias"}` : "-"],
				["mutado", "Mutado", horas(o.mutado)],
				["surdo", "Fone desligado", horas(o.surdo)],
			];
			const alt = (ALT.meio - topoLista - (grade ? 0 : 10)) / itens.length;
			for (const [i, [tipo, t, valor]] of itens.entries()) {
				const yi = y + topoLista + alt * i;
				const meio = yi + alt / 2;
				if (grade) divisas.push([x, yi, x + wLado, yi]);
				else if (i) {
					ctx.fillStyle = p.linha;
					ctx.fillRect(x + 28, yi, wLado - 56, 1);
				}
				const val = L(valor, 700, 20, 15, 200);
				await val.desenhar(x + wLado - 28, meio, p.texto, "right");
				const dx = icone(tipo, x + 28, meio, 20);
				await L(t, 500, 19, 13, wLado - 56 - val.w - 14 - dx).desenhar(x + 28 + dx, meio, p.suave);
			}
		}
		y += ALT.meio;
	}

	if (meta) {
		y += VAO;
		painel(M, y, cheia, ALT.meta);
		const xi = M + 28;
		const x = xi + icone(o.meta ? "meta" : "ranking", xi, o.meta ? y + 44 : y + ALT.meta / 2, 26);
		if (!o.meta) await L(o.metaTexto, 600, 21, 15, cheia - 100).desenhar(x, y + ALT.meta / 2, p.texto);
		else {
			const m = o.meta;
			const falta = L(`faltam ${horas(m.falta)}`, 700, 20);
			await falta.desenhar(W - M - 28, y + 44, p.texto, "right");
			const t = L(`${T("meta", "Próxima meta")}: ${m.nome}`, 800, 24, 16, cheia - 100 - falta.w - 300);
			await t.desenhar(x, y + 44, p.texto);
			const corCargo = /^#[0-9a-f]{6}$/i.test(m.cor || "") && m.cor !== "#000000" ? m.cor : p.cor;
			if (m.cargo) await pilula(ctx, L(m.cargo, 700, 16, 12, 210), x + t.w + 18, y + 27, { cor: corCargo, fundo: rgba(corCargo, 0.16), alt: 34, padX: 14, raio: grade ? 0 : 17 });
			const pct = Math.min(100, Math.max(0, m.pct));
			const lp = L(`${pct}%`, 800, 24);
			const wb = cheia - 56 - 84;
			const altBarra = grade ? 12 : 16;
			const yb = y + 92 - altBarra / 2;
			const raio = grade ? 0 : 8;
			caminhoArredondado(ctx, xi, yb, wb, altBarra, raio);
			ctx.fillStyle = rgba(p.texto, 0.12);
			ctx.fill();
			if (pct) {
				caminhoArredondado(ctx, xi, yb, Math.max(altBarra, (wb * pct) / 100), altBarra, raio);
				ctx.fillStyle = degrade(xi, wb);
				ctx.fill();
			}
			await lp.desenhar(W - M - 28, y + 92, p.cor, "right");
		}
	}
	fecharGrade();
	return canvas.toBuffer("image/png");
}

module.exports = { cardBoasVindas, cardTellonym, cardTempoCall, carregarImagem: carregar, TEMA };
