-- Kids minAge corrections from label directions. Do not apply until reviewed.
-- Only "minAge" changes. Grades, verdicts, audience, and every other field stay as they are.
-- Rows whose label could not confirm a different youngest age are omitted.
-- Sources are NIH DSLD labels or the brand/retailer page that prints the directions.

begin;

-- https://dsld.od.nih.gov/label/3153 — "For kids from five through teens."
update public.rating_records set "minAge" = 5, updated_at = now() where id = 'barleans-b419-kid-s-omega-burst-dha-fruit-chews-30-chew-s' and audience = 'kids' and "minAge" = 18;

-- https://www.vitacost.com/products/codeage-teen-brain-focus-vitamins-60-vegetable-capsules-150177 — Ages 12 and up
-- https://www.vitacost.com/products/codeage-teen-clearface-60-vegetable-capsules-110904 — Ages 12 and up
update public.rating_records set "minAge" = 12, updated_at = now() where id in (
  'codeage-teen-brain-focus',
  'codeage-teen-clearface'
) and audience = 'kids' and "minAge" = 18;

-- https://naturesanswer.com/products/kids-sambucus-chewables-black-elderberry-with-vitamin-c-zinc — Children 4-13
-- https://dsld.od.nih.gov/label/264109 — children 4-12 years of age
update public.rating_records set "minAge" = 4, updated_at = now() where id in (
  'naturesanswer-b348-sambucus-chewables-45',
  'naturesanswer-b348-sambucus-kids-4'
) and audience = 'kids' and "minAge" = 18;

-- Directions: children 2 and 3 years of age, or children 2 years and over.
-- https://dsld.od.nih.gov/label/75983 Frozen
-- https://dsld.od.nih.gov/label/75902 Doc McStuffins 180
-- https://dsld.od.nih.gov/label/75900 Doc McStuffins 60
-- https://dsld.od.nih.gov/label/75879 Miles 180
-- https://dsld.od.nih.gov/label/75868 Miles 60
-- https://dsld.od.nih.gov/label/75904 Mickey
-- https://dsld.od.nih.gov/label/73190 Cars sample
-- https://dsld.od.nih.gov/label/75999 Cars 200
-- https://dsld.od.nih.gov/label/76002 Princess 70
-- https://dsld.od.nih.gov/label/76001 Princess 200
-- https://dsld.od.nih.gov/label/77105 Kids Complete, UPC 030768672546
-- https://dsld.od.nih.gov/label/75997 Marvel 70
-- https://dsld.od.nih.gov/label/75995 Marvel 200
-- https://dsld.od.nih.gov/label/75987 Star Wars
-- https://dsld.od.nih.gov/label/72111 Vitamin C Mickey
-- https://dsld.od.nih.gov/label/197373 Spider-Man Complete, children 2-4
-- https://dsld.od.nih.gov/label/3110 Spider-Man Gummies, children 2 and over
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

-- https://dsld.od.nih.gov/label/69939 — children 4 years of age and older
update public.rating_records set "minAge" = 4, updated_at = now() where id = 'sundown-b406-kids-non-gmo-multivitamin-fruit-punch-flavor' and audience = 'kids' and "minAge" = 18;

-- 12/13 review: change only where the label shows otherwise
-- https://www.vitacost.com/products/codeage-sport-teen-athlete-multivitamin-60-vegetable-capsules-156213 — Ages 15 and up
update public.rating_records set "minAge" = 15, updated_at = now() where id = 'codeage-teen-athlete-multi' and audience = 'kids' and "minAge" = 13;
-- https://www.vitacost.com/products/codeage-teen-multivitamin-30-vegetable-capsules-149344 — Ages 12 and up
-- https://www.vitacost.com/products/codeage-teen-multivitamin-platinum-60-vegetable-capsules-157270 — Ages 12 and up
update public.rating_records set "minAge" = 12, updated_at = now() where id in (
  'codeage-teen-multi',
  'codeage-teen-multi-platinum'
) and audience = 'kids' and "minAge" = 13;
-- https://www.vitacost.com/products/smartypants-teen-girl-plus-multi-omegas-mango-orange-60-gummies-149749 — Not for children under 2
update public.rating_records set "minAge" = 2, updated_at = now() where id = 'smartypants-teen-girl-plus' and audience = 'kids' and "minAge" = 13;

-- Unchanged:
-- codeage-teens-fermented-multi stays 12. https://dsld.od.nih.gov/label/335407
-- rainbow-b204-active-health-teen-45 stays 13. https://www.pipingrock.com/en-int/products/active-health-teen-with-dermacomplex-real-food-nutrients-45-vegan-caplets-rl30221 prints under the age of 13.
-- rainbow-b203-active-health-teen-90 stays 13. https://dsld.od.nih.gov/label/288129 does not print a youngest age.

commit;
