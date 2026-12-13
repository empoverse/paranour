import { getPrisma } from "@/lib/prisma";
import { ServicesTable } from "@/components/studio/services-table";

export const metadata = { title: "Services" };

export default async function AdminServices() {
  const [services, reservations] = await Promise.all([
    getPrisma().service.findMany({
      include: { images: true },
      orderBy: { createdAt: "desc" },
    }),
    getPrisma().reservation.findMany({
      include: { service: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <ServicesTable
      services={services.map((s) => ({
        ...s,
        images: s.images.map((img) => ({ id: img.id, url: img.url })),
      }))}
      reservations={reservations}
    />
  );
}
