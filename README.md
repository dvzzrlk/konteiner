<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/assets/marca/konteiner-logo-branco.svg">
  <img src="src/assets/marca/konteiner-logo-preto.svg" alt="KTN" width="140">
</picture>

# Konteiner

**Plataforma de gestão para servidores de Discord: bot, API e painel web em um só projeto.**

> Projeto baseado no [eaebot original](https://github.com/brunnoxw/eaebot), conforme a licença.

Proteção anti-nuke, moderação, tickets, sistemas sociais, VIP, staff e um editor visual de mensagens, tudo configurado pelo painel.

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-0a0a0a?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![discord.js](https://img.shields.io/badge/discord.js-14-0a0a0a?style=flat-square&logo=discord&logoColor=white)](https://discord.js.org/)
[![Next.js](https://img.shields.io/badge/Next.js-15-0a0a0a?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%208-0a0a0a?style=flat-square&logo=mongodb&logoColor=white)](https://mongoosejs.com/)
[![Licença](https://img.shields.io/badge/licença-konteiner-0a0a0a?style=flat-square)](LICENSE)

</div>

## Como funciona

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagramas/resumo-escuro.svg">
  <img src="docs/diagramas/resumo-claro.svg" alt="Como o Konteiner funciona: comandos chegam pelo Discord ao bot, e ajustes chegam pelo painel à API. Os dois usam os mesmos sistemas de proteção, moderação, tickets, VIP, social e auditoria, e os dados ficam no MongoDB." width="100%">
</picture>

Cada instalação cuida de **um servidor**. O que você muda no painel vale na hora, sem reiniciar o bot.

<details>
<summary>Ver o diagrama completo do projeto</summary>
<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagramas/projeto-escuro.svg">
  <img src="docs/diagramas/projeto-claro.svg" alt="Arquitetura do Konteiner: pessoas usam o Discord ou o painel, que chegam ao bot e à API no mesmo processo Node.js, com regras compartilhadas, MongoDB e serviços externos." width="100%">
</picture>

</details>

<details>
<summary>Ver o diagrama do banco de dados</summary>
<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagramas/banco-escuro.svg">
  <img src="docs/diagramas/banco-claro.svg" alt="Diagrama do banco de dados do Konteiner, com 78 coleções agrupadas por área e ligadas ao servidor pelo guildID." width="100%">
</picture>

</details>

## O que tem

| Área | Sistemas |
| --- | --- |
| **Proteção** | Anti-nuke, ações em massa, recriação de canais e cargos, proteção de cargos e de voz, whitelist global |
| **Moderação** | Moderação automática, bans, kicks, castigos, blacklists, logs e auditoria |
| **Servidor** | Verificação, boas-vindas, autorole, cargos por botão, contadores, mensagens automáticas e calls |
| **Suporte** | Tickets com departamentos, avaliação e transcript, migração e recrutamento |
| **Social** | Tellonym, Instagram, influencers, famílias e primeira-dama |
| **Staff e VIP** | Tempo em call, movimentação de chat, metas, rankings e VIP com expiração |

As mensagens do bot são editáveis no painel, com prévia e arrastar e soltar.

## Comandos

| Área | Comandos |
| --- | --- |
| **Moderação** | `/ban` `/unban` `/kick` `/castigar` `/removercastigo` `/historico` `/lock` `/unlock` `/clear` `/nuke` `/blacklist` `/blcargo` `/auditoria` |
| **Cargos** | `/groles` `/cupula` |
| **Suporte** | `/ticket` `/recrutamento` |
| **Social** | `/primeiradama` `/tell` `/familia` `/setfamily` `/rankfamilia` `/addinfluencer` `/instaconfig` |
| **Staff** | `/chat` `/tempocall` `/rankcall` `/ranktempocall` |
| **VIP** | `/vip` `/setvip` |
| **Utilidades** | `/avatar` `/addemoji` `/ping` `/eval` |

Os principais também funcionam com prefixo (`!` por padrão).

## Instalar

Você precisa de [Node.js](https://nodejs.org/) 20 ou mais recente, MongoDB 6 ou mais recente e uma aplicação no [Discord Developer Portal](https://discord.com/developers/applications).

**1. Baixe o projeto**

```bash
git clone https://github.com/brunnoxw/eaebot.git
cd eaebot
npm run install:all
```

**2. Prepare o bot no Discord**

- Em **Bot**, copie o token, ative **Server Members** e **Message Content** e desmarque **Public Bot**.
- Em **OAuth2**, copie o Client Secret e cadastre a URL de retorno `http://localhost/callback`.
- Convide o bot com os escopos `bot` e `applications.commands` e a permissão de **Administrador**.
- Deixe o cargo do bot acima dos cargos que ele vai dar ou proteger.

**3. Crie os arquivos de configuração e preencha os dois**

```bash
cp .env.example .env.local
cp src/dashboard/frontend/.env.example src/dashboard/frontend/.env.local
```

**4. Inicie**

```bash
npm run dev:all
```

O terminal mostra cada parte iniciando e avisa quando estiver tudo certo. O painel abre em `http://localhost:3000`. Entre com uma conta listada em `DEVS`, libere a equipe em **Permissões** e ligue os sistemas no **Início**.

## Configuração

| Variável | Obrigatória | Descrição |
| --- | :---: | --- |
| `TOKEN` | sim | Token do bot |
| `ID_BOT` | sim | ID da aplicação |
| `ID_SERVIDOR` | sim | Servidor administrado pela instalação |
| `DATABASE` | sim | String de conexão do MongoDB; na Square Cloud, `MONGO_URL` também é aceito |
| `DEVS` | sim | IDs dos donos, separados por vírgula |
| `CLIENT_SECRET`, `SCOPES`, `REDIRECT_URI` | sim | Login com Discord |
| `JWT_SECRET` e `SESSION_SECRET` | sim | Segredos aleatórios, diferentes entre si |
| `API_KEY_EAE` | não | Chave do serviço que consulta redes sociais |
| `PORT` | não | Porta da API, `80` por padrão |
| `PREFIX` | não | Prefixo dos comandos de mensagem |
| `COR_EMBED` | não | Cor padrão das mensagens, sempre entre aspas |
| `ENVIAR_EMOJIS_APP` | não | Com `true`, sincroniza `src/assets/emojis` com a aplicação |
| `FRONTEND_SEPARADO` | não | Com `true`, o painel roda fora do processo do bot. Para servir tudo junto, deixe vazia |
| `FRONTEND_URL` e `API_URL` | não | Endereços públicos do painel e da API |

O banco configurado agora se chama `konteiner`. O MongoDB não transfere dados do banco antigo automaticamente; migre as coleções antes de iniciar se precisar manter os dados existentes.

Gere cada segredo com:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

No `.env.local` do painel, informe o endereço da API (`NEXT_PUBLIC_BACKEND_URL` e `NEXT_PUBLIC_API_URL`) e o ID do servidor (`NEXT_PUBLIC_GUILD_ID`).

Se o MongoDB exigir certificado, coloque o `.pem` em `src/database/certificados/`.

## Hospedar

Em uma VPS, com [PM2](https://pm2.keymetrics.io/):

```bash
npm run install:all
npm run build:frontend
pm2 start src/index.js --name konteiner
pm2 start "npm run start:frontend" --name konteiner-painel
```

Use HTTPS e troque `REDIRECT_URI`, `FRONTEND_URL`, `API_URL` e os endereços do painel pelos públicos. Para a Square Cloud, os arquivos `squarecloud.config` do bot e do painel já estão prontos.

Na Square Cloud, publique a raiz do projeto como a aplicação do bot/API e `src/dashboard/frontend` como uma segunda aplicação. Antes de `npm run build:frontend`, configure `NEXT_PUBLIC_BACKEND_URL`, `NEXT_PUBLIC_API_URL` e `NEXT_PUBLIC_GUILD_ID` com os valores de produção; envie o build `.next` junto com o painel, sem `node_modules` ou arquivos `.env.local`. A aplicação do bot/API aceita `MONGO_URL` e `MONGO_CERT_PATH` definidos ao conectar um MongoDB da Square Cloud.

## Atualizar

Quando sai uma versão nova, o bot avisa os donos por DM, no painel e no terminal. Pare o bot, rode e ligue de novo:

```bash
git pull
npm run install:all
npm run build:frontend
```

Suas configurações ficam no banco e no `.env.local`, que não são alterados. Veja se o `.env.example` ganhou alguma variável nova.

## Problemas comuns

Quando algo falha, o terminal mostra o motivo, como resolver e em qual arquivo foi. Para ver tudo o que o bot faz por dentro, rode `npm run dev:all -- --verbose`.

<details>
<summary><strong>"Acesso negado" depois do login</strong></summary>

A tela mostra o ID da conta e o motivo. Confira se o ID está em `DEVS` no arquivo da **API** (e não no do painel), se o bot foi reiniciado depois da mudança e se `NEXT_PUBLIC_BACKEND_URL` aponta para a API certa.

</details>

<details>
<summary><strong>O bot encerra logo ao iniciar</strong></summary>

O terminal informa a causa. As mais comuns: `ID_BOT` diferente da aplicação do token, aplicação marcada como pública, URL de retorno do OAuth2 não cadastrada ou bot fora do servidor de `ID_SERVIDOR`.

</details>

<details>
<summary><strong>A cor ou o segredo do .env é ignorado</strong></summary>

Valores com `#` precisam de aspas, como em `COR_EMBED="#FFFFFF"`. Sem elas, o restante da linha vira comentário.

</details>

<details>
<summary><strong>Os emojis não aparecem nas mensagens</strong></summary>

Inicie com `ENVIAR_EMOJIS_APP=true` ou envie os arquivos pela página **Emojis** do painel.

</details>

## Autor

<div align="center">

<a href="https://discord.com/users/687022032726392839">
  <picture>
    <source media="(max-width: 640px) and (prefers-color-scheme: light)" srcset="https://api.eae.bio/api/discord-card/687022032726392839?tema=eae-fita&amp;layout=compacto">
    <source media="(max-width: 640px)" srcset="https://api.eae.bio/api/discord-card/687022032726392839?tema=eae-tira&amp;layout=compacto">
    <source media="(prefers-color-scheme: light)" srcset="https://api.eae.bio/api/discord-card/687022032726392839?tema=eae-fita">
    <img alt="Perfil do autor no Discord" src="https://api.eae.bio/api/discord-card/687022032726392839?tema=eae-tira" width="820">
  </picture>
</a>

</div>

## Licença

Pode usar e modificar de graça. Se publicar no GitHub um projeto feito a partir do eaebot, mencione o repositório original com link direto no começo do README. Cópias não são toleradas. Veja [LICENSE](LICENSE).
