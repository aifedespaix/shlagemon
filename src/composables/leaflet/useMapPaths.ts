import type { LatLngExpression, Map as LeafletMap } from 'leaflet'
import { Polyline, SVG } from 'leaflet'

export { buildSimplePath, buildVillagePath, buildZigzagPath } from '~/utils/mapPaths'

const renderer = new SVG({ padding: 40 })

export function useMapPaths(map: LeafletMap) {
  function drawPolylineWithBorder(
    path: LatLngExpression[],
    color = '#ffaa00',
    weight = 14,
  ) {
    const border = new Polyline(path, {
      color: '#000000',
      weight: weight + 4,
      opacity: 1,
      smoothFactor: 4,
      renderer,
    }).addTo(map)

    const line = new Polyline(path, {
      color,
      weight,
      opacity: 1,
      smoothFactor: 4,
      renderer,
    }).addTo(map)

    return [border, line]
  }

  return { drawPolylineWithBorder }
}
