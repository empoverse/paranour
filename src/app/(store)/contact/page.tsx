import { STORE } from "@/lib/constants";

export const metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <h1 className="display text-4xl">Contact</h1>
      <p className="mt-4 text-muted-foreground">{STORE.address}</p>
      <p className="mt-2">{STORE.phoneDisplay}</p>
      <p>{STORE.email}</p>
      <a
        href={STORE.whatsapp}
        className="mt-8 inline-flex rounded-full bg-primary px-6 py-3 text-sm text-primary-foreground"
        target="_blank"
        rel="noreferrer"
      >
        WhatsApp
      </a>
    </div>
  );
}
