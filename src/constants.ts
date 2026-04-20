import { Orientation } from './types';

export const ORIENTATIONS: Orientation[] = [
  'Gay',
  'Lesbian',
  'Bisexual',
  'Transgender',
  'Queer',
  'Non-binary',
  'Pansexual',
  'Asexual',
  'Other',
  'All'
];

export const REGIONS = [
  { name: 'Global', center: [20, 0] as [number, number], zoom: 2 },
  { name: 'North America', center: [40, -100] as [number, number], zoom: 4 },
  { name: 'Europe', center: [50, 10] as [number, number], zoom: 4 },
  { name: 'Asia', center: [35, 105] as [number, number], zoom: 4 },
  { name: 'South America', center: [-15, -60] as [number, number], zoom: 4 },
  { name: 'Africa', center: [0, 20] as [number, number], zoom: 4 },
  { name: 'Oceania', center: [-25, 135] as [number, number], zoom: 4 },
  { name: 'Shanghai', center: [31.2304, 121.4737] as [number, number], zoom: 12 },
];

export const MAP_PROVIDERS = [
  {
    id: 'pink-aesthetic',
    name: 'Pink My Area',
    url: 'https://{s}.google.com/vt/lyrs=m&hl={hl}&x={x}&y={y}&z={z}', // Use Google as base for pink filter
    subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
    attribution: '&copy; Google Maps'
  },
  {
    id: 'google-roadmap',
    name: 'Google Maps',
    url: 'https://{s}.google.com/vt/lyrs=m&hl={hl}&x={x}&y={y}&z={z}',
    subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
    attribution: '&copy; Google Maps'
  }
];
