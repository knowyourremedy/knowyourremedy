export type DogInboxFill = {
  id: string;
  user_id: string;
  product_name: string | null;
  brand_name: string | null;
  barcode?: string | null;
  pack_count?: string | null;
  form?: string | null;
  category?: string | null;
  inactive_lines?: string[] | null;
  front_photo_path?: string | null;
  ingredients_photo_path?: string | null;
  facts_photo_path?: string | null;
  created_at: string;
};

export type HumanInboxFill = {
  id: string;
  upc: string;
  inactive_lines?: unknown;
  front_photo_path?: string | null;
  facts_photo_path?: string | null;
  gate?: { supplementFactsPath?: string | null } | null;
  created_at: string;
};

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function lines(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => text(item)).filter(Boolean);
}

function sameName(left: string | null | undefined, right: string | null | undefined): boolean {
  return text(left).toLowerCase() === text(right).toLowerCase();
}

function nearest<T extends { created_at: string }>(rows: T[], when: string | null | undefined): T | null {
  if (rows.length === 0) return null;
  const target = when ? Date.parse(when) : Number.NaN;
  if (!Number.isFinite(target)) return rows[0] ?? null;
  return rows.reduce((best, row) => {
    const bestDelta = Math.abs(Date.parse(best.created_at) - target);
    const rowDelta = Math.abs(Date.parse(row.created_at) - target);
    return rowDelta < bestDelta ? row : best;
  });
}

export function dogTallyNeedsFill(row: {
  inactive_lines?: string[] | null;
  front_photo_path?: string | null;
  ingredients_photo_path?: string | null;
  facts_photo_path?: string | null;
}): boolean {
  const linesMissing = !row.inactive_lines || row.inactive_lines.length === 0;
  const photosMissing = !row.front_photo_path && !row.ingredients_photo_path && !row.facts_photo_path;
  return linesMissing || photosMissing;
}

export function matchDogInbox(
  row: { user_id?: string | null; brand_name?: string | null; product_name?: string | null; last_seen_at?: string | null; latest_inbox_id?: string | null },
  inbox: DogInboxFill[],
): DogInboxFill | null {
  if (row.latest_inbox_id) {
    const linked = inbox.find((item) => item.id === row.latest_inbox_id);
    if (linked) return linked;
  }
  const matches = inbox.filter((item) => (
    (!row.user_id || item.user_id === row.user_id)
    && sameName(item.brand_name, row.brand_name)
    && sameName(item.product_name, row.product_name)
  ));
  return nearest(matches, row.last_seen_at);
}

export function fillDogTallyFromInbox<T extends {
  barcode?: string | null;
  pack_count?: string | null;
  form?: string | null;
  category?: string | null;
  inactive_lines?: string[] | null;
  front_photo_path?: string | null;
  ingredients_photo_path?: string | null;
  facts_photo_path?: string | null;
}>(row: T, inbox: DogInboxFill | null): T {
  if (!inbox) return row;
  return {
    ...row,
    barcode: row.barcode || inbox.barcode || null,
    pack_count: row.pack_count || inbox.pack_count || null,
    form: row.form || inbox.form || null,
    category: row.category || inbox.category || null,
    inactive_lines: row.inactive_lines && row.inactive_lines.length > 0 ? row.inactive_lines : (inbox.inactive_lines ?? []),
    front_photo_path: row.front_photo_path || inbox.front_photo_path || null,
    ingredients_photo_path: row.ingredients_photo_path || inbox.ingredients_photo_path || null,
    facts_photo_path: row.facts_photo_path || inbox.facts_photo_path || null,
  };
}

export function humanInboxPhotos(row: HumanInboxFill): { front: string | null; ingredients: string | null; facts: string | null } {
  return {
    front: row.front_photo_path ?? null,
    ingredients: row.facts_photo_path ?? null,
    facts: text(row.gate?.supplementFactsPath) || null,
  };
}

export function matchHumanInbox(
  row: { barcode?: string | null; last_seen_at?: string | null },
  inbox: HumanInboxFill[],
): HumanInboxFill | null {
  const upc = text(row.barcode).replace(/\D/g, '');
  if (!upc) return null;
  return nearest(inbox.filter((item) => text(item.upc).replace(/\D/g, '') === upc), row.last_seen_at);
}

export function humanTallyNeedsFill(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') return true;
  const row = payload as { inactiveIngredients?: unknown; facts?: unknown; front?: unknown; frontPhotoPath?: unknown };
  const hasLines = lines(row.inactiveIngredients).length > 0 || lines(row.facts).length > 0;
  const hasPhoto = Boolean(text(row.front) || text(row.frontPhotoPath));
  return !hasLines || !hasPhoto;
}

export function fillHumanPayload(payload: unknown, inbox: HumanInboxFill | null): unknown {
  if (!inbox) return payload;
  const current = payload && typeof payload === 'object' ? payload as Record<string, unknown> : {};
  const inactive = lines(current.inactiveIngredients);
  return {
    ...current,
    inactiveIngredients: inactive.length > 0 ? inactive : lines(inbox.inactive_lines),
    facts: lines(current.facts),
    frontPhotoPath: text(current.frontPhotoPath) || inbox.front_photo_path || null,
  };
}
