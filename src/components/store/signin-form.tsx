"use client";

import { signIn } from "next-auth/react";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

function authErrorMessage(code: string | null | undefined) {
  switch (code) {
    case "CredentialsSignin":
      return "Email ou mot de passe incorrect.";
    case "AccessDenied":
      return "Accès refusé. Ce compte n’est pas autorisé.";
    case "Configuration":
      return "Erreur de configuration du serveur. Réessayez plus tard.";
    case "OAuthAccountNotLinked":
      return "Cet email est déjà lié à un autre mode de connexion.";
    case "Callback":
    case "OAuthCallback":
      return "Échec de la connexion. Réessayez.";
    case "SessionRequired":
      return "Connectez-vous pour continuer.";
    default:
      return code ? "Connexion impossible. Vérifiez vos identifiants." : "";
  }
}

export function SignInForm() {
  const params = useSearchParams();
  const callbackUrl = params.get("callbackUrl") || "/";
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const fromUrl = authErrorMessage(params.get("error"));
    if (fromUrl) setError(fromUrl);
  }, [params]);

  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="display text-4xl">Connexion</h1>
      <form
        className="mt-8 grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          setPending(true);
          try {
            const fd = new FormData(e.currentTarget);
            const email = String(fd.get("email") || "").trim();
            const password = String(fd.get("password") || "");
            if (!email || !password) {
              setError("Renseignez votre email et votre mot de passe.");
              return;
            }
            const res = await signIn("credentials", {
              email,
              password,
              redirect: false,
              callbackUrl,
            });
            if (!res) {
              setError("Impossible de joindre le serveur. Réessayez.");
              return;
            }
            if (res.error) {
              setError(authErrorMessage(res.error) || "Email ou mot de passe incorrect.");
              return;
            }
            if (res.ok === false) {
              setError("Connexion refusée. Vérifiez vos identifiants.");
              return;
            }
            window.location.href = res.url || callbackUrl;
          } catch {
            setError("Une erreur est survenue. Vérifiez votre connexion.");
          } finally {
            setPending(false);
          }
        }}
      >
        <label className="grid gap-1.5">
          <span className="text-sm text-muted-foreground">Email</span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="vous@email.com"
            disabled={pending}
            onChange={() => error && setError("")}
            className="h-11 rounded-xl border border-input bg-background px-3 outline-none ring-ring focus:ring-2"
          />
        </label>

        <label className="grid gap-1.5">
          <span className="text-sm text-muted-foreground">Mot de passe</span>
          <div className="relative">
            <input
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              placeholder="Mot de passe"
              disabled={pending}
              onChange={() => error && setError("")}
              className="h-11 w-full rounded-xl border border-input bg-background px-3 pr-11 outline-none ring-ring focus:ring-2"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center text-muted-foreground hover:text-foreground"
              aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
              tabIndex={-1}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </label>

        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </div>
        ) : null}

        <Button type="submit" disabled={pending} className="h-11 gap-2">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {pending ? "Connexion…" : "Entrer"}
        </Button>
      </form>
      <p className="mt-6 text-sm text-muted-foreground">
        Pas de compte ?{" "}
        <Link href="/signup" className="text-primary">
          Créer un compte
        </Link>
      </p>
    </div>
  );
}
