import { VOLUNTEER_ACCENTS } from '../constants/request.constants';
import type { HelpRequest } from '../types/request.types';

export interface RadarDot {
  id: string;
  /** % of map width / height. Request pin is at 50/50. */
  x: number;
  y: number;
  accent: string;
}

const KM_PER_DEG_LAT = 110.57;
/** The edge of the broadcast radius sits this far (% of the map) from the centre. */
const RADIUS_SPAN_PCT = 40;

export function formatKm(km: number) {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
}

/** Place each volunteer on the radar relative to the request location. */
function toDots(request: HelpRequest): RadarDot[] {
  const { lat: lat0, lng: lng0 } = request.coords;
  const kmPerDegLng = 111.32 * Math.cos((lat0 * Math.PI) / 180);
  const scale = RADIUS_SPAN_PCT / Math.max(request.broadcastRadiusKm, 0.1);
  const clamp = (n: number) => Math.min(94, Math.max(6, n));

  return request.volunteers.map((v, i) => ({
    id: v.volunteerId,
    x: clamp(50 + (v.lng - lng0) * kmPerDegLng * scale),
    y: clamp(50 - (v.lat - lat0) * KM_PER_DEG_LAT * scale), // north is up
    accent: VOLUNTEER_ACCENTS[i % VOLUNTEER_ACCENTS.length],
  }));
}

/** "No volunteers found yet" / "1 volunteer found" / "3 volunteers found". */
export function volunteersFoundLabel(count: number) {
  if (count === 0) return 'No volunteers found yet';
  return `${count} volunteer${count === 1 ? '' : 's'} found`;
}

/** Pure function: what the search screens should show, from real API data. */
export function getSearchState(request: HelpRequest) {
  const { volunteers, searched, broadcastRadiusKm, notifiedIds } = request;
  const radius = `${broadcastRadiusKm} km`;

  let stepIndex: 0 | 1 | 2;
  let step: { text: string; sub: string };
  if (!searched) {
    stepIndex = 0;
    step = { text: 'Searching volunteers near you', sub: `Looking within ${radius}` };
  } else if (volunteers.length === 0) {
    stepIndex = 1;
    step = {
      text: 'No volunteers nearby yet',
      sub: "We'll keep looking and alert anyone who comes in range",
    };
  } else {
    stepIndex = 2;
    step = {
      text: 'Waiting for a volunteer to accept',
      sub: `${volunteers.length} volunteer${volunteers.length > 1 ? 's' : ''} within ${radius} alerted`,
    };
  }

  return {
    step,
    stepIndex,
    stepCount: 3,
    radius,
    dots: toDots(request),
    nearby: volunteers.length,
    notified: notifiedIds.length,
    closest: volunteers[0] ? formatKm(volunteers[0].distanceKm) : '—',
  };
}

export function formatClock(elapsed: number) {
  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(elapsed % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}
