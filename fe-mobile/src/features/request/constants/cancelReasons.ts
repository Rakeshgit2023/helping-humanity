import type { LucideIcon } from 'lucide-react-native';
import {
  Car,
  CircleCheck,
  Clock,
  HeartHandshake,
  MapPin,
  MessageSquare,
  PhoneOff,
  ShieldAlert,
  SquarePen,
  Undo2,
  Zap,
} from 'lucide-react-native';

/** What we send to the server when someone cancels. */
export interface CancelReason {
  code: string;
  /** Free text. Always present when code is "other". */
  note?: string;
}

export interface ReasonOption {
  code: string;
  label: string;
  icon: LucideIcon;
}

export const OTHER_REASON = 'other';
const OTHER: ReasonOption = { code: OTHER_REASON, label: 'Something else', icon: MessageSquare };

const NOT_RESPONDING: ReasonOption = {
  code: 'volunteer_not_responding',
  label: 'Volunteer isn’t responding',
  icon: PhoneOff,
};

/** Why the requester cancels. The volunteer option only makes sense once someone accepted. */
export function requesterCancelReasons(hasVolunteer: boolean): ReasonOption[] {
  return [
    { code: 'no_longer_needed', label: 'I no longer need help', icon: CircleCheck },
    { code: 'found_help', label: 'I found help elsewhere', icon: HeartHandshake },
    ...(hasVolunteer ? [NOT_RESPONDING] : []),
    { code: 'taking_too_long', label: 'It’s taking too long', icon: Clock },
    { code: 'wrong_details', label: 'I entered wrong details', icon: SquarePen },
    { code: 'by_mistake', label: 'I raised it by mistake', icon: Undo2 },
    OTHER,
  ];
}

/** Why a volunteer backs out of a job they accepted. */
export const VOLUNTEER_CANCEL_REASONS: ReasonOption[] = [
  { code: 'something_urgent', label: 'Something urgent came up', icon: Zap },
  { code: 'too_far', label: 'Too far to reach in time', icon: MapPin },
  { code: 'no_transport', label: 'I have no way to get there', icon: Car },
  { code: 'requester_unreachable', label: 'I can’t reach the requester', icon: PhoneOff },
  { code: 'feels_unsafe', label: 'I don’t feel safe', icon: ShieldAlert },
  OTHER,
];
