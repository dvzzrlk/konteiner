"use client";

import { useState } from "react";
import type { NomeCena } from "@/components/site/dados";
import { CARDS, Mensagem } from "@/components/site/Mensagem";
import { Secao } from "@/components/site/Secao";
import { Campo, Segmentos } from "@/components/dash-ui";
import { cn } from "@/lib/utils";

type Tipo = Extract<NomeCena, "boasvindas" | "tell" | "tempocall">;

export function PreviaCard() {
	const [tipo, setTipo] = useState<Tipo>("tempocall");
	const [modelo, setModelo] = useState(0);

	return (
		<Secao titulo="Deixa com a sua cara." texto="Clica num modelo e vê o card mudar. No painel dá para trocar cor, fonte, fundo e texto, ou mandar sem imagem nenhuma.">
			<div className="grid border border-border lg:grid-cols-12">
				<div className="space-y-6 border-b border-border bg-card p-5 sm:p-7 lg:col-span-5 lg:border-b-0 lg:border-r">
					<Campo label="Mensagem">
						<Segmentos opcoes={[{ id: "tempocall", label: "Tempo em call" }, { id: "boasvindas", label: "Boas-vindas" }, { id: "tell", label: "Tellonym" }]} valor={tipo} onChange={setTipo} />
					</Campo>
					<Campo label="Modelo">
						<div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
							{CARDS.map((c, i) => (
								<button key={c.nome} type="button" aria-pressed={i === modelo} onClick={() => setModelo(i)} className={cn("border p-2 text-left transition-colors", i === modelo ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-forte")}>
									<img src={c[tipo].src} width={c[tipo].largura} height={c[tipo].altura} alt="" loading="lazy" className="h-auto w-full" />
									<span className="mt-2 block text-sm font-semibold">{c.nome}</span>
								</button>
							))}
						</div>
					</Campo>
				</div>
				<div className="flex min-w-0 flex-col justify-center bg-background py-4 lg:col-span-7 lg:min-h-[600px]">
					<Mensagem cena={tipo} quando="Hoje às 21:30" imagem={CARDS[modelo][tipo]} uso={tipo === "tempocall" ? { autor: "Alyson", comando: "/tempocall" } : undefined} />
				</div>
			</div>
		</Secao>
	);
}
