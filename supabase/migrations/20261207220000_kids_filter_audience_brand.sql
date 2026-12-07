-- Kids filter cleanup: audience labels + brand-name merges (founder approved t964u)
-- Only audience and brand columns change. Grades, ingredients, images untouched.
begin;
update public.rating_records set audience='kids', updated_at=now() where id in (
  'barleans-b419-kid-s-omega-burst-dha-fruit-chews-30-chew-s',
  'boiron-allergycalm-pellets',
  'codeage-teen-athlete-multi',
  'codeage-teen-brain-focus',
  'codeage-teen-clearface',
  'codeage-teen-multi',
  'codeage-teen-multi-platinum',
  'codeage-teens-fermented-multi',
  'naturesanswer-b348-sambucus-chewables-45',
  'naturesanswer-b348-sambucus-kids-4',
  'ph-b390-calm-child-liquid-1',
  'ph-b390-calm-child-liquid-2',
  'ph-b390-calm-child-liquid-4',
  'ph-b390-calm-child-liquid-8',
  'ph-b390-calm-child-tablet-150',
  'ph-b390-calm-child-tablet-72',
  'ph-b390-dr-tierra-s-wild-cherry-bark-syrup-for-kids-liquid-4',
  'ph-b390-dr-tierra-s-wild-cherry-bark-syrup-for-kids-liquid-8',
  'ph-b390-kids-immune-protect-liquid-2',
  'ph-b390-kids-immune-protect-liquid-4',
  'ph-b390-loquat-respiratory-syrup-for-kids-liquid-4',
  'ph-b390-loquat-respiratory-syrup-for-kids-liquid-8',
  'ph-b390-positive-teens-and-kids-tablet-120',
  'ph-b390-positive-teens-and-kids-tablet-60',
  'ph-b390-well-child-immune-chewable-chewable-120',
  'ph-b390-well-child-immune-chewable-chewable-30',
  'ph-b390-well-child-immune-chewable-chewable-60',
  'ph-b390-well-child-liquid-2',
  'ph-b390-well-child-liquid-4',
  'ph-b390-well-child-liquid-8',
  'photo-0850042367926',
  'rainbow-b203-active-health-teen-90',
  'rainbow-b204-active-health-teen-45',
  'sundown-b405-kids-vitamin-c-gummies-disney-mickey-mouse-fantastic-orange-flavor',
  'sundown-b405-marvel-the-amazing-spider-man-complete',
  'sundown-b406-kids-complete-multivitamin-disney-frozen-gummies',
  'sundown-b406-kids-complete-multivitamin-disney-junior-doc-mcstuffins-gummies',
  'sundown-b406-kids-complete-multivitamin-disney-junior-doc-mcstuffins-gummies-75902',
  'sundown-b406-kids-complete-multivitamin-disney-junior-miles-from-tomorrowland-gummi',
  'sundown-b406-kids-complete-multivitamin-disney-junior-miles-from-tomorrowland-gummi-75879',
  'sundown-b406-kids-complete-multivitamin-disney-mickey-mouse-gummies',
  'sundown-b406-kids-complete-multivitamin-disney-pixar-cars-gummies',
  'sundown-b406-kids-complete-multivitamin-disney-pixar-cars-gummies-75999',
  'sundown-b406-kids-complete-multivitamin-disney-princess-gummies',
  'sundown-b406-kids-complete-multivitamin-disney-princess-gummies-76001',
  'sundown-b406-kids-complete-multivitamin-gummies',
  'sundown-b406-kids-complete-multivitamin-marvel-gummies',
  'sundown-b406-kids-complete-multivitamin-marvel-gummies-75997',
  'sundown-b406-kids-complete-multivitamin-star-wars-gummies',
  'sundown-b406-kids-non-gmo-multivitamin-fruit-punch-flavor',
  'sundown-b406-marvel-the-amazing-spider-man-gummies'
);
update public.rating_records set audience='adult', updated_at=now() where id in (
  'beekeepers-b169-lollipops-15',
  'isopropyl-alcohol-dyed',
  'nutricost-nutricost-white-kidney-bean-capsules-120-capsules',
  'photo-031604030988',
  'photo-096619388707',
  'photo-751063800020',
  'photo-766298018218',
  'photo-868663000009',
  'wg-b391-baby-blues-mood-remedy-2oz-pump',
  'wg-b391-kidney-strength-daily-support-2oz-pump'
);
update public.rating_records set brand='Sundown', updated_at=now() where brand='Sundown Naturals';
update public.rating_records set brand='Sundown', updated_at=now() where brand='Sundown Naturalist';
update public.rating_records set brand='Sundown', updated_at=now() where brand='Sundown Kids';
update public.rating_records set brand='Sundown', updated_at=now() where brand='Sundown Organics';
update public.rating_records set brand='up&up', updated_at=now() where brand='up & up';
update public.rating_records set brand='Kirkland Signature', updated_at=now() where brand='KIRKLAND Signature';
update public.rating_records set brand='Pure Encapsulations', updated_at=now() where brand='pure encapsulations';
update public.rating_records set brand='Bestie Supplements', updated_at=now() where brand='Bestie';
update public.rating_records set brand='Reprise Health', updated_at=now() where brand='Reprise';
update public.rating_records set brand='Trace', updated_at=now() where brand='Trace Minerals';
update public.rating_records set brand='OM Mushrooms', updated_at=now() where brand='OM';
update public.rating_records set brand='Pepto-Bismol', updated_at=now() where brand='Pepto';
update public.rating_records set brand='Family Wellness', updated_at=now() where brand='Family Dollar';
update public.rating_records set brand='Amazon Basics', updated_at=now() where brand='Amazon Basic Care';
commit;
