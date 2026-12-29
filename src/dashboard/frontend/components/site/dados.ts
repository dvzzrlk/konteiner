export const LINKS = {
	discord: "https://discord.gg/3yDztqUhX7",
	codigo: "https://github.com/brunnoxw/eaebot",
};

export type ComandoBot = { nome: string; descricao: string; tipo: string; grupo: string; uso: string };

export type SituacaoBot = "carregando" | "online" | "fora";

const barra = (nome: string, descricao: string): ComandoBot => ({ nome, descricao, tipo: "slash", grupo: "geral", uso: nome });

export const COMANDOS_PADRAO: ComandoBot[] = [
	barra("/addemoji", "Adiciona um ou vários emojis ao servidor"),
	barra("/auditoria", "Mostra o que um membro fez ou sofreu no registro de auditoria"),
	barra("/avatar", "Mostra o avatar de um usuário"),
	barra("/ban", "Banir um usuário"),
	barra("/blacklist", "Abre o painel da blacklist"),
	barra("/castigar", "Usado para castigar membros do servidor"),
	barra("/chat", "Mostra quantas mensagens você (ou alguém) mandou no chat"),
	barra("/clear", "Limpa mensagens do canal com filtros"),
	barra("/cupula", "Dê ou tire seus cargos especiais dos membros"),
	barra("/familia", "Sistema de gerenciamento da sua família"),
	barra("/groles", "Gerencie os seus cargos ou de outros membros do servidor"),
	barra("/historico", "Mostra os castigos, bans e kicks que uma pessoa já levou"),
	barra("/kick", "Expulsa um membro do servidor"),
	barra("/lock", "Tranca um canal: os membros param de mandar mensagem"),
	barra("/nuke", "Recria o canal atual"),
	barra("/ping", "Veja a latência do bot e da API"),
	barra("/primeiradama", "Veja, adicione e remova suas primeiras damas"),
	barra("/recrutamento", "Seu link de recrutamento, seus recrutados e o ranking"),
	barra("/setvip", "Concede VIP para alguém do servidor"),
	barra("/tell", "Mande uma mensagem anônima para alguém do servidor"),
	barra("/tempocall", "Mostra o tempo em calls de voz do usuário"),
	barra("/ticket", "Comandos do ticket atual"),
	barra("/unlock", "Destranca um canal trancado"),
	barra("/vip", "Gerencia seu VIP ativo no servidor"),
];

export type Canal = {
	id: string;
	nome: string;
	grupo: string;
	assunto: string;
	cena?: NomeCena;
	quando?: string;
};

export type Cena = {
	chave: NomeCena;
	comando: string;
	autor: "Alyson" | "Leo";
	opcoes: [string, string][];
};

export type NomeCena = "ping" | "chat" | "tempocall" | "castigar" | "primeiradama" | "tell" | "tickets" | "boasvindas" | "antinuke";

export const CANAIS: Canal[] = [
	{ id: "comandos", nome: "comandos", grupo: "Geral", assunto: "Digite / e escolha um comando" },
	{ id: "boas-vindas", nome: "boas-vindas", grupo: "Geral", assunto: "Quem entra aparece aqui", cena: "boasvindas", quando: "19:02" },
	{ id: "tellonym", nome: "tellonym", grupo: "Geral", assunto: "Mensagens anônimas com /tell", cena: "tell", quando: "20:47" },
	{ id: "tickets", nome: "tickets", grupo: "Geral", assunto: "Fale com a equipe", cena: "tickets", quando: "08:00" },
	{ id: "logs-protecao", nome: "logs-protecao", grupo: "Staff", assunto: "O que o bot barrou", cena: "antinuke", quando: "03:14" },
];

export const CENAS: Cena[] = [
	{ chave: "tempocall", comando: "/tempocall", autor: "Alyson", opcoes: [] },
	{ chave: "primeiradama", comando: "/primeiradama", autor: "Leo", opcoes: [] },
	{ chave: "castigar", comando: "/castigar", autor: "Alyson", opcoes: [["membro", "@leo"], ["motivo", "Flood no chat"], ["tempo", "1 hora"]] },
	{ chave: "chat", comando: "/chat", autor: "Alyson", opcoes: [] },
	{ chave: "ping", comando: "/ping", autor: "Alyson", opcoes: [] },
];

export type Grupo = {
	nome: string;
	treta: string;
	resposta: string;
	comandos: string[];
	sistemas: [string, string][];
};

