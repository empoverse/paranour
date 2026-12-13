export const STORE = {
  name: "paranour",
  tagline: "Parapharmacie & bien-être — Tétouan",
  email: "contact@paranour.ma",
  phoneDisplay: "+212 602-553740",
  phoneE164: "212602553740",
  whatsapp: "https://wa.me/212602553740",
  address: "Avenue Hassan II, Rue Oued Lokous, Rés. La Colombe — Tétouan, Maroc",
  currency: "DH",
  freeShippingFrom: 2000,
  lowStockAt: 5,
  logo: "/images/logo/logo.png",
} as const;

export const MOROCCO_CITIES = [
  "Tétouan",
  "Tanger",
  "M'diq",
  "Fnideq",
  "Chefchaouen",
  "Al Hoceima",
  "Nador",
  "Kénitra",
  "Rabat",
  "Salé",
  "Casablanca",
  "Mohammedia",
  "Fès",
  "Meknès",
  "Marrakech",
  "Agadir",
  "Oujda",
] as const;

export const ORDER_STATUS_LABEL: Record<string, string> = {
  pending: "À traiter",
  confirmed: "Confirmée",
  preparing: "Préparation",
  shipped: "Expédiée",
  delivered: "Livrée",
  cancelled: "Annulée",
};

export const PAYMENT_LABEL: Record<string, string> = {
  cod: "Livraison",
  transfer: "Virement",
};

export const CART_COOKIE = "zn_cart";
export const WISHLIST_COOKIE = "zn_wish";
