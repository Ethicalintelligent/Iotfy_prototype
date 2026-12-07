// Pictures for the dashboard. The design's own vehicle pictures, medals and driver photos were not
// part of the provided file (broken links), so the GPS Vehicle Tracking dashboard's pictures are
// used (copied into ./assets, same look as VTS).
import bus from './assets/bus_img.png';
import car from './assets/car_img.png';
import mixer from './assets/concrete_mixer_img.png';
import dumper from './assets/dumper_truck.png';
import flatbed from './assets/flatbed_truck_img.png';
import garbage from './assets/garbage_compactor_img.png';
import heavy from './assets/heavy_truck_img.png';
import operator from './assets/operator-icon.png';
import pickup from './assets/pickup_1_cabin_img.png';
import rank1 from './assets/rank_1.png';
import rank2 from './assets/rank_2.png';
import rank3 from './assets/rank_3.png';
import smallBus from './assets/small_bus_img.png';
import boxTruck from './assets/small_truck_covered_img.png';
import tanker from './assets/tanker_img.png';
import vanDelivery from './assets/van_delivery_img.png';
import van from './assets/van_img.png';
import type { VehImg } from './data';

export const VEH_IMG: Record<VehImg, string> = {
  tanker,
  pickup,
  van,
  dump: dumper,
  minibus: smallBus,
  sedan: car,
  box: boxTruck,
  mixer,
};

export const MEDALS = [
  { src: rank1, title: 'Gold' },
  { src: rank2, title: 'Silver' },
  { src: rank3, title: 'Bronze' },
];

export const DRIVER_PHOTO = operator;

/** Picture for a real vehicle, from its category / type text. */
export function imageFor(text: string): string {
  const t = text.toLowerCase();
  if (t.includes('garbage') || t.includes('compactor')) return garbage;
  if (t.includes('mixer')) return mixer;
  if (t.includes('tanker')) return tanker;
  if (t.includes('dump')) return dumper;
  if (t.includes('flatbed')) return flatbed;
  if (t.includes('pickup')) return pickup;
  if (t.includes('delivery')) return vanDelivery;
  if (t.includes('van')) return van;
  if (t.includes('mini') || t.includes('small bus')) return smallBus;
  if (t.includes('bus')) return bus;
  if (t.includes('car') || t.includes('sedan') || t.includes('suv')) return car;
  if (t.includes('truck') || t.includes('heavy')) return heavy;
  return heavy;
}
