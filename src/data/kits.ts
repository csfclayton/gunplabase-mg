import type { Kit } from '../types';
import kitsJson from './kits.json';
import { getReleaseChannel } from './releaseChannel';
import { toSeriesZh } from './seriesMap';

export const kits: Kit[] = (kitsJson as Kit[]).map((kit) => {
  const grade =
    kit.brand === 'MGSD' ? 'MGSD' : kit.brand === 'MGEX' ? 'MGEX' : kit.grade;
  const seriesZh = kit.series ? toSeriesZh(kit.series) : kit.seriesZh;
  const normalized: Kit = {
    ...kit,
    grade,
    seriesZh,
  };
  return {
    ...normalized,
    channel: getReleaseChannel(normalized),
  };
});
