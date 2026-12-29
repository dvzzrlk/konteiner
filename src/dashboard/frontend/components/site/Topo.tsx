import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Adesivos } from "@/components/site/Adesivos";
import { LARGURA } from "@/components/site/Secao";
import { Button } from "@/components/ui/button";

export function Topo() {
	return (
		<section className="pontos relative overflow-hidden border-b border-border">
			<div className={`${LARGURA} relative pb-14 pt-14 lg:flex lg:min-h-[min(760px,calc(100vh-64px))] lg:flex-col lg:justify-center lg:py-20`}>
				<h1 className="font-extrabold tracking-[-0.05em]">
					<span className="balao surgir inline-block bg-primary px-[0.18em] pb-[0.1em] text-[clamp(84px,17vw,216px)] leading-[0.95] text-primary-foreground">KTN</span>
					<span className="surgir mt-[0.8em] block lg:mt-[0.6em] text-[clamp(44px,7vw,88px)] leading-[0.98]" style={{ animationDelay: "120ms" }}>
						Esse bot é seu.
					</span>
				</h1>
				<p className="surgir mt-6 max-w-[34rem] text-lg leading-relaxed text-muted-foreground" style={{ animationDelay: "200ms" }}>
					Bot de Discord de código aberto. Pega de graça, liga no seu servidor e deixa do seu jeito pelo painel.
				</p>
				<div className="surgir mt-9 flex flex-col gap-3 sm:flex-row" style={{ animationDelay: "260ms" }}>
					<Button asChild variant="cartazVazado" size="lg" className="h-14 bg-background px-7">
						<Link href="/dashboard">
							Abrir o painel
							<ArrowRight className="ml-3 h-4 w-4" />
						</Link>
					</Button>
				</div>
				<Adesivos className="relative mt-12 h-72 lg:absolute lg:inset-0 lg:mt-0 lg:h-auto" />
			</div>
		</section>
	);
}