export const GRUPOS: Grupo[] = [
	{
		nome: "Proteção",
		treta: "Tentaram derrubar o servidor de madrugada.",
		resposta: "O bot barra na hora, tira o poder de quem tentou e recria o que apagaram. Você acorda e só lê o log.",
		comandos: ["/ban", "/kick", "/blacklist", "/blcargo", "/auditoria"],
		sistemas: [
			["Proteção do Servidor", "Anti-Nuke para cargos e canais, contra bots, contas fakes, spam, menções, webhooks e ações em massa."],
			["Sistema de Recriação", "Recria cargos, canais e categorias apagados sem permissão e guarda backups da estrutura."],
			["Proteção de Cargos", "Define quem pode dar cada cargo e barra quem tenta burlar."],
			["Proteção de Voz", "Quem desconecta, move ou silencia os outros recebe aviso. Passou do limite, perde os cargos."],
			["Bans & Blacklists", "Limite de bans e kicks por cargo, ranking da staff e blacklist de membros e cargos."],
			["Whitelist Global", "Uma lista só para liberar alguém em todos os sistemas marcados."],
		],
	},
	{
		nome: "Servidor",
		treta: "Flood, link suspeito e gente nova perdida.",
		resposta: "Quem chega é recebido, quem passa do ponto leva castigo e tudo fica anotado.",
		comandos: ["/castigar", "/historico", "/lock", "/clear", "/groles", "/cupula"],
		sistemas: [
			["Boas-vindas & Adeus", "Mensagem com ou sem card, DM para quem entrou e aviso de saída."],
			["Moderação", "Flood, links, convites, caps, palavras e regex, com avisos e punição."],
			["Logs", "Mensagens, membros, cargos, canais e voz, cada evento com a sua chave."],
			["Verificação", "Quem chega pede acesso e a staff aprova ou nega."],
			["Autorole e Cargos por Botão", "Cargo ao entrar, ao impulsionar ou ao clicar."],
			["Call Control", "O primeiro a entrar vira dono da call e pode trancar, limitar e expulsar."],
			["Calls Automáticas", "Mantém calls vazias prontas: cria e apaga conforme o pessoal entra e sai."],
			["Unmute", "Quem foi mutado tira o próprio mute por botão ou call, com tempo de espera."],
			["Contadores e Mensagens Automáticas", "Canais que mostram números e avisos que se repetem sozinhos."],
		],
	},
	{
		nome: "Tickets",
		treta: "A DM da staff virou SAC.",
		resposta: "Cada pedido abre uma conversa privada, chama só quem resolve e vira arquivo quando fecha.",
		comandos: ["/ticket"],
		sistemas: [
			["Categorias", "Cada uma com equipe e formulário de até 5 perguntas."],
			["Departamentos", "O ticket chama só quem resolve e pode ser transferido."],
			["Transcript", "A conversa vira um arquivo quando o ticket fecha."],
			["Ranking da equipe", "Uma mensagem fixa que se atualiza com quem mais atende."],
		],
	},
	{
		nome: "VIPs",
		treta: "Ninguém lembra quando o VIP vence.",
		resposta: "O bot lembra. Entrega o cargo, avisa antes de vencer e recolhe no dia certo.",
		comandos: ["/setvip", "/vip"],
		sistemas: [
			["Tipos de VIP", "Cada um com duração e cargo próprios."],
			["Renovação", "Soma dias pelo painel, sem perder o que faltava."],
			["Aviso antes de vencer", "DM alguns dias antes. Venceu, o cargo sai."],
			["Call e cargo do membro", "Com o /vip, o membro cria e ajusta a própria call e o próprio cargo."],
		],
	},
	{
		nome: "Social",
		treta: "O chat morreu e só sobrou o “bom dia”.",
		resposta: "Mensagem anônima, família, primeira-dama e um Instagram só do servidor. Assunto não falta.",
		comandos: ["/primeiradama", "/tell", "/familia", "/instaconfig"],
		sistemas: [
			["Primeira Dama", "Limite por cargo, e o bot tira o cargo quando quem deu sai do servidor."],
			["Tellonym", "Mensagem anônima em imagem, com curtida, comentário e aprovação."],
			["Família", "Cargo e call próprios, com ranking de membros e de gente em call."],
			["Instagram e Influencers", "Posts dentro do servidor, com curtidas e comentários."],
		],
	},
	{
		nome: "Staff",
		treta: "Tem staff que só tem o cargo.",
		resposta: "Tempo em call, mensagens e recrutamento contados. Dá para ver quem está ajudando de verdade.",
		comandos: ["/chat", "/tempocall", "/rankcall", "/recrutamento"],
		sistemas: [
			["Tempo em Call", "Total, semana e mês em um card, com metas que dão cargo."],
			["Movimentação de Chat", "Conta mensagens com filtro contra farm e dá cargo por meta."],
			["Migração", "O líder pede, a equipe aprova e o bot cria um convite só para o grupo."],
			["Recrutamento", "Link pessoal, meta e cargo para quem traz gente."],
		],
	},
];
