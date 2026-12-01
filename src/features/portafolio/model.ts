export type PhotoKind = "work" | "before" | "after";
export interface PortfolioPhoto {
  path: string;
  kind: PhotoKind;
  url: string;
}
export interface PortfolioWork {
  id: string;
  owner_id: string;
  title: string;
  category: string;
  description: string;
  completed_month: string;
  visible: boolean;
  deal_id: string | null;
  media: PortfolioPhoto[];
  confirmed: boolean;
}
export { imageType } from '@/utils/image-format';
export function validateWork(
  title: string,
  category: string,
  description: string,
  month: string,
  photos: number,
) {
  if (title.trim().length < 5 || title.trim().length > 100)
    throw new Error("El título debe tener entre 5 y 100 caracteres.");
  if (category.trim().length < 2 || category.trim().length > 80)
    throw new Error("Indica una categoría de 2 a 80 caracteres.");
  if (description.trim().length < 20 || description.trim().length > 4000)
    throw new Error("Describe el trabajo con 20 a 4000 caracteres.");
  if (
    !/^\d{4}-(0[1-9]|1[0-2])$/.test(month) ||
    month + "-01" > new Date().toLocaleDateString("sv-SE")
  )
    throw new Error("Selecciona un mes válido que no esté en el futuro.");
  if (photos < 1 || photos > 6)
    throw new Error("Añade entre una y seis fotografías.");
}
