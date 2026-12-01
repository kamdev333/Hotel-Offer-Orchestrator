export const normalizeCity = (city: string): string => city.trim().toLowerCase().replace(/\s+/g, ' ');

export const normalizeHotelName = (name: string): string => name.trim().toLowerCase().replace(/\s+/g, ' ');
