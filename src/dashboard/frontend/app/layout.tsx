import "./globals.css";
import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthProvider } from "@/hooks/use-auth";
import { DashboardWrapper } from "@/components/DashboardWrapper";
import { ConfirmarHost } from "@/components/Confirmar";
import { DicaGlobal } from "@/components/DicaGlobal";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

const texto = Inter({ subsets: ["latin"], variable: "--fonte-texto" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--fonte-mono" });

export const metadata: Metadata = {
	title: { default: "Konteiner", template: "%s · Konteiner" },
	description:
		"Bot de Discord de código aberto: proteção, moderação, tickets, VIP e social, com um painel para deixar do seu jeito.",
};

export default function RootLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<html lang="pt-BR" suppressHydrationWarning className="h-full">
			<body className={`${texto.variable} ${mono.variable} h-full font-sans`} suppressHydrationWarning>
				<ThemeProvider
					attribute="class"
					defaultTheme="dark"
					storageKey="konteiner:tema"
					themes={["light", "dark"]}
				>
					<TooltipProvider delayDuration={200}>
						<AuthProvider>
							<DashboardWrapper>{children}</DashboardWrapper>
						</AuthProvider>
					</TooltipProvider>
					<Toaster />
					<DicaGlobal />
					<ConfirmarHost />
				</ThemeProvider>
			</body>
		</html>
	);
}
