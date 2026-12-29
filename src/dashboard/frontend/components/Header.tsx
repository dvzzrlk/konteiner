"use client";

import { useAuth } from "@/hooks/use-auth";
import {
	LogIn,
	User,
	Settings,
	LogOut,
	LayoutDashboard,
	ChevronDown,
	Menu,
	Home,
	Terminal,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useSidebarOptional } from "@/contexts/SidebarContext";
import { cn } from "@/lib/utils";
import { Marca } from "@/components/marca/Logo";

const getAvatarUrl = (user: any) => {
	if (!user?.avatar) return "";
	if (user.avatar.startsWith("http")) return user.avatar;
	return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`;
};
const getUserInitials = (user: any) => {
	if (!user?.name) return "U";
	return user.name
		.split(" ")
		.map((n: string) => n[0])
		.join("")
		.toUpperCase()
		.slice(0, 2);
};

const homeNav = [
	{ href: "/comandos", label: "Comandos", icon: Terminal },
	{ href: "/dashboard", label: "Painel", icon: LayoutDashboard },
];

export function SimpleHeader() {
	const { user, isLoading, isAuthenticated, login, logout } = useAuth();
	const pathname = usePathname();
	const isDashboardRoute = pathname?.startsWith("/dashboard");
	const isHomePage = pathname === "/";

	const sidebarContext = useSidebarOptional();

	return (
		<header className={cn("fixed right-0 top-0 z-50 border-b border-border bg-background", isDashboardRoute && isAuthenticated ? "left-0 md:left-64" : "left-0")}>
			<nav className="flex h-16 items-center justify-between gap-3 px-4 md:px-6" aria-label="Principal">
						<div className="flex items-center gap-2 sm:gap-3 min-w-0">
							{isDashboardRoute && sidebarContext && (
								<Button
									variant="ghost"
									size="icon"
									className="md:hidden"
									aria-label="Abrir o menu do painel"
									onClick={sidebarContext.toggleSidebar}
								>
									<Menu className="h-5 w-5" />
								</Button>
							)}

							{!isDashboardRoute && (
								<DropdownMenu>
									<DropdownMenuTrigger asChild>
										<Button variant="outline" size="icon" className="border-border md:hidden" aria-label="Abrir o menu">
											<Menu className="h-5 w-5" />
										</Button>
									</DropdownMenuTrigger>
									<DropdownMenuContent align="start" sideOffset={11} className="w-[calc(100vw-2rem)] max-w-sm divide-y divide-border border-forte p-0 md:hidden">
										{homeNav.map((item) => (
											<DropdownMenuItem key={item.href} asChild>
												<Link href={item.href} className="h-14 cursor-pointer px-4 text-base font-bold">
													<item.icon className="mr-3 h-4 w-4" />
													{item.label}
												</Link>
											</DropdownMenuItem>
										))}
									</DropdownMenuContent>
								</DropdownMenu>
							)}

							<Link href="/" className={cn("shrink-0", isDashboardRoute && isAuthenticated && "md:hidden")}>
								<Marca tamanho={38} />
							</Link>

							{!isDashboardRoute && (
								<div className="hidden md:flex items-center gap-1 ml-2 lg:ml-6">
									{homeNav.map((item) => (
										<Link
											key={item.href}
											href={item.href}
											aria-current={pathname === item.href ? "page" : undefined}
											className={cn("px-3 py-2 text-sm font-semibold transition-colors hover:text-foreground", pathname === item.href ? "text-foreground underline decoration-2 underline-offset-[6px]" : "text-muted-foreground")}
										>
											{item.label}
										</Link>
									))}
								</div>
							)}
							{isDashboardRoute && isAuthenticated && <p className="hidden min-w-0 truncate font-mono text-xs text-muted-foreground lg:block">{pathname}</p>}
						</div>

						<div className="flex items-center gap-2 sm:gap-3 shrink-0">
							<ThemeToggle />

							{isLoading ? (
								<div role="status" className="h-10 w-16 animate-pulse border border-border bg-card md:w-40">
									<span className="sr-only">Carregando sua conta</span>
								</div>
							) : isAuthenticated && user ? (
								<DropdownMenu>
									<DropdownMenuTrigger asChild>
										<Button
											variant="ghost"
											className="gap-2 border-border bg-card px-2 hover:border-forte sm:px-3"
											aria-label="Abrir o menu da sua conta"
										>
											<Avatar className="h-7 w-7">
												<AvatarImage src={getAvatarUrl(user)} alt={user.name} />
												<AvatarFallback className="text-xs font-semibold bg-secondary text-foreground">
													{getUserInitials(user)}
												</AvatarFallback>
											</Avatar>
											<div className="hidden md:flex flex-col items-start min-w-0 leading-tight">
												<span className="text-sm font-semibold truncate max-w-[140px]">
													{user.name}
												</span>
												<span className="max-w-[140px] truncate font-mono text-[11px] font-medium text-muted-foreground">
													@{user.username}
												</span>
											</div>
											<ChevronDown className="h-4 w-4 text-muted-foreground" />
										</Button>
									</DropdownMenuTrigger>
									<DropdownMenuContent
										className="w-60 border-forte p-1.5"
										align="end"
										sideOffset={10}
										forceMount
									>
										<DropdownMenuLabel className="font-normal p-2">
											<div className="flex items-center gap-3">
												<Avatar className="h-10 w-10">
													<AvatarImage src={getAvatarUrl(user)} alt={user.name} />
													<AvatarFallback className="bg-secondary text-foreground font-bold text-sm">
														{getUserInitials(user)}
													</AvatarFallback>
												</Avatar>
												<div className="flex flex-col min-w-0">
													<p className="text-sm font-semibold leading-none truncate">
														{user.name}
													</p>
													<p className="text-xs text-muted-foreground mt-1 truncate">
														@{user.username}
													</p>
												</div>
											</div>
										</DropdownMenuLabel>
										<DropdownMenuSeparator className="bg-border" />
										{!isDashboardRoute && (
											<DropdownMenuItem asChild>
												<Link href="/dashboard" className="h-10 cursor-pointer">
													<LayoutDashboard className="mr-2 h-4 w-4" />
													Painel
												</Link>
											</DropdownMenuItem>
										)}
										{!isHomePage && (
											<DropdownMenuItem asChild>
												<Link href="/" className="h-10 cursor-pointer">
													<Home className="mr-2 h-4 w-4" />
													Página inicial
												</Link>
											</DropdownMenuItem>
										)}
										<DropdownMenuItem asChild>
											<Link href="/dashboard/profile" className="h-10 cursor-pointer">
												<User className="mr-2 h-4 w-4" />
												Perfil
											</Link>
										</DropdownMenuItem>
										<DropdownMenuItem asChild>
											<Link href="/dashboard/settings" className="h-10 cursor-pointer">
												<Settings className="mr-2 h-4 w-4" />
												Configurações
											</Link>
										</DropdownMenuItem>
										<DropdownMenuSeparator className="bg-border" />
										<DropdownMenuItem
											onClick={() => logout()}
											className="h-10 cursor-pointer text-destructive focus:bg-destructive focus:text-destructive-foreground"
										>
											<LogOut className="mr-2 h-4 w-4" />
											Sair
										</DropdownMenuItem>
									</DropdownMenuContent>
								</DropdownMenu>
							) : (
								<Button
									variant="cartaz"
									className="px-3 sm:px-4"
									onClick={login}
								>
									<LogIn className="h-4 w-4 mr-2" />
									<span className="hidden sm:inline">Entrar com Discord</span>
									<span className="sm:hidden">Entrar</span>
								</Button>
							)}
						</div>
					</nav>
		</header>
	);
}
