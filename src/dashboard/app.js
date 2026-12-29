const { execSync } = require("child_process");
const express = require("express");
const session = require("express-session");
const crypto = require("crypto");
const path = require("path");
const fs = require("fs");
const { log, passo, endereco, parar } = require("../terminal");
const dev = process.env.NODE_ENV !== "production";
const pastaFrontend = path.join(__dirname, "frontend");
const usarNextJSInterno =
	!process.env.FRONTEND_SEPARADO &&
	fs.existsSync(path.join(pastaFrontend, "package.json"));
let appNext = null;
let handle = null;
function carregarNext() {
	const next = require(require.resolve("next", { paths: [pastaFrontend, __dirname] }));
	appNext = next({ dev, dir: pastaFrontend });
	handle = appNext.getRequestHandler();
}
const porta = process.env.PORT || 80;

const SESSION_SECRET =
	process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");

module.exports = async function iniciarDashboard(client) {
	passo("api").andando("carregando");
	const app = express();
	app.locals.client = client;
	app.set("trust proxy", 1);
	if (process.env.NODE_ENV === "production") {
		app.use((req, _res, next) => {
			Object.defineProperty(req, "secure", { value: true, configurable: true });
			next();
		});
	}
	app.use(express.json({ limit: "2mb" }));
	app.use(express.urlencoded({ extended: true }));

	app.use(
		session({
			secret: SESSION_SECRET,
			resave: false,
			saveUninitialized: false,
			cookie: {
				maxAge: 1000 * 60 * 60 * 24 * 7,
				httpOnly: true,
				secure: process.env.NODE_ENV === "production",
				sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
			},
		})
	);
	app.use((req, res, next) => {
		const token = req.headers.authorization?.replace("Bearer ", "");
		const hasTokenInHeader = !!req.headers.authorization;
		next();
	});
	app.use((req, res, next) => {
		res.setHeader("X-Powered-By", "Konteiner");

		let frontendUrl =
			process.env.FRONTEND_SEPARADO === "true"
				? process.env.FRONTEND_URL || "http://localhost:3000"
				: null;

		if (frontendUrl) {
			frontendUrl = frontendUrl.replace(/\/$/, "");
		}

		if (frontendUrl) {
			res.setHeader("Access-Control-Allow-Origin", frontendUrl);
		}

		res.setHeader("Access-Control-Allow-Credentials", "true");
		res.setHeader(
			"Access-Control-Allow-Methods",
			"GET, POST, PUT, PATCH, DELETE, OPTIONS"
		);
		res.setHeader(
			"Access-Control-Allow-Headers",
			"Content-Type, Authorization, X-Requested-With, Cookie"
		);

		if (req.method === "OPTIONS") {
			return res.status(200).end();
		}

		if (req.query) {
			for (let key in req.query) {
				if (Array.isArray(req.query[key])) {
					req.query[key] = req.query[key][0];
				}
			}
		}
		next();
	});

	app.use(require("./rbac").middlewareRbac);

	app.use("/views", express.static(path.join(__dirname, "views")));

	const rotasPath = path.join(__dirname, "rotas");
	let rotas = 0;
	if (fs.existsSync(rotasPath)) {
		fs.readdirSync(rotasPath).forEach((arq) => {
			app.use("/", require(path.join(rotasPath, arq)));
			rotas++;
		});
	}
	if (usarNextJSInterno && !fs.existsSync(path.join(pastaFrontend, "node_modules"))) {
		try {
			execSync("npm install", {
				cwd: path.join(__dirname, "frontend"),
				stdio: "ignore",
				shell: true,
			});
		} catch (e) {
			parar({ sistema: "painel", etapa: "api", titulo: "Não consegui instalar as dependências do painel", erro: e, dica: "Rode npm run install:all e inicie de novo." });
		}
	}
	if (usarNextJSInterno) {
		carregarNext();
		await appNext.prepare();
		app.all(/(.*)/, (req, res) => {
			return handle(req, res);
		});
	} else {
		const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";

		app.get("/", (req, res) => {
			res.send(`
				<html>
					<head><title>Konteiner Backend</title></head>
					<body>
						<h1>Konteiner Backend Running</h1>
						<p>Frontend está rodando separadamente em <a href="${frontendUrl}">${frontendUrl}</a></p>
					</body>
				</html>
			`);
		});
		app.get(
			/^(?!\/api|\/dashboard\/login|\/callback|\/logout).*/,
			(req, res) => {
				res.redirect(`${frontendUrl}${req.path}`);
			}
		);
	}
	const host = process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1";

	const abrir = () => {
		app.listen(porta, host, async (e) => {
			if (e) {
				passo("api").falhou(`porta ${porta} indisponível`);
				log.erro("api", `Não consegui abrir a porta ${porta}`, e);
				return;
			}
			const local = `http://localhost${String(porta) === "80" ? "" : `:${porta}`}`;
			passo("api").ok(`${rotas} rotas`);
			if (usarNextJSInterno) endereco("Painel", local);
			else {
				if (process.env.KONTEINER_TERMINAL !== "1" && process.env.FRONTEND_URL) endereco("Painel", process.env.FRONTEND_URL);
				endereco("API", local);
			}
			await fetch(`http://127.0.0.1:${porta}`).catch(() => {});
		});
	};
	if (client.isReady?.()) abrir();
	else client.once("clientReady", abrir);
};
