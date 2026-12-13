import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <h1 className="display text-5xl">Page introuvable</h1>
      <Link href="/" className="mt-6 text-primary">
        Retour à l'accueil
      </Link>
    </div>
  );
}
