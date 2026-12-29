import type { SyntheticEvent } from "react";
import Link from "next/link";
import { Crown, Github, Instagram, RefreshCw, Twitter, UserRound, WifiOff } from "lucide-react";
import { Secao } from "@/components/site/Secao";
import { EmptyState } from "@/components/dash-ui";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface Desenvolvedor {
	id?: string;
	id_discord?: string;
	nome: string;
	username?: string;
	global_name?: string;
	avatar?: string;
	instagram?: string;
	github?: string;
	twitter?: string;
	frase_fav?: string;
	cargos?: { nome: string; url_badge: string; id: string }[];
	badges?: ({ name: string; url: string; popup: string } | null)[];
	user_status?: { status: string; img: string };
}

const STATUS: Record<string, string> = { online: "Online", idle: "Ausente", dnd: "Não perturbe", offline: "Offline" };

const esconder = (e: SyntheticEvent<HTMLImageElement>) => {
	e.currentTarget.style.display = "none";
};

function LinhaDev({ dev }: { dev: Desenvolvedor }) {
	const nome = dev.nome || dev.global_name || dev.username || "Dev";
	const cargos = dev.cargos || [];
	const badges = (dev.badges || []).flatMap((b) => (b ? [b] : [])).slice(0, 4);
	const status = dev.user_status?.status;
	const redes = [
		{ nome: "GitHub", icone: Github, usuario: dev.github?.trim(), base: "https://github.com/" },
		{ nome: "Instagram", icone: Instagram, usuario: dev.instagram?.trim(), base: "https://instagram.com/" },
		{ nome: "Twitter", icone: Twitter, usuario: dev.twitter?.trim(), base: "https://twitter.com/" },
	].filter((r) => r.usuario);

	return (
		<li className="grid border-b border-border last:border-b-0 sm:grid-cols-[200px_1fr] lg:grid-cols-[260px_1fr]">
			<div className="border-b border-border bg-card p-5 sm:border-b-0 sm:border-r sm:p-7">
				<Avatar className="aspect-square h-28 w-28 sm:h-auto sm:w-full">
					<AvatarImage src={dev.avatar} alt={nome} className="object-cover" />
					<AvatarFallback className="bg-primary text-5xl font-extrabold uppercase text-primary-foreground sm:text-7xl">{nome[0]}</AvatarFallback>
				</Avatar>
			</div>
			<div className="flex min-w-0 flex-col justify-between gap-7 p-5 sm:p-7">
				<div>
					<div className="flex flex-wrap items-center gap-x-4 gap-y-2">
						<h3 className="titulo break-words">{nome}</h3>
						{badges.length > 0 && (
							<span className="flex items-center gap-1">
								{badges.map((b) => (
									<img key={b.name} src={b.url} alt={b.name} title={b.popup} className="h-5 w-5 object-contain" onError={esconder} />
								))}
							</span>
						)}
						{status && (
							<span className={cn("rotulo flex items-center gap-2", status === "offline" ? "text-muted-foreground" : "text-foreground")}>
								{dev.user_status?.img && <img src={dev.user_status.img} alt="" className="h-3.5 w-3.5" onError={esconder} />}
								{STATUS[status] || status}
							</span>
						)}
					</div>
					{dev.username?.trim() && <p className="mt-1 font-mono text-sm text-muted-foreground">@{dev.username}</p>}
					<p className="mt-5 max-w-xl text-lg leading-relaxed">“{dev.frase_fav || `${cargos[0]?.nome || "Dev"} do Konteiner`}”</p>
				</div>
				<div className="flex flex-wrap items-end justify-between gap-5">
					<ul className="flex flex-wrap gap-1.5">
						{cargos.map((c) => (
							<li key={c.id} className="flex items-center gap-2 border border-border px-2.5 py-1.5 text-xs font-semibold">
								{c.nome.toLowerCase().includes("owner") ? (
									<Crown className="h-3.5 w-3.5" />
								) : (
									<img src={c.url_badge} alt="" className="h-3.5 w-3.5 object-contain brightness-0 dark:invert" onError={esconder} />
								)}
								{c.nome}
							</li>
						))}
					</ul>
					<div className="flex gap-2">
						{redes.map((r) => (
							<Button key={r.nome} asChild variant="outline" size="icon" className="h-11 w-11">
								<Link href={`${r.base}${r.usuario}`} target="_blank" aria-label={`${r.nome} de ${nome}`} title={r.nome}>
									<r.icone className="h-4 w-4" />
								</Link>
							</Button>
						))}
					</div>
				</div>
			</div>
		</li>
	);
}

export function Equipe({ equipe, carregando, erro, onRepetir }: { equipe: Desenvolvedor[]; carregando: boolean; erro: boolean; onRepetir: () => void }) {
	return (
		<Secao id="equipe" titulo="Quem fez isso aqui." texto="A culpa é dessa galera, tanto do que funciona quanto dos bugs.">
			{carregando ? (
				<div role="status" className="grid animate-pulse border border-border sm:grid-cols-[200px_1fr] lg:grid-cols-[260px_1fr]">
					<span className="sr-only">Carregando a equipe</span>
					<div className="border-b border-border p-5 sm:border-b-0 sm:border-r sm:p-7">
						<div className="aspect-square w-28 bg-muted sm:w-full" />
					</div>
					<div className="space-y-4 p-5 sm:p-7">
						<div className="h-8 w-1/2 bg-muted" />
						<div className="h-4 w-1/4 bg-muted" />
						<div className="h-5 w-4/5 bg-muted" />
					</div>
				</div>
			) : erro ? (
				<EmptyState
					icon={WifiOff}
					title="Não deu para carregar a equipe"
					description="O bot pode estar desligado. Tente de novo em instantes."
					action={
						<Button variant="outline" onClick={onRepetir}>
							<RefreshCw className="mr-2 h-4 w-4" />
							Tentar de novo
						</Button>
					}
				/>
			) : equipe.length === 0 ? (
				<EmptyState icon={UserRound} title="Nenhum desenvolvedor encontrado" />
			) : (
				<ul className="border border-border">
					{equipe.map((dev) => (
						<LinhaDev key={dev.id || dev.id_discord} dev={dev} />
					))}
				</ul>
			)}
		</Secao>
	);
}
