const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const PASTA_CERTIFICADOS = path.join(__dirname, "certificados");

const HOSTS_QUE_EXIGEM_CERTIFICADO = [/\.squareweb\.app$/i];

function hostsDaUrl(uri) {
	const semEsquema = String(uri || "").replace(/^mongodb(\+srv)?:\/\//i, "");
	const autoridade = semEsquema.split(/[/?]/)[0];
	const semCredenciais = autoridade.slice(autoridade.lastIndexOf("@") + 1);
	return semCredenciais
		.split(",")
		.map((h) => h.replace(/^\[|\]?(:\d+)?$/g, "").trim().toLowerCase())
		.filter(Boolean);
}

function lerCertificados(origem = PASTA_CERTIFICADOS) {
	if (!fs.existsSync(origem)) return [];
	const arquivos = fs.statSync(origem).isDirectory()
		? fs.readdirSync(origem)
				.filter((arq) => arq.toLowerCase().endsWith(".pem"))
				.map((arq) => path.join(origem, arq))
		: [origem];
	return arquivos
		.map((arquivo) => {
			try {
				const x509 = new crypto.X509Certificate(fs.readFileSync(arquivo));
				return { arquivo, x509 };
			} catch {
				return null;
			}
		})
		.filter(Boolean);
}

function opcoesTls(uri, origem = process.env.MONGO_CERT_PATH || PASTA_CERTIFICADOS) {
	const hosts = hostsDaUrl(uri);
	if (hosts.length === 0) return { opcoes: {}, certificado: null };

	const agora = Date.now();
	const cert = lerCertificados(origem).find(
		({ x509 }) =>
			hosts.every((h) => x509.checkHost(h)) &&
			new Date(x509.validTo).getTime() > agora
	);
	if (cert) {
		return {
			opcoes: {
				tls: true,
				tlsCertificateKeyFile: cert.arquivo,
				tlsCAFile: cert.arquivo,
			},
			certificado: cert.arquivo,
		};
	}

	const exige = hosts.some((h) => HOSTS_QUE_EXIGEM_CERTIFICADO.some((re) => re.test(h)));
	return {
		opcoes: {},
		certificado: null,
		erro: exige
			? `O banco (${hosts.join(", ")}) exige certificado, mas nenhum .pem válido para ele foi encontrado em ${origem}. Envie o arquivo junto com o deploy.`
			: undefined,
	};
}

module.exports = { opcoesTls, hostsDaUrl, PASTA_CERTIFICADOS };
