export function passwordResetLimit({ max = 60, windowMs = 15 * 60_000, clock = Date.now } = {}) {
  const buckets = new Map();
  const maxTrackedPeers = 10_000;
  let nextCleanup = 0;

  return (req, res, next) => {
    res.set("Cache-Control", "no-store");
    const now = clock();
    if (now >= nextCleanup) {
      for (const [key, bucket] of buckets) if (bucket.until <= now) buckets.delete(key);
      nextCleanup = now + windowMs;
    }
    // Express uses its configured proxy policy; do not trust raw forwarded headers.
    const peer = req.ip || req.socket?.remoteAddress || "unknown";
    let bucket = buckets.get(peer);
    if (!bucket || bucket.until <= now) {
      if (!bucket && buckets.size >= maxTrackedPeers) {
        return res.status(429).json({ message: "Too many requests. Please try again later." });
      }
      bucket = { count: 0, until: now + windowMs };
      buckets.set(peer, bucket);
    }
    if (bucket.count >= max) {
      res.set("Retry-After", String(Math.ceil((bucket.until - now) / 1000)));
      return res.status(429).json({ message: "Too many requests. Please try again later." });
    }
    bucket.count++;
    next();
  };
}
