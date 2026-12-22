import type { Product } from '../data/products';
import { matchesFilter } from './catalogue';

export const almirahStyles = [
  {id:'all', label:'All styles'}, {id:'two-door',label:'Two-door'}, {id:'three-door',label:'Three-door'},
  {id:'five-door',label:'Five-door'}, {id:'mirror',label:'With mirror'}, {id:'dressing',label:'Dressing'},
];
export const storageStyles = [
  {id:'all',label:'All storage'}, {id:'trunk',label:'Steel trunks'}, {id:'locker',label:'Lockers'},
  {id:'cabinet',label:'Cabinets'}, {id:'drawer',label:'Drawer units'}, {id:'shelving',label:'Shelving'},
];
export const featureFilters = [
  {id:'all',label:'Any feature'}, {id:'drawers',label:'Drawers'}, {id:'upper',label:'Upper storage'},
];
export function productFeatures(product: Product): string[] {
  const features: string[] = [];
  if (/drawers?/i.test(product.description)) features.push('drawers');
  if (!product.categories.includes('storage') && /upper (?:storage|compartment|and lower)/i.test(product.description)) features.push('upper');
  return features;
}
export function filterCount(models: readonly Product[], style: string) {
  return models.filter(product => matchesFilter(product.categories.join(' '), style)).length;
}
