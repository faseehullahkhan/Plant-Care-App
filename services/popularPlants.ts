import type { ExplorePlant } from '../types';

// Popular plants for Karachi homes. Kept in the app so Explore opens at once, works offline and
// uses no AI. `wiki` is the Wikipedia page used for the photo.
export const POPULAR_PLANTS: ExplorePlant[] = [
  { name: 'Money Plant', wiki: 'Epipremnum aureum', description: 'An easy trailing vine for rooms and shaded balconies.', sunlight: 'Bright, indirect light', watering: 'When the top 2-3 cm of soil is dry', temperature: '18-30°C', imageUrl: '' },
  { name: 'Snake Plant', wiki: 'Dracaena trifasciata', description: 'Very hard to kill, and happy with little water.', sunlight: 'Low to bright light', watering: 'Only when the soil is fully dry', temperature: '18-32°C', imageUrl: '' },
  { name: 'Aloe Vera', wiki: 'Aloe vera', description: 'A tough succulent for a sunny window or balcony.', sunlight: 'Bright light, some direct sun', watering: 'Only when the soil is fully dry', temperature: '15-35°C', imageUrl: '' },
  { name: 'Bougainvillea', wiki: 'Bougainvillea', description: 'Papery colour that loves strong sun on rooftops.', sunlight: 'Full sun', watering: 'Deeply, when the top soil is dry', temperature: '18-40°C', imageUrl: '' },
  { name: 'Arabian Jasmine', wiki: 'Jasminum sambac', description: 'Motia: small white flowers with a famous scent.', sunlight: 'Full sun to light shade', watering: 'Often in summer, less in winter', temperature: '18-38°C', imageUrl: '' },
  { name: 'Hibiscus', wiki: 'Hibiscus rosa-sinensis', description: 'Gurhal: large bright flowers for a sunny balcony.', sunlight: 'Full sun to part shade', watering: 'Keep moist, never soggy', temperature: '18-35°C', imageUrl: '' },
  { name: 'Tulsi', wiki: 'Ocimum tenuiflorum', description: 'Fragrant holy basil that grows well in small pots.', sunlight: 'At least 4-6 hours of sun', watering: 'When the top of the soil is dry', temperature: '20-35°C', imageUrl: '' },
  { name: 'Areca Palm', wiki: 'Dypsis lutescens', description: 'Soft green fronds that fill an empty corner.', sunlight: 'Bright, indirect light', watering: 'Keep the soil slightly moist', temperature: '18-32°C', imageUrl: '' },
];
