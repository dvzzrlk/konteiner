"use client";

import "./globals.css";
import { useEffect, type CSSProperties } from "react";
import { TelaCheia } from "@/components/marca/TelaCheia";
import { Button } from "@/components/ui/button";

const FONTES = { "--fonte-texto": "system-ui", "--fonte-mono": "ui-monospace" } as CSSProperties;

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
	useEffect(() => {
		console.error(error);
	}, [error]);

	useEffect(() => {
		try {
			const tema = localStorage.getItem("konteiner:tema");
			const claro = tema === "light" || (tema === "system" && window.matchMedia("(prefers-color-scheme: light)").matches);
			document.documentElement.classList.toggle("light", claro);
			document.documentElement.classList.toggle("dark", !claro);
		} catch {}
	}, []);

	return (
		<html lang="pt-BR" suppressHydrationWarning>
			<body className="font-sans" style={FONTES}>
				<TelaCheia rotulo="erro" titulo="Algo deu errado" descricao="O painel não conseguiu abrir. Tente de novo.">
					<Button onClick={reset} variant="cartaz" size="lg" className="w-full">
						Tentar de novo
					</Button>
				</TelaCheia>
			</body>
		</html>
	);
}
