// Manage › map texts (part of the 'vts-manage' namespace, under the key 'map'): the zone maps'
// controls, the layer picker and the zone shapes.
import type { Translation } from '@iotify/ui';

export const mapEn = {
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  recentre: 'Recentre',
  mapLayers: 'Map layers',
  mapLayerHead: 'Map Layer',
  mapLayerIs: 'Map layer: {{name}}',
  layer: {
    street: 'Street',
    satellite: 'Satellite',
    hybrid: 'Hybrid',
    dark: 'Dark',
    humanitarian: 'Humanitarian',
    cycle: 'Cycle (CyclOSM)',
    topo: 'Topographic',
    esriStreet: 'Esri street',
    esriTopo: 'Esri topographic',
    esriGray: 'Esri light gray',
    googleRoadmap: 'Google Maps',
    googleSatellite: 'Google satellite',
    googleHybrid: 'Google hybrid',
    googleTerrain: 'Google terrain',
    googleTraffic: 'Google traffic',
  },
  shape: {
    circle: 'Circle',
    freeform: 'Freeform',
    roadmap: 'Roadmap',
    landmark: 'Landmark',
  },
};

export const mapAr: Translation<typeof mapEn> = {
  zoomIn: 'تكبير',
  zoomOut: 'تصغير',
  recentre: 'إعادة التوسيط',
  mapLayers: 'طبقات الخريطة',
  mapLayerHead: 'طبقة الخريطة',
  mapLayerIs: 'طبقة الخريطة: {{name}}',
  layer: {
    street: 'الشوارع',
    satellite: 'الأقمار الصناعية',
    hybrid: 'مختلط',
    dark: 'داكن',
    humanitarian: 'إنساني',
    cycle: 'الدراجات (CyclOSM)',
    topo: 'طبوغرافي',
    esriStreet: 'شوارع Esri',
    esriTopo: 'Esri طبوغرافي',
    esriGray: 'Esri رمادي فاتح',
    googleRoadmap: 'خرائط Google',
    googleSatellite: 'Google أقمار صناعية',
    googleHybrid: 'Google مختلط',
    googleTerrain: 'Google تضاريس',
    googleTraffic: 'Google حركة المرور',
  },
  shape: {
    circle: 'دائرة',
    freeform: 'شكل حر',
    roadmap: 'مسار طريق',
    landmark: 'معلم',
  },
};
