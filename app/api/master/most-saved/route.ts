import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';
import { masterGradeLabel } from '@/lib/master/gradeLabel';
import { categoryMatches, type MostSavedBrand, type MostSavedCategory, type MostSavedProduct, type MostSavedSegment } from '@/lib/master/mostSaved';
import { bindDogCatalog } from '@/lib/scan/dog/dogCatalog';
import { dogCatalogPayload } from '@/lib/scan/dog/dogCatalogData';
import { mergeDogCatalogRows, type DogCatalogRow } from '@/lib/scan/dog/dogCatalogStore';
import { gradeDogProduct } from '@/lib/scan/dog/dogGrade';
import { dogProductIdFromRecord, isDogRecordId } from '@/lib/scan/dog/dogRecord';

const SEGMENTS = new Set(['everyone', 'adults', 'kids', 'dogs']);
const CATEGORIES = new Set(['all', 'vitamins', 'allergy', 'sleep', 'more']);

type CountRow = {
  product_id: string;
  households: number;
  households_30d_ago: number;
  change_ready: boolean;
};

type BrandRow = {
  brand: string;
  households: number;
  households_30d_ago: number;
  change_ready: boolean;
};

export async function GET(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Most saved is unavailable until the server key is set.' }, { status: 503 });

  const params = new URL(request.url).searchParams;
  const segment = (params.get('segment') ?? 'everyone') as MostSavedSegment;
  const category = (params.get('category') ?? 'all') as MostSavedCategory;
  if (!SEGMENTS.has(segment) || !CATEGORIES.has(category)) {
    return Response.json({ error: 'Unknown Most saved filter.' }, { status: 400 });
  }

  const logged = await admin.from('master_view_log').insert({ user_id: master.id, view: 'most-saved' });
  if (logged.error) return Response.json({ error: 'Most saved views could not be logged.' }, { status: 503 });

  const counted = await admin.rpc('master_most_saved', { p_segment: segment, p_category: category });
  const brandCounted = await admin.rpc('master_most_saved_brands', { p_segment: segment, p_category: category });
  if (counted.error || brandCounted.error) return Response.json({ error: 'Most saved is not ready yet.' }, { status: 503 });

  const rows = (counted.data ?? []) as CountRow[];
  const humanIds = rows.map((row) => row.product_id).filter((id) => !isDogRecordId(id));
  const human = humanIds.length === 0
    ? { data: [] as { id: string; productName: string; brand: string; category: string; verdict: string }[] }
    : await admin.from('rating_records').select('id, "productName", brand, category, verdict').in('id', humanIds);

  const dogRows = await admin
    .from('dog_catalog_products')
    .select('id, published, overlay_of, brand, name, form, size_or_count, category, barcode, barcode_counts, barcode_count_numbers, image_url, ingredients_verbatim, ingredients, grade, grade_before_dose_check, why, dose_check')
    .eq('published', true);
  const catalog = dogRows.error ? dogCatalogPayload() : mergeDogCatalogRows(dogCatalogPayload(), (dogRows.data ?? []) as DogCatalogRow[]);
  bindDogCatalog(catalog);
  const dogs = new Map(catalog.products.map((product) => [product.id, product]));

  const products: MostSavedProduct[] = [];
  for (const row of rows) {
    const change = row.change_ready ? row.households - row.households_30d_ago : null;
    const dogId = dogProductIdFromRecord(row.product_id);
    const dog = dogs.get(dogId);
    if (dog && (isDogRecordId(row.product_id) || segment === 'dogs')) {
      const item = {
        id: dog.id,
        name: dog.name,
        brand: dog.brand,
        grade: gradeDogProduct(dog, null),
        category: dog.category ?? '',
        households: row.households,
        change,
      };
      if (categoryMatches(item.category, category)) products.push(item);
      continue;
    }
    const record = (human.data ?? []).find((item) => item.id === row.product_id);
    if (!record) continue;
    products.push({
      id: record.id,
      name: record.productName,
      brand: record.brand,
      grade: masterGradeLabel(record.verdict),
      category: record.category ?? '',
      households: row.households,
      change,
    });
  }
  products.sort((a, b) => b.households - a.households || a.name.localeCompare(b.name));

  const brands: MostSavedBrand[] = ((brandCounted.data ?? []) as BrandRow[]).map((row) => {
    const owned = products.filter((product) => product.brand === row.brand);
    return {
      brand: row.brand,
      households: row.households,
      change: row.change_ready ? row.households - row.households_30d_ago : null,
      clean: owned.filter((product) => product.grade === 'Clean').length,
      usable: owned.filter((product) => product.grade === 'Usable').length,
      notClean: owned.filter((product) => product.grade === 'Not clean').length,
    };
  }).sort((a, b) => b.households - a.households || a.brand.localeCompare(b.brand));

  return Response.json({ products, brands });
}
