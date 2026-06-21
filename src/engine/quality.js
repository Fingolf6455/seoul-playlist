// QualitySystem — device-tier detection + per-tier render flags.
// pickTier is PURE (tested). createQuality reads navigator caps and builds the flag bundle.

// PURE. caps:{isMobile,deviceMemory?,cores?} -> 'low'|'mid'|'high'
export function pickTier(caps = {}) {
  const { isMobile = false, deviceMemory, cores } = caps;
  if (isMobile && ((deviceMemory !== undefined && deviceMemory <= 4) || (cores !== undefined && cores <= 4))) {
    return 'low';
  }
  if (isMobile) return 'mid';
  return 'high';
}

function detectCaps() {
  const nav = (typeof navigator !== 'undefined') ? navigator : {};
  let isMobile = false;
  if (typeof matchMedia === 'function') {
    isMobile = matchMedia('(pointer:coarse)').matches;
  } else if (typeof nav.maxTouchPoints === 'number') {
    isMobile = nav.maxTouchPoints > 0;
  }
  const deviceMemory = (typeof nav.deviceMemory === 'number') ? nav.deviceMemory : undefined;
  const cores = (typeof nav.hardwareConcurrency === 'number') ? nav.hardwareConcurrency : undefined;
  return { isMobile, deviceMemory, cores };
}

const TIER_FLAGS = {
  low: { pixelRatioCap: 1, bloom: false, reflections: false, particles: 0.3, shadowMapSize: 1024 },
  mid: { pixelRatioCap: 1.5, bloom: true, reflections: false, particles: 0.6, shadowMapSize: 2048 },
  high: { pixelRatioCap: 2, bloom: true, reflections: true, particles: 1, shadowMapSize: 2048 },
};

export function createQuality(overrideTier) {
  const caps = detectCaps();
  const tier = (overrideTier === 'low' || overrideTier === 'mid' || overrideTier === 'high')
    ? overrideTier
    : pickTier(caps);
  const flags = TIER_FLAGS[tier];

  const quality = {
    isMobile: caps.isMobile,
    tier,
    pixelRatioCap: flags.pixelRatioCap,
    bloom: flags.bloom,
    reflections: flags.reflections,
    sobel: false, // off by default; desktop Settings toggle
    particles: flags.particles,
    shadowMapSize: flags.shadowMapSize,
    set(partial) {
      if (partial) Object.assign(this, partial);
      return this;
    },
  };

  return quality;
}
