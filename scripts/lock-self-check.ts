/**
 * Run the lock-module self-checks that production client bundles skip.
 * Importing these modules in development or this script still executes every
 * assertion. A failed check throws and exits non-zero.
 */
async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('lock-self-check must run outside production so the assertions execute');
  }
  const started = performance.now();
  await import('../lib/scan-preview/t412uLocks');
  await import('../lib/scan-preview/previewClient');
  await import('../lib/ratings/useRatingCatalog');
  await import('../lib/scan/gradeRules');
  await import('../lib/scan-preview/approvedPageLocks');
  console.log(JSON.stringify({
    ok: true,
    ms: Math.round(performance.now() - started),
    nodeEnv: process.env.NODE_ENV ?? null,
  }));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
