-- Kids minAge corrections from label directions. Do not apply until reviewed.
-- Only "minAge" changes. Grades, verdicts, audience, and every other field stay as they are.
-- Rows whose label could not confirm a different youngest age are omitted.

begin;

-- Barlean's label says "For kids from five through teens." Youngest allowed age is 5.
update public.rating_records set "minAge" = 5, updated_at = now() where id = 'barleans-b419-kid-s-omega-burst-dha-fruit-chews-30-chew-s' and audience = 'kids' and "minAge" = 18;

update public.rating_records set "minAge" = 12, updated_at = now() where id in (
  'codeage-teen-brain-focus',
  'codeage-teen-clearface'
) and audience = 'kids' and "minAge" = 18;

update public.rating_records set "minAge" = 4, updated_at = now() where id in (
  'naturesanswer-b348-sambucus-chewables-45',
  'naturesanswer-b348-sambucus-kids-4'
) and audience = 'kids' and "minAge" = 18;

update public.rating_records set "minAge" = 2, updated_at = now() where id in (
  'sundown-b406-kids-complete-multivitamin-disney-frozen-gummies',
  'sundown-b406-kids-complete-multivitamin-disney-junior-doc-mcstuffins-gummies-75902',
  'sundown-b406-kids-complete-multivitamin-disney-junior-doc-mcstuffins-gummies',
  'sundown-b406-kids-complete-multivitamin-disney-junior-miles-from-tomorrowland-gummi-75879',
  'sundown-b406-kids-complete-multivitamin-disney-junior-miles-from-tomorrowland-gummi',
  'sundown-b406-kids-complete-multivitamin-disney-mickey-mouse-gummies',
  'sundown-b406-kids-complete-multivitamin-disney-pixar-cars-gummies',
  'sundown-b406-kids-complete-multivitamin-disney-pixar-cars-gummies-75999',
  'sundown-b406-kids-complete-multivitamin-disney-princess-gummies',
  'sundown-b406-kids-complete-multivitamin-disney-princess-gummies-76001',
  'sundown-b406-kids-complete-multivitamin-gummies',
  'sundown-b406-kids-complete-multivitamin-marvel-gummies-75997',
  'sundown-b406-kids-complete-multivitamin-marvel-gummies',
  'sundown-b406-kids-complete-multivitamin-star-wars-gummies',
  'sundown-b405-kids-vitamin-c-gummies-disney-mickey-mouse-fantastic-orange-flavor',
  'sundown-b405-marvel-the-amazing-spider-man-complete',
  'sundown-b406-marvel-the-amazing-spider-man-gummies'
) and audience = 'kids' and "minAge" = 18;

update public.rating_records set "minAge" = 4, updated_at = now() where id = 'sundown-b406-kids-non-gmo-multivitamin-fruit-punch-flavor' and audience = 'kids' and "minAge" = 18;

-- 12/13 review: change only where the label shows otherwise
update public.rating_records set "minAge" = 15, updated_at = now() where id = 'codeage-teen-athlete-multi' and audience = 'kids' and "minAge" = 13;
update public.rating_records set "minAge" = 12, updated_at = now() where id in (
  'codeage-teen-multi',
  'codeage-teen-multi-platinum'
) and audience = 'kids' and "minAge" = 13;
update public.rating_records set "minAge" = 2, updated_at = now() where id = 'smartypants-teen-girl-plus' and audience = 'kids' and "minAge" = 13;

commit;
