import type { BusinessHours } from "@/lib/booking";

export const MAX_ABOUT_TEXT = 4000;
export const MAX_ABOUT_BIO = 800;
export const MAX_ABOUT_IMAGES = 12;

export type AboutImage = {
  id: string;
  path: string;
  url: string;
  sortOrder: number;
};

export type AboutEmployee = {
  id: string;
  name: string;
  aboutBio: string;
  photoPath: string | null;
  photoUrl: string | null;
};

export type AboutPageData = {
  salonName: string;
  aboutText: string;
  aboutVisible: boolean;
  aboutTeamVisible: boolean;
  contactPhone: string;
  address: string;
  salonHours: BusinessHours[];
  images: AboutImage[];
  employees: AboutEmployee[];
};
