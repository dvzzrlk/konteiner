import Link from "next/link";
import { LINKS, type SituacaoBot } from "@/components/site/dados";
import { LARGURA } from "@/components/site/Secao";
import { Marca } from "@/components/marca/Logo";
import { Rotulo } from "@/components/marca/Rotulo";
import { cn } from "@/lib/utils";

const COLUNAS = [
	{
		titulo: "produto",
		links: [
			{ href: "/dashboard", label: "Painel" },
			{ href: "/comandos", label: "Comandos" },
			{ href: "/#recursos", label: "O que ele faz" },
			{ href: "/#instalar", label: "Como instalar" },
		],
	},
	{
		titulo: "comunidade",
		links: [
			{ href: LINKS.codigo, label: "Código-fonte" },
			{ href: "/#equipe", label: "Equipe" },
			{ href: LINKS.discord, label: "Discord e suporte" },
		],
	},
];

const SITUACAO: Record<SituacaoBot, string> = {
	carregando: "Falando com o bot",
	online: "Bot respondendo",
	fora: "Bot sem resposta",
};

export function Rodape({ situacao }: { situacao: SituacaoBot }) {
	return (
		<footer>
			<div className={`${LARGURA} grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-12 lg:py-16`}>
				<div className="sm:col-span-2 lg:col-span-6">
					<Link href="/" className="inline-flex">
						<Marca tamanho={44} />
					</Link>
					<p className="mt-5 max-w-sm text-sm leading-relaxed text-muted-foreground">Bot de Discord de código aberto. Pega, usa e muda do seu jeito.</p>
				</div>
				{COLUNAS.map((coluna) => (
					<nav key={coluna.titulo} aria-label={coluna.titulo} className="lg:col-span-3">
						<Rotulo className="mb-3">{coluna.titulo}</Rotulo>
						<ul>
							{coluna.links.map((l) => (
								<li key={l.label}>
									<Link
										href={l.href}
										target={l.href.startsWith("http") ? "_blank" : undefined}
										className="inline-block py-2 text-sm font-semibold underline-offset-[6px] hover:underline"
									>
										{l.label}
									</Link>
								</li>
							))}
						</ul>
					</nav>
				))}
			</div>
			<div className="border-t border-border">
				<div className={`${LARGURA} flex flex-col gap-3 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between`}>
					<span role="status" className="rotulo flex items-center gap-2">
						<span aria-hidden className={cn("h-1.5 w-1.5", situacao === "online" ? "bg-primary" : situacao === "fora" ? "bg-destructive" : "border border-muted-foreground")} />
						{SITUACAO[situacao]}
					</span>
					<span>Konteiner · Feito no Brasil</span>
				</div>
			</div>
		</footer>
	);
}
