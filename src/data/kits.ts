import type { Kit } from '../types';
import kitsJson from './kits.json';
import { getReleaseChannel } from './releaseChannel';

export const kits: Kit[] = (kitsJson as Kit[]).map((kit) => ({
  ...kit,
  channel: getReleaseChannel(kit),
}));
