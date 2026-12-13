import Image from "next/image";
import { getServices } from "@/lib/queries";
import { formatDh } from "@/lib/money";
import { ReservationForm } from "@/components/store/reservation-form";

export const metadata = { title: "Services" };
export const revalidate = 180;

export default async function ServicesPage() {
  const services = await getServices();

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="display text-4xl">Services</h1>
      <p className="mt-2 text-muted-foreground">Réservez un créneau — nous validons par téléphone.</p>
      <div className="mt-10 grid gap-8 md:grid-cols-2">
        {services.map((s) => (
          <article key={s.id} className="overflow-hidden rounded-2xl border bg-card">
            <div className="relative aspect-[16/9] bg-muted">
              {s.images[0] && (
                <Image src={s.images[0].url} alt={s.title} fill className="object-cover" sizes="50vw" />
              )}
            </div>
            <div className="p-5">
              <h2 className="display text-2xl">{s.title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{s.details}</p>
              <p className="mt-3 font-medium">{formatDh(s.price)}</p>
              <ReservationForm serviceId={s.id} />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
