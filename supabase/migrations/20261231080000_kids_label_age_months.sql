-- KF-156. Set minAgeMonths and maxAgeMonths only for the 351 confirmed kids label rows.
-- Do not apply until reviewed. Grades, verdicts, minAge, audience, and every other field stay as they are.
-- The 233 unconfirmed rows stay null and use the minAge * 12 fallback.
-- One comment line per row: source URL and the label direction text.
-- Provenance: data/kf156_label_ages.csv

begin;

-- https://dsld.od.nih.gov/label/291981 — "Directions: Ages 4 years and above, chew one gummy per serving, up to two gummies per day. Keep out of reach of children."
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'align-b263-kids-gummies-50' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ff50d9cd-d849-43e8-b32a-4dcde798d3eb — "Directions ■ shake well before using ■ use only with enclosed dosing cup adults and children 12 years of age and over take 10 mL every 12 hours; do not take more than 20 mL in 24 hours children 6 to under 12 years of age take 5 mL every 12 hours; do not take more than 10 mL in 24 hours chil"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'allegra-b137-hives-liq-240' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=e2bd23c7-dfba-463a-adbe-2183970da740 — "Directions shake well before using use only with enclosed dosing cup adults and children 12 years of age and over take 10 mL every 12 hours; do not take more than 20 mL in 24 hours children 2 to under 12 years of age take 5 mL every 12 hours; do not take more than 10 mL in 24 hours children"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'allegra-b137-liq-8oz' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=06115cea-5a44-409d-85ed-bb71743491c1 — "tablet disintegrates, with or without water adults and children 12 years of age and over take 2 tablets every 12 hours on an empty stomach; do not take more than 4 tablets in 24 hours children 6 to under 12 years of age take 1 tablet every 12 hours on an empty stomach; do not take more than 2 tablets in 24 hours children under 6 years of age do not use adults 65 years of age and older ask a doctor consumers with kidney disease ask a doctor adults and children 12 years of age and over take 2 tabl"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'allegra-b137-odt-24' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=1b5b96cc-40d4-4fb8-b429-cc1a5076fa77 — "otherwise use age. • dispense liquid slowly into the child’s mouth, toward the inner cheek • if needed, repeat dose every 6-8 hours • do not use more than 4 times a day Dosing Chart Weight (lbs) Age (mos) Dose (mL) under 6 mos ask a doctor 12-17 lbs 6-11 mos 1.25 mL 18-23 lbs 12-23 mos 1.875 mL Dosing Chart Weight (lbs) Age (mos) Dose (mL) under 6 mos ask a doctor 12-17 lbs 6-11 mos 1.25 mL 18-23 lbs 12-23 mos 1.875 mL Uses temporarily: • reduces fever • relieves minor aches and pains due to the"
update public.rating_records set "minAgeMonths" = 6, "maxAgeMonths" = null where id = 'amazon-basic-care-infants-ibuprofen' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=26266777-185d-4110-a8a7-56846aab2542 — "otherwise, use age. • remove the child protective cap and squeeze your child’s dose into the dosing cup • repeat dose every 4 hours while symptoms last • do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (mL)* under 24 under 2 years ask a doctor 24-35 2-3 years 5 mL 36-47 4-5 years 7.5 mL 48-59 6-8 years 10 mL 60-71 9-10 years 12.5 mL 72-95 11 years 15 mL *or as directed by a doctor Attention: use only enclosed dosing cup specifically designed for use with this product. Weight"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'amazon-basic-care-kids-apap-dyefree' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=e32a86d9-e992-4212-b503-dcda524672a2 — "Directions • use only with enclosed dosing cup • find right dose on chart below • mL = milliliter adults and children 6 years and over 5 mL or 10 mL once daily depending upon severity of symptoms; adults 65 years and over 5 mL once daily; children 2 to under 6 years of age 2.5 mL once daily"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'amazon-basic-care-kids-cetirizine-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=e2c83874-aa95-477a-9cfd-cecfd776ba0e — "Directions • chew or crush tablets completely before swallowing adults and children 6 years and over chew 2 tablets daily; not more than 2 tablets in 24 hours children 2 to under 6 years of age chew 1 tablet daily; not more than 1 tablet in 24 hours children under 2 years of age ask a docto"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'amazon-basic-care-kids-loratadine-chew' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=90f40330-46a6-44cf-9b09-6f791c9b210b — "Directions • use only with enclosed dosing cup adults and children 6 years and over 2 teaspoonfuls (tsp) daily; do not take more than 2 teaspoonfuls (tsp) in 24 hours children 2 to under 6 years of age 1 teaspoonful (tsp) daily; do not take more than 1 teaspoonful (tsp) in 24 hours children"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'amazon-basic-care-kids-loratadine-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=10d478ff-ddc6-45da-87ff-cfe1b2b07a8e — "Directions find right dose on chart below mL = milliliter take every 4 to 6 hours, or as directed by a doctor do not take more than 6 doses in 24 hours Age (yr) Dose (mL) children under 2 years do not use children 2 to 5 years do not use unless directed by a doctor children 6 to 11 years 5"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'benadryl-b156-dyefree-4oz' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=10d478ff-ddc6-45da-87ff-cfe1b2b07a8e — "Directions find right dose on chart below mL = milliliter take every 4 to 6 hours, or as directed by a doctor do not take more than 6 doses in 24 hours Age (yr) Dose (mL) children under 2 years do not use children 2 to 5 years do not use unless directed by a doctor children 6 to 11 years 5"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'benadryl-b156-dyefree-8oz' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=b8b75904-3806-4258-89c1-d6ff486ed41c — "Directions find right dose on chart below mL = milliliter take every 4 hours do not take more than 6 doses in 24 hours Age (yr) Dose (mL) children under 4 years do not use children 4 to 5 years do not use unless directed by a doctor children 6 to 11 years 5 mL adults and children 12 years a"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'benadryl-b157-cong-4oz' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=fc9181b9-c92d-493e-8d7c-4a4239c6c092 — "Directions find right dose on chart below mL = milliliter take every 4 to 6 hours, or as directed by a doctor do not take more than 6 doses in 24 hours Age (yr) Dose (mL) children under 2 years do not use children 2 to 5 years do not use unless directed by a doctor children 6 to 11 years 5"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'benadryl-b157-dyed-4oz' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=fc9181b9-c92d-493e-8d7c-4a4239c6c092 — "Directions find right dose on chart below mL = milliliter take every 4 to 6 hours, or as directed by a doctor do not take more than 6 doses in 24 hours Age (yr) Dose (mL) children under 2 years do not use children 2 to 5 years do not use unless directed by a doctor children 6 to 11 years 5"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'benadryl-b157-dyed-8oz' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=b08f71d8-a06c-41ba-8ed1-fbc41dbc1919 — "Directions find right dose on chart below take every 4 to 6 hours, or as directed by a doctor do not take more than 6 times in 24 hours Age (yr) Dose (chewable tablets) children under 2 years do not use children 2 to 5 years do not use unless directed by a doctor children 6 to 11 years 1 to"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'benadryl-b158-chewables-20' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=d9a509d9-15c8-20bb-e053-2a95a90a3edd — "Directions Children 6 to 12 years of age - At the onset of symptoms, dissolve 2 tablets in the mouth every 15 minutes for 1 hour. Children 2 to 6 years of age - Dissolve 2 tablets in 1 tablespoon of water for easier intake. Children under 2 years of age - Ask a doctor."
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'boiron-allergycalm-meltaways' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=da48192b-f3fc-5d6e-e053-2995a90a43fa — "Directions Children 2 to under 12 years of age: At the onset of symptoms, dissolve 5 pellets under the tongue every 15 minutes for 1 hour. Children under 2 years of age: Ask a doctor."
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = 143 where id = 'boiron-allergycalm-pellets' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=24246729-2d45-4d83-bc25-39db03e266d4 — "Children 1 month of age and older: Give 1 dose at the onset of symptoms."
update public.rating_records set "minAgeMonths" = 1, "maxAgeMonths" = null where id = 'boiron-camilia' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=200c2af6-b457-b8bc-e063-6294a90a3800 — "Children 1 month of age and older: Give 1 dose at the onset of symptoms at bedtime."
update public.rating_records set "minAgeMonths" = 1, "maxAgeMonths" = null where id = 'boiron-camilia-bedtime' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=06c011fd-2814-2a57-e063-6394a90a8099 — "Directions Children 1 month of age and older: Give 1 dose at the onset of symptoms."
update public.rating_records set "minAgeMonths" = 1, "maxAgeMonths" = null where id = 'boiron-camilia-tummy' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ab6f3c39-7841-92cc-e053-2995a90a7943 — "Children 4 years of age and older: At the onset of symptoms, dissolve 5 pellets under the tongue every hour. Children under 4 years of age: Ask a doctor."
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'boiron-chestal-kids-dry-cough-pellets' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4e8ff89e-f9e8-8618-e063-6294a90a6b3e — "Children 4 to under 12 years of age At the onset of symptoms, take 5 mL± up to 6 doses per day Children under 4 years of age Not recommended ±Use only with dosing cup provided."
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = 143 where id = 'boiron-chestal-kids-honey' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=cc5d12f6-9d39-48ff-b295-59bd592c84df — "Directions Children 6 to under 12 years of age At the onset of symptoms, take 5 mL ǂ as needed, up to 6 times per day Children 4 to under 6 years of age At the onset of symptoms, take 5 mLǂ as needed, up to 3 times per day Children under 4 years of age Not recommended ǂ Use only with dosing"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'boiron-chestal-kids-original' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2bd87a10-af3d-62dc-e063-6394a90ab125 — "Children 4 years of age and older: At the onset of symptoms, dissolve 5 pellets under the tongue every 15 minutes for 1 hour. Children under 4 years of age: Ask a doctor."
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'boiron-chestal-kids-pellets' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=94afe9a0-2d11-11e7-818f-424c58303031 — "Directions Children 6 months of age and older: Give 1 dose at the onset of symptoms. Children under 6 months of age: Ask a doctor."
update public.rating_records set "minAgeMonths" = 6, "maxAgeMonths" = null where id = 'boiron-coldcalm-baby' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=6b3d8ff0-065d-85c4-e053-2991aa0a1788 — "Children 4 years of age and older: Give 1 dose at the onset of symptoms. Children under 4 years of age: Ask a doctor."
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'boiron-coldcalm-kids-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4ae2f15e-45f3-e2e4-e063-6294a90a92bc — "Adults 18 years of age and older: At the onset of symptoms, dissolve 2 tablets in the mouth every 15 minutes for 1 hour."
update public.rating_records set "minAgeMonths" = 216, "maxAgeMonths" = null where id = 'boiron-coldcalm-meltaways' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=3f93dfdc-8edb-4e4b-a571-4cd202e02113 — "Adults and children 6 years of age and older: At the onset of symptoms, dissolve 2 tablets in the mouth every hour until symptoms are relieved. Children under 6 years of age: Ask a doctor."
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'boiron-gasalia-meltaways' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=de99ffbf-cb1d-80bf-e053-2a95a90ac99d — "Adults and children 6 years of age and older: At the onset of symptoms, dissolve 5 pellets under the tongue every hour until symptoms are relieved. Children under 6 years of age: Ask a doctor."
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'boiron-gasalia-pellets' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=aef7b774-355a-3fb8-e053-2a95a90a268c — "Children 3 years of age and older: Give 1 dose at bedtime, and again during the night if needed for up to a total of 2 doses per night. Uses* temporarily relieves symptoms of occasional sleeplessness in children associated with upsets, excitement, and schedule changes such as: restless sleep intermittent awakening irritability nightmares night terrors reduces the time to fall asleep if your child has difficulty falling asleep Do not use if your child has a known allergy to any ingredient in this"
update public.rating_records set "minAgeMonths" = 36, "maxAgeMonths" = null where id = 'boiron-sleepcalm-kids-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=de0b458d-5f0a-78f4-e053-2995a90afe4b — "Directions Children 3 years of age or older: Dissolve 5 pellets under the tongue at bedtime, and again during the night if needed, for up to a total of 2 doses per night. Children under 3 years of age: Ask a doctor. Uses* temporarily relieves symptoms of occasional sleeplessness in children"
update public.rating_records set "minAgeMonths" = 36, "maxAgeMonths" = null where id = 'boiron-sleepcalm-kids-pellets' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=33aa789e-c282-409e-94c7-7287ed3e4ddf — "Directions shake well before applying wash affected area of skin Adults and children 2 years of age and older - apply to affected area not more than 3 to 4 times daily Children under 2 years of age - do not use, ask a doctor Uses for the temporary relief of pain and itching associated with"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'calamine-plus-benzyl' and audience = 'kids';

-- https://dsld.od.nih.gov/label/304802 — "Directions: children 4 years of age and older: take one gummy daily at mealtime. Keep out of the reach of children."
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'carlson-kids-vitamin-c-gummies' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=3079d932-afb2-94fe-f4ba-a3d8b5198fce — "otherwise use age. Dosing cup to be used with Children's Advil Suspension only. Dosing Chart Weight (lb) Age (yr) Dose (mL) under 24 lb under 2 yr ask a doctor 24-35 lb 2-3 yr 5 mL 36-47 lb 4-5 yr 7.5 mL 48-59 lb 6-8 yr 10 mL 60-71 lb 9-10 yr 12.5 mL 72-95 lb 11 yr 15 mL Weight (lb) Age (yr) Dose (mL) under 24 lb under 2 yr ask a doctor 24-35 lb 2-3 yr 5 mL 36-47 lb 4-5 yr 7.5 mL 48-59 lb 6-8 yr 10 mL 60-71 lb 9-10 yr 12.5 mL 72-95 lb 11 yr 15 mL USES temporarily: • reduces fever • relieves mino"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'childrens-advil-suspension' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4eba2795-e826-480d-afdc-d62004e95f36 — "otherwise use age. Dosing cup to be used with Children's Advil Suspension only. Dosing Chart Weight (lb) Age (yr) Dose (mL) under 24 lb under 2 yr ask a doctor 24-35 lb 2-3 yr 5 mL 36-47 lb 4-5 yr 7.5 mL 48-59 lb 6-8 yr 10 mL 60-71 lb 9-10 yr 12.5 mL 72-95 lb 11 yr 15 mL Weight (lb) Age (yr) Dose (mL) under 24 lb under 2 yr ask a doctor 24-35 lb 2-3 yr 5 mL 36-47 lb 4-5 yr 7.5 mL 48-59 lb 6-8 yr 10 mL 60-71 lb 9-10 yr 12.5 mL 72-95 lb 11 yr 15 mL Uses temporarily: • reduces fever • relieves mino"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'childrens-advil-suspension-dyefree' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=e2bd23c7-dfba-463a-adbe-2183970da740 — "Directions shake well before using use only with enclosed dosing cup adults and children 12 years of age and over take 10 mL every 12 hours; do not take more than 20 mL in 24 hours children 2 to under 12 years of age take 5 mL every 12 hours; do not take more than 10 mL in 24 hours children"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'childrens-allegra-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=06115cea-5a44-409d-85ed-bb71743491c1 — "tablet disintegrates, with or without water adults and children 12 years of age and over take 2 tablets every 12 hours on an empty stomach; do not take more than 4 tablets in 24 hours children 6 to under 12 years of age take 1 tablet every 12 hours on an empty stomach; do not take more than 2 tablets in 24 hours children under 6 years of age do not use adults 65 years of age and older ask a doctor consumers with kidney disease ask a doctor adults and children 12 years of age and over take 2 tabl"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'childrens-allegra-odt' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=fc9181b9-c92d-493e-8d7c-4a4239c6c092 — "Directions find right dose on chart below mL = milliliter take every 4 to 6 hours, or as directed by a doctor do not take more than 6 doses in 24 hours Age (yr) Dose (mL) children under 2 years do not use children 2 to 5 years do not use unless directed by a doctor children 6 to 11 years 5"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'childrens-benadryl-allergy-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=b8b75904-3806-4258-89c1-d6ff486ed41c — "Directions find right dose on chart below mL = milliliter take every 4 hours do not take more than 6 doses in 24 hours Age (yr) Dose (mL) children under 4 years do not use children 4 to 5 years do not use unless directed by a doctor children 6 to 11 years 5 mL adults and children 12 years a"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'childrens-benadryl-allergy-plus-congestion' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=b08f71d8-a06c-41ba-8ed1-fbc41dbc1919 — "Directions find right dose on chart below take every 4 to 6 hours, or as directed by a doctor do not take more than 6 times in 24 hours Age (yr) Dose (chewable tablets) children under 2 years do not use children 2 to 5 years do not use unless directed by a doctor children 6 to 11 years 1 to"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'childrens-benadryl-chewables' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=10d478ff-ddc6-45da-87ff-cfe1b2b07a8e — "Directions find right dose on chart below mL = milliliter take every 4 to 6 hours, or as directed by a doctor do not take more than 6 doses in 24 hours Age (yr) Dose (mL) children under 2 years do not use children 2 to 5 years do not use unless directed by a doctor children 6 to 11 years 5"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'childrens-benadryl-dyefree-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=37732ca2-b454-4215-91a2-c62e0f7a56af — "Directions adults and children 6 years and over chew 2 tablets daily; not more than 2 tablets in 24 hours children 2 to under 6 years of age chew 1 tablet daily; not more than 1 tablet in 24 hours children under 2 years of age ask a doctor consumers with liver or kidney disease ask a doctor"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'childrens-claritin-chewable' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=170061e9-e529-4ff0-e054-00144ff8d46c — "Directions Use only with enclosed dosing cup adults and children 6 years and over: 10 mL daily; do not take more than 10 mL in 24 hours children 2 to under 6 years of age: 5 mL daily; do not take more than 5 mL in 24 hours children under 2 years of age: ask a doctor consumers with liver or"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'childrens-claritin-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=3adff80f-fca7-4cc5-b106-0f68f71c85b0 — "Directions • read the Quick Start Guide for how to: o prime the bottle o use the spray o clean the spray nozzle • shake gently before each use • use this product only once a day • do not use more than directed ADULTS AND CHILDREN 12 YEARS OF AGE AND OLDER • Week 1- use 2 sprays in each nost"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'childrens-flonase-allergy-relief' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=013ce40e-37c9-4b84-b530-ed895f60ce0e — "Directions may be taken with or without water chew or crush tablets completely before swallowing children 2 to under 6 years of age Chew and swallow 1 tablet (2.5 mg) once daily; adults and children 6 years and over Chew and swallow 2 tablets (5 mg) or 4 tablets (10 mg) once daily depending"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'childrens-zyrtec-chewable' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a1edc2e6-3661-4d7a-884c-709d73cb89e0 — "adults and children 6 years and over one 10 mg tablet once daily; adults 65 years and over ask a doctor children under 6 years of age ask a doctor consumers with liver or kidney disease ask a doctor adults and children 6 years and over one 10 mg tablet once daily; adults 65 years and over ask a doctor children under 6 years of age ask a doctor consumers with liver or kidney disease ask a doctor Uses temporarily relieves these symptoms due to hay fever or other upper respiratory allergies: runny"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'childrens-zyrtec-dissolve' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=9d8e78ea-af98-4f7c-8db5-044b49582f80 — "Directions use only with enclosed dosing cup find right dose on chart below mL = milliliter adults and children 6 years and over 5 mL or 10 mL once daily depending upon severity of symptoms; adults 65 years and over 5 mL once daily; children 2 to under 6 years of age 2.5 mL once daily. chil"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'childrens-zyrtec-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=20938e05-bc3e-51aa-e054-00144ff88e88 — "Directions adults and children 6 years and over chew 2 tablets daily; not more than 2 tablets in 24 hours children 2 to under 6 years of age chew 1 tablet daily; not more than 1 tablet in 24 hours children under 2 years of age ask a doctor consumers with liver or kidney disease ask a doctor"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'claritin-b136-chew-bubblegum-10' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=20938e05-bc3e-51aa-e054-00144ff88e88 — "Directions adults and children 6 years and over chew 2 tablets daily; not more than 2 tablets in 24 hours children 2 to under 6 years of age chew 1 tablet daily; not more than 1 tablet in 24 hours children under 2 years of age ask a doctor consumers with liver or kidney disease ask a doctor"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'claritin-b136-chew-bubblegum-30' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=b681ea25-d00b-4c8a-8054-cc6f983ce337 — "tablet disintegrates, with or without water adults and children 6 years and over 1 tablet daily; not more than 1 tablet in 24 hours children under 6 years of age ask a doctor consumers with liver or kidney disease ask a doctor adults and children 6 years and over 1 tablet daily; not more than 1 tablet in 24 hours children under 6 years of age ask a doctor consumers with liver or kidney disease ask a doctor Uses temporarily relieves these symptoms due to hay fever or other upper respiratory aller"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'claritin-b136-kids-reditab-30' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=170061e9-e529-4ff0-e054-00144ff8d46c — "Directions Use only with enclosed dosing cup adults and children 6 years and over: 10 mL daily; do not take more than 10 mL in 24 hours children 2 to under 6 years of age: 5 mL daily; do not take more than 5 mL in 24 hours children under 2 years of age: ask a doctor consumers with liver or"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'claritin-b136-kids-syrup-4oz' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=170061e9-e529-4ff0-e054-00144ff8d46c — "Directions Use only with enclosed dosing cup adults and children 6 years and over: 10 mL daily; do not take more than 10 mL in 24 hours children 2 to under 6 years of age: 5 mL daily; do not take more than 5 mL in 24 hours children under 2 years of age: ask a doctor consumers with liver or"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'claritin-b144-kids-syrup-5oz' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=37732ca2-b454-4215-91a2-c62e0f7a56af — "Directions adults and children 6 years and over chew 2 tablets daily; not more than 2 tablets in 24 hours children 2 to under 6 years of age chew 1 tablet daily; not more than 1 tablet in 24 hours children under 2 years of age ask a doctor consumers with liver or kidney disease ask a doctor"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'claritin-b145-chew-grape-10' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=37732ca2-b454-4215-91a2-c62e0f7a56af — "Directions adults and children 6 years and over chew 2 tablets daily; not more than 2 tablets in 24 hours children 2 to under 6 years of age chew 1 tablet daily; not more than 1 tablet in 24 hours children under 2 years of age ask a doctor consumers with liver or kidney disease ask a doctor"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'claritin-b145-chew-grape-30' and audience = 'kids';

-- https://thrivemarket.com/p/codeage-teen-athlete-multivitamin — "How to Use: Ages 15+, take"
update public.rating_records set "minAgeMonths" = 144, "maxAgeMonths" = null where id = 'codeage-teen-athlete-multi' and audience = 'kids';

-- https://thrivemarket.com/p/codeage-teen-brain-focus-vitamins — "How to Use: Ages 12+, take 1 capsule daily or as recommended by your healthcare provider"
update public.rating_records set "minAgeMonths" = 144, "maxAgeMonths" = null where id = 'codeage-teen-brain-focus' and audience = 'kids';

-- https://thrivemarket.com/p/codeage-teen-clearface — "How to Use: Ages 12+ take 2 capsules daily with 8 fl oz of water"
update public.rating_records set "minAgeMonths" = 144, "maxAgeMonths" = null where id = 'codeage-teen-clearface' and audience = 'kids';

-- https://thrivemarket.com/p/codeage-teen-multivitamin-platinum — "How to Use: Ages 12+ take 2 capsules daily with 8 fl oz of water"
update public.rating_records set "minAgeMonths" = 144, "maxAgeMonths" = null where id = 'codeage-teen-multi-platinum' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=14d9fce2-9f54-4204-83cb-161de8a303f0 — "Directions ■ for itching of skin irritation, inflammation, and rashes: ■ adults and children 2 years of age and older: apply to affected area not more than 3 to 4 times daily ■ children under 2 years of age: ask a doctor ■ for external anal and genital itching, adults: ■ when practical, cle"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'cortizone10-cooling' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=1962abb3-6ca7-4934-9efe-20287b1c2a5b — "D irections ■ for itching of skin irritation, inflammation, and rashes: ■ adults and children 2 years of age and older: apply to affected area not more than 3 to 4 times daily ■ children under 2 years of age: ask a doctor ■ for external anal and genital itching, adults ■ when practical, clean the affected area with mild soap and warm water and rinse thoroughly ■ gently dry by patting or blotting with toilet tissue or a soft cloth before applying ■ apply to affected area not more than 3 to 4 time"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'cortizone10-soothing-aloe' and audience = 'kids';

-- https://dsld.od.nih.gov/label/250910 — "Suggested use: For children 1 year and above, take one (1) packet up to three times daily. Keep out of reach of children. Not intended for children under 1 year of age."
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'culturelle-b258-kids-fiber-24' and audience = 'kids';

-- https://dsld.od.nih.gov/label/250953 — "Suggested use: For children 1 year and above, take one (1) packet up to three times daily."
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'culturelle-b258-kids-fiber-60' and audience = 'kids';

-- https://dsld.od.nih.gov/label/250866 — "Directions for Children 1 year and above: Take one (1) packet at any time of day with or without food. Keep out of reach of children. Not intended for children under 1 year of age."
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'culturelle-b260-purely-packets-30' and audience = 'kids';

-- https://dsld.od.nih.gov/label/250870 — "Directions for Children 1 year and above: Take one (1) packet at any time of day with or without food. Keep out of reach of children. Not intended for children under 1 year of age."
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'culturelle-b263-purely-packets-50' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=22a48a33-995b-481e-9e4e-1ad7ec346f44 — "otherwise, use age. ▪ remove the child protective cap and squeeze your child's dose into the dosing cup ▪ repeat dose every 4 hours while symptoms last ▪ do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (mL) ** under 24 under 2 years ask a doctor 24-35 2-3 years 5 mL 36-47 4-5 years 7.5 mL 48-59 6-8 years 10 mL 60-71 9-10 years 12.5 mL 72-95 11 years 15 mL Attention: use only enclosed dosing cup specifically designed for use with this product. Weight (lb) Age (yr) Dose (mL) **"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'cvs-children-apap-dyed' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=347f1731-5b85-4220-ae2b-9497a3afa4ed — "• keep dosing cup with product • mL= milliliter • do not take more than 6 doses in any 24-hour period age dose Children under 4 years Do not use Children 4 to under 6 years 5 mL every 4 hours Children 6 to under 12 years 10 mL every 4 hours Adults and children 12 years and older 20 mL every 4 hours NIGHTTIME • measure only with dosing cup provided. • keep dosing cup with product • mL= milliliter • do not take more than 4 doses in any 24-hour period age dose Children under 6 years Do not use Chil"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'cvs-childrens-cough-chest-dn' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=fe12f3bd-3237-42d1-aec5-c831b9637175 — "Directions • do not take more than 6 doses in any 24-hour period • measure only with dosing cup provided • do not use dosing cup with other products • dose as follows or as directed by a doctor Age Dose children 6 years to under 12 years 5 mL – 10 mL every 4 hours children 4 years to under"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'cvs-childrens-cough-relief-dm' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2a849ae9-338f-4642-e063-6394a90a1ca4 — "DIRECTIONS do not take more than 6 doses in any 24-hour period measure only with dosing cup provided do not use dosing cup with other products dose as follows or as directed by a doctor Age Dose children 6 years to under 12 years 10 mL every 4 hours children 4 years to under 6 years 5 mL ev"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'cvs-childrens-multi-cold' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=546a1b8a-8254-432a-85c4-38ebee5ad568 — "Directions Adults and children 2 years and older apply to affected area not more than 3 to 4 times daily. Children under 2 years of age do not use. children under 12 years of age with external anal itching: consult a doctor."
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'cvs-hydrocortisone-aloe' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=0210f9e5-c35b-4cfa-92d1-48555e99f1f3 — "Directions • use only with enclosed dosing cup • find right dose on chart below • mL = milliliter adults and children 6 years and over 5 mL or 10 mL once daily depending upon severity of symptoms; adults 65 years and over 5 mL once daily; children 2 to under 6 years of age 2.5 mL once daily"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'cvs-kids-cetirizine-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=569b8efa-8458-49f7-a665-6b7016a10505 — "▪ take every 4 to 6 hours or as directed by a doctor ▪ do not take more than 6 times in 24 hours Age (Year) Dose (Chewable tablets) children under 2 years do not use children 2 to 5 years do not use unless directed by a doctor children 6 to 11 years of age 1 to 2 chewable tablets (12.5 mg to 25 mg) adults and children 12 years of age and over 2 to 4 tablets (25 mg to 50 mg) Age (Year) Dose (Chewable tablets) children under 2 years do not use children 2 to 5 years do not use unless directed by a"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'cvs-kids-dph-chews' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=db5a5eff-1bb1-4d00-8c01-caae7a1c7223 — "Directions ▪ find right dose on chart below ▪ take every 4 to 6 hours, or as directed by a doctor ▪ do not take more than 6 doses in 24 hours ▪ mL = milliliter Age (yr) Dose (mL) children under 2 years do not use children 2 to 5 years do not use unless directed by a doctor children 6 to 11"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'cvs-kids-dph-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=0b78fed4-69eb-f66f-e063-6294a90a3b89 — "adults and children 6 years and over chew 2 tablets daily; not more than 2 chewable tablets in 24 hours children 2 to under 6 years of age chew 1 tablet daily; not more than 1 chewable tablet in 24 hours children under 2 years of age ask a doctor consumers with liver or kidney disease ask a doctor adults and children 6 years and over chew 2 tablets daily; not more than 2 chewable tablets in 24 hours children 2 to under 6 years of age chew 1 tablet daily; not more than 1 chewable tablet in 24 hou"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'cvs-kids-loratadine-chew' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=0e84571d-87b6-4742-ac62-9ed68a115c72 — "Directions • use only with enclosed dosing cup adults and children 6 years and over 2 teaspoonfuls (tsp) daily; do not take more than 2 teaspoonfuls (tsp) in 24 hours children 2 to under 6 years of age 1 teaspoonful (tsp) daily; do not take more than 1 teaspoonful (tsp) in 24 hours children"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'cvs-kids-loratadine-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=004e104b-d6ff-48d5-8685-cd1bff45399a — "Directions ▪ do not take more than 6 doses in any 24-hour period ▪ measure only with dosage cup provided ▪ keep dosage cup with product ▪ ml = milliliter age Dose adults and children 12 years and over 20 ml every 4 hours children 6 to under 12 years 10 ml every 4 hours children under 6 year"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'cvs-pharmacy-childrens-cold-allergy' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=1a01b294-a5ee-ab35-e063-6394a90a4a1a — "Directions take only as directed only use dose cup provided do not exceed 4 doses per 24 hrs adults & children 12 yrs & over 30 mL every 4 hrs children 6 to under 12 yrs 15 mL every 4 hrs children 4 to under 6 yrs ask a doctor children under 4 yrs do not use adults &amp; children 12 yrs &am"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'dayquil-kids-cold-cough-fever-dyed' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=19b2422e-517c-8f94-e063-6394a90aba26 — "Directions take only as directed only use the dose cup provided do not exceed 4 doses per 24 hrs adults & children 12 yrs & over 30 mL every 4 hrs children 6 to under 12 yrs 15 mL every 4 hrs children 4 to under 6 yrs do not use unless directed by doctor children under 4 yrs do not use adul"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'dayquil-kids-dye-free-cold-cough-mucus' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=02fbe8b3-49e2-8712-e063-6294a90add50 — "Directions • take only as directed • only use the dose cup provided • do not exceed 4 doses per 24 hrs adults & children 12 yrs & over 30 mL every 6 hrs children 6 to under 12 yrs 15 mL every 6 hrs children 4 to under 6 yrs do not use unless directed by a doctor children under 4 yrs do not"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'dayquil-nyquil-kids-berry-cold-cough' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=234e6a2c-a280-4a39-8777-9316e9d681fb — "Directions shake bottle well before use measure only with dosing cup provided do not use dosing cup with other products dose as follows or as directed by a doctor mL = milliliter adults and children 12 years of age and over 10 mL every 12 hours, not to exceed 20 mL in 24 hours children 6 to"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'delsym-12hr-grape-or-orange' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=d26b5143-aa07-4114-a6ba-4f503aadd46f — "Directions this product does not contain directions or complete warnings for adult use do not give more than 6 doses in any 24-hour period measure only with dosing cup provided do not use dosing cup with other products dose as follows or as directed by a doctor Age (year) Dose (mL) children"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'delsym-childrens-cough-chest-dm' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=00689aa5-ed39-4c9a-92b8-105d2c0e2e15 — "Directions this product does not contain directions or complete warnings for adult use do not give more than directed (see Overdose warning ) measure only with dosing cup provided do not use dosing cup with other products dose as follows or as directed by a doctor children 6 to under 12 yea"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = 143 where id = 'delsym-childrens-cough-cold-night' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=302fc570-bec9-43cb-8965-139576102cdd — "Directions • chew or crush tablets completely before swallowing adults and children 6 years and over chew 2 tablets daily; not more than 2 tablets in 24 hours children 2 to under 6 years of age chew 1 tablet daily; not more than 1 tablet in 24 hours children under 2 years of age ask a docto"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'dg-health-childrens-loratadine-chew' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=9022e393-084e-499b-ac84-f35360d79592 — "otherwise use age. • dispense liquid slowly into the child’s mouth, toward the inner cheek • if needed, repeat dose every 6-8 hours • do not use more than 4 times a day Dosing Chart Weight (lbs) Age (mos) Dose (mL) under 6 mos ask a doctor 12-17 lbs 6-11 mos 1.25 mL 18-23 lbs 12-23 mos 1.875 mL Dosing Chart Weight (lbs) Age (mos) Dose (mL) under 6 mos ask a doctor 12-17 lbs 6-11 mos 1.25 mL 18-23 lbs 12-23 mos 1.875 mL Uses temporarily: • reduces fever • relieves minor aches and pains due to the"
update public.rating_records set "minAgeMonths" = 6, "maxAgeMonths" = null where id = 'dg-health-infants-ibuprofen' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=47317865-4310-4f07-8815-f3130963307d — "Directions do not take more than 6 doses in any 24-hour period measure only with dosage cup provided keep dosage cup with product mL = milliliter age dose adults and children 12 years and over 20 mL every 4 hours children 6 to under 12 years 10 mL every 4 hours children under 6 years do not"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'dimetapp-cold-allergy-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=cc09a8c5-d173-4261-b838-96e6a16e2ff9 — "Directions do not take more than 6 doses in any 24-hour period measure only with dosage cup provided keep dosage cup with product mL = milliliter age dose adults and children 12 years and over 20 mL every 4 hours children 6 to under 12 years 10 mL every 4 hours children under 6 years do not"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'dimetapp-cold-cough-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=179115ad-d610-99b2-e063-6294a90ae711 — "Directions do not take more than 6 doses in any 24-hour period measure only with dosage cup provided keep dosage cup with product mL = milliliter age dose adults and children 12 years and over 20 mL every 4 hours children 6 to under 12 years 10 mL every 4 hours children under 6 years do not"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'dimetapp-night-cold-cough' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=12bc3f17-ed62-4d0d-9b1e-3835579e711b — "Directions to prevent motion sickness, the first dose should be taken ½ to 1 hour before starting activity to prevent or treat motion sickness, see below: Children 2 to under 6 years give ½ to 1 chewable tablet every 6-8 hours do not give more than 3 chewable tablets in 24 hours, or as dire"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'dramamine-for-kids' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2b743271-4f58-4ba1-a04c-560f7f8a547e — "Directions Adults and children 2 years old and older: clean the affected area apply a small amount of this product (an amount equal to the surface area of the tip of a finger) on the area 1 to 3 times daily the affected area may be covered with a sterile bandage Children under 2 years old:"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'equate-antibiotic-oil-blend' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=40eedfe9-54e1-40a2-b4a2-55ff708b89cd — "otherwise, use age. • remove the child protective cap and squeeze your child’s dose into the dosing cup • repeat dose every 4 hours while symptoms last • do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (mL)* under 24 under 2 years ask a doctor 24-35 2-3 years 5 mL 36-47 4-5 years 7.5 mL 48-59 6-8 years 10 mL 60-71 9-10 years 12.5 mL 72-95 11 years 15 mL *or as directed by a doctor Attention: use only enclosed dosing cup specifically designed for use with this product. Weight"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'equate-children-apap-dyed' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=abef43bc-ee9b-4a9c-9cf9-36c323213909 — "otherwise use age. • if needed, repeat dose every 6-8 hours • do not use more than 4 times a day Dosing Chart Weight (lb) Age (yr) Tablets under 24 under 2 ask a doctor 24-35 2-3 1 36-47 4-5 1 ½ 48-59 6-8 2 60-71 9-10 2 ½ 72-95 11 3 Dosing Chart Weight (lb) Age (yr) Tablets under 24 under 2 ask a doctor 24-35 2-3 1 36-47 4-5 1 &#xBD;"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'equate-children-ibu-chew-dyed' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=7817923f-4c21-4943-a7e2-dad4e2915fc4 — "otherwise use age. • if needed, repeat dose every 6-8 hours • do not use more than 4 times a day • replace original bottle cap to maintain child resistance • wash dosage cup after each use Dosing Chart Weight (lb) Age (yr) Dose (mL)** under 24 lbs under 2 years ask a doctor 24-35 lbs 2-3 years 5 mL 36-47 lbs 4-5 years 7.5 mL 48-59 lbs 6-8 years 10 mL 60-71 lbs 9-10 years 12.5 mL 72-95 lbs 11 years 15 mL **or as directed by a doctor Weight (lb) Age (yr) Dose (mL)** under 24 lbs under 2 years ask"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'equate-children-ibu-dyed' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=24758ab0-ba08-4b4a-9861-449612bdb89c — "Directions • do not take more than 6 doses in any 24-hour period • measure only with dosage cup provided • keep dosage cup with product • mL = milliliter age dose adults and children 12 years over 20 mL every 4 hours children 6 to under 12 years 10 mL every 4 hours children under 6 years do"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'equate-childrens-cold-cough' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=177e3247-402d-98e4-e063-6294a90ae068 — "DIRECTIONS DAYTIME do not take more than 6 doses in any 24-hour period measure only with dosing cup provided do not use dosing cup with other products dose as follows or as directed by a doctor Age Dose children 6 years to under 12 years 10 mL every 4 hours children 4 years to under 6 years"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'equate-childrens-cough-congestion-dn' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=bfdaec98-24fe-47e1-ad32-dc2ddc4ce8ee — "DIRECTIONS this product does not contain directions or complete warnings for adult use do not give more than directed (see Overdose warning) shake well before use do not give more than 5 doses in any 24-hour period if needed, repeat dose every 4 hours while symptoms last do not give more th"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = 143 where id = 'equate-childrens-multi-night' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=372e66a6-1f1f-4aa3-a2ed-d215fafee9b9 — "Directions see important warning under "When using this product" adults and children 2 years and over: rub a thick layer on the throat and chest for cough, or rub on sore aching muscles and joints cover with a warm, dry cloth if desired clothing should be left loose about the throat and che"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'equate-childrens-vaporizing-rub' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=027fae33-93a0-a61f-e063-6294a90a990f — "Adults and children 2 years or older: apply to affected area not more than 3 to 4 times daily Children under 2 years of age: ask a doctor To apply to face, spray into palm of hand and gently apply."
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'equate-cortisone-simple' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=34b2512e-743b-45db-92cb-ea05e2f47b3d — "otherwise, use age. • pull yellow part of syringe until it reaches and stays at the correct dose • dispense liquid slowly into child’s mouth, toward inner cheek • repeat dose every 4 hours while symptoms last • do not give more than 5 times in 24 hours • replace cap tightly to maintain child resistance Dosing Chart Weight (lb) Age (yr) Dose (mL)* under 24 under 2 years ask a doctor 24-35 2-3 years 5 mL * or as directed by a doctor Attention: use only enclosed syringe specifically designed for us"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'equate-infants-apap-dyefree' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=b73950f4-af6f-4dc7-bce2-9ec43c45eee5 — "Directions use only with enclosed dosing cup find right dose on chart below mL = milliliter adults and children 6 years and over 5 mL or 10 mL once daily depending upon severity of symptoms; adults 65 years and over 5 mL once daily; children 2 to under 6 years of age 2.5 mL once daily. chil"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'equate-kids-cetirizine-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=37269cd6-1528-9879-e063-6394a90a2b54 — "Directions take every 4 hours or as directed by a doctor chew thoroughly before swallowing adults and children 12 years of age and over - 2 chewable tablets every 4 hours, not to exceed 12 chewable tablets in any 24-hour period children ages 6 to 12 years - 1 chewable tablet every 4 hours,"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'equate-kids-dex-cough-gels' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=18436026-b0e4-4481-a647-d735a27d0b00 — "▪ take every 4 to 6 hours or as directed by a doctor ▪ do not take more than 6 times in 24 hours Age (Yr) Dose (Chewable tablets) children under 2 years do not use children 2 to 5 years do not use unless directed by a doctor children 6 to 11 years 1 to 2 chewable tablets (12.5 mg to 25 mg) adults and children 12 years and over 2 to 4 chewable tablets (25 mg to 50 mg) Age (Yr) Dose (Chewable tablets) children under 2 years do not use children 2 to 5 years do not use unless directed by a doctor ch"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'equate-kids-dph-chews' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=bc824143-b876-4c3d-86fd-81fb58673851 — "Directions • read the Quick Start Guide for how to: • prime the bottle • use the spray • clean the spray nozzle • shake gently before each use • use this product only once a day • do not use more than directed ADULTS AND CHILDREN 12 YEARS OF AGE AND OLDER • Week 1 – use 2 sprays in each nos"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'equate-kids-fluticasone-nasal' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=5603d5e1-8d95-44b9-aceb-4bc37b162ab1 — "Directions • use only with enclosed dosing cup adults and children 6 years and over 2 teaspoonfuls (tsp) daily; do not take more than 2 teaspoonfuls (tsp) in 24 hours children 2 to under 6 years of age 1 teaspoonful (tsp) daily; do not take more than 1 teaspoonful (tsp) in 24 hours children"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'equate-kids-loratadine-liquid' and audience = 'kids';

-- https://dsld.od.nih.gov/label/271617 — "Suggested Use: As a dietary supplement, parents may give each child, two to three years old, one (1) gummy bear per day. Parents may give each child, four years old or older, two (2) gummy bears per day. Not recommended for children under two years of age due to choking. Keep out of the reach"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'equate-kids-multi-gummies-palm' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=902c1136-04d2-41f0-81c6-412663cdf378 — "otherwise, use age. mL = milliliter Weight (lb) Age (yr) Dose (mL) under 24 lbs under 2 years ask a doctor 24-35 lbs 2-3 years 5 mL 36-47 lbs 4-5 years 7.5 mL 48-59 lbs 6-8 years 10 mL 60-71 lbs 9-10 years 12.5 mL 72-95 lbs 11 years 15 mL Weight (lb) Age (yr) Dose (mL) under 24 lbs under 2 years ask a doctor 24-35 lbs 2-3 years 5 mL 36-47 lbs 4-5 years 7.5 mL 48-59 lbs 6-8 years 10 mL 60-71 lbs 9-10 years 12.5 mL 72-95 lbs 11 years 15 mL USE(S) temporarily: reduces fever relieves minor aches and"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'family-wellness-childrens-apap' and audience = 'kids';

-- https://dsld.od.nih.gov/label/239578 — "Directions: Under adult supervision product should be fully chewed. Children 2 to 3 years of age: Fully chew one gummy daily. Adults and children 4 years of age and older. Contains: Wheat 2 & 3 years of age 4 years of age and older"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'flintstones-complete-gummies-palm' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=893234b5-be82-4425-b850-2b884637b18e — "Directions • read the Quick Start Guide for how to: o shake vigorously before each use o prime the bottle o use the spray o sniff gently after each spray • clean the spray nozzle with a clean dry tissue • use this product only once a day • do not use more than directed ADULTS AND CHILDREN 1"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'flonase-b152-sensimist-child-60' and audience = 'kids';

-- https://www.target.com/p/-/A-93275584 — "ages 2 months and up"
update public.rating_records set "minAgeMonths" = 2, "maxAgeMonths" = null where id = 'florastor-b222-kids-20' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4fd048c3-70bc-2ea7-e063-6394a90a55f2 — "otherwise, use age. Weight Age Dose under 24 lbs. under 2 years ask a doctor 23-35 lbs. 2-3 years 5 mL Weight Age Dose under 24 lbs. under 2 years ask a doctor 23-35 lbs. 2-3 years 5 mL Uses temporarily reduces fever and relieves minor aches and pains due to: the common cold toothache sore throat headache flu Ask a doctor before use if your child has liver disease Do not use with any other drug containing acetaminophen (prescription or nonprescription)."
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'genexa-infants-apap-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ba0da07a-107b-2c66-e053-2995a90ab96a — "Directions children 3-11 years of age chew 2 tablets at the onset of symptoms do not swallow whole repeat every 6-8 hours as needed children under 3 years of age ask a doctor before use children 3-11 years of age chew 2 tablets at the onset of symptoms do not swallow whole repeat every 6-8"
update public.rating_records set "minAgeMonths" = 36, "maxAgeMonths" = null where id = 'genexa-kids-allergy-care' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a7bc5f7c-eaeb-25d0-e053-2a95a90a9ec4 — "SHAKE WELL BEFORE EACH USE adults and children 12 years of age and over 10 - 20 mL children 6 to under 12 years 5 - 10 mL children 2 to under 6 years do not use unless directed by a doctor children under 2 years do not use adults and children 12 years of age and over 10 - 20 mL children 6 to under 12 years 5 - 10 mL children 2 to under 6 years do not use unless directed by a doctor children under 2 years do not use Uses temporarily relieves these symptoms due to hay fever or other upper respirat"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'genexa-kids-allergy-dph-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=091dd1e7-2484-cdbf-e063-6394a90a2189 — "otherwise, use age. do not swallow tablets whole repeat dose every 4 hours while symptoms last do not give more than 5 times in 24 hours Weight Age Dose* Under 24 lbs. Under 2 years Ask a doctor 24-35 lbs. 2-3 years 2 tablets 36-47 lbs. 4-5 years 3 tablets 48-59 lbs. 6-8 years 4 tablets 60-71 lbs. 9-10 years 5 tablets 72-95 lbs. 11 years 6 tablets *or as directed by a doctor Weight Age Dose* Under 24 lbs. Under 2 years Ask a doctor 24-35 lbs. 2-3 years 2 tablets 36-47 lbs. 4-5 years 3 tablets 48"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'genexa-kids-apap-chewable' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=5130c695-a80e-2dd3-e063-6294a90a404f — "otherwise, use age do not give more than 5 times in 24 hours Weight Age Dose under 24 lbs under 2 years ask a doctor 24-35 lbs. 2-3 years 5 mL 36-47 lbs. 4-5 years 7.5 mL 48-59 lbs. 6-8 years 10 mL 60-71 lbs. 9-10 years 12.5 mL 72-95 lbs. 11 years 15 mL Weight Age Dose under 24 lbs under 2 years ask a doctor 24-35 lbs. 2-3 years 5 mL 36-47 lbs. 4-5 years 7.5 mL 48-59 lbs. 6-8 years 10 mL 60-71 lbs. 9-10 years 12.5 mL 72-95 lbs. 11 years 15 mL Uses temporarily reduces fever and relieves minor ach"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'genexa-kids-apap-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ba5de524-dac6-8b54-e053-2995a90ac6ef — "Directions children 3-11 years of age chew 2 tablets at the onset of symptoms do not swallow whole repeat every 6 hours as needed children under 3 years of age ask a doctor before use children 3-11 years of age chew 2 tablets at the onset of symptoms do not swallow whole repeat every 6 hour"
update public.rating_records set "minAgeMonths" = 36, "maxAgeMonths" = null where id = 'genexa-kids-calm-keeper' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ae095073-27d1-0aa5-e053-2a95a90a86d4 — "Directions children 4-11 years of age chew 2 tablets at the onset of symptoms do not swallow whole repeat every 4-6 hours as needed children under 4 years of age ask a doctor before use children 4-11 years of age chew 2 tablets at the onset of symptoms do not swallow whole repeat every 4-6"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'genexa-kids-cold-crush' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a7ab2140-de09-158f-e053-2a95a90a25a0 — "mL = milliliter children 6 to under 12 years 5 mL - 10 mL every 4 hours children 4 to under 6 years 2.5 mL - 5 mL every 4 hours children under 4 years do not use children 6 to under 12 years 5 mL - 10 mL every 4 hours children 4 to under 6 years 2.5 mL - 5 mL every 4 hours children under 4 years do not use Uses temporarily relieves cough due to minor throat and bronchial irritation as may occur with the common cold or inhaled irritants helps loosen phlegm (mucus) and thin bronchial secretions to"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'genexa-kids-cough-chest-congestion-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2d918ec8-3098-1d09-e063-6294a90a9e8f — "give dose every 4 hours while symptoms last do not give more than 5 times in 24 hours children 6 to under 12 years 10 mL every 4 hours children 4 to under 6 years 7.5 mL every 4 hours children under 4 years do not use children 6 to under 12 years 10 mL every 4 hours children 4 to under 6 years 7.5 mL every 4 hours children under 4 years do not use Uses temporarily reduces fever and relieves these common cold/flu symptoms: minor aches & pains headache cough due to minor throat and bronchial irrit"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'genexa-kids-multi-cold-flu-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=024bb864-4214-1d8b-e063-6394a90aa573 — "Directions • SHAKE WELL BEFORE USING • measure only with dosing cup provided • keep dosing cup with product • mL = milliliter • do not take more than 4 doses in any 24-hour period Age Dose Adults and children 12 years and older 20 mL every 6 hours Children 6 to under 12 years 10 mL every 6"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'genexa-kids-nighttime-cough' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=213fe898-dace-9a0f-e063-6394a90afd64 — "Directions this product does not contain directions or complete warnings for adult use do not give more than directed (see Overdose warning) SHAKE WELL BEFORE EACH USE find right dose on chart below for accurate dosing, use measuring cup provided. give dose every 4 hours while symptoms"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'genexa-kids-nighttime-multi-cold-flu' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ba0cd3c2-9883-9664-e053-2995a90a9fd4 — "Directions children 3-11 years of age chew 2 tablets at bedtime do not swallow whole children under 3 years of age ask a doctor before use children 3-11 years of age chew 2 tablets at bedtime do not swallow whole children under 3 years of age ask a doctor before use Uses* addresses sleeples"
update public.rating_records set "minAgeMonths" = 36, "maxAgeMonths" = null where id = 'genexa-kids-sleepology' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4f9db9dc-6b78-d123-e063-6294a90ae38d — "otherwise use age Weight Age Dose over 48 lbs. 6-11 years chew 2 tablets as symptoms occur, not to exceed 6 tablets in 24 hours 24-47 lbs. 2-5 years chew 1 tablet as symptoms occur, not to exceed 3 tablets in 24 hours under 24 lbs. under 2 years ask a doctor Weight Age Dose over 48 lbs. 6-11 years chew 2 tablets as symptoms occur, not to exceed 6 tablets in 24 hours 24-47 lbs. 2-5 years chew 1 tablet as symptoms occur, not to exceed 3 tablets in 24 hours under 24 lbs. under 2 years ask a doctor"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'genexa-kids-tummy-relief' and audience = 'kids';

-- https://dsld.od.nih.gov/label/326700 — "Suggested Use: Children 4 years and older chew 1 tablet daily under adult supervision. Keep out of reach of children."
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'gol-kids-plus-strawberry-banana' and audience = 'kids';

-- https://dsld.od.nih.gov/label/274094 — "Suggested Use: Children 4 years and older chew 1 tablet daily under adult supervision. Keep out of reach of children."
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'gol-organic-kids-probiotics-berry-cherry' and audience = 'kids';

-- https://dsld.od.nih.gov/label/321387 — "Vitamin Angels Thank you! By purchasing this Vitamin Code product, you are helping us pay the nutrition forward to children and their parents at risk of malnutrition and disease. www.GardenofLife.com./VitaminAngels Vitamin Code Kids is a non-GMO verified children's multivitamin with whole food vitamins and minerals to support your active, growing child. Vitamin Code Kids is a non-GMO verified children's multivitamin with whole food vitamins and minerals to support your active, growing child. Sug"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'gol-vitamin-code-kids-chewable' and audience = 'kids';

-- https://dsld.od.nih.gov/label/273127 — "Suggested Use: For children ages 3 and older, give 1 piece 30-60 minutes before bedtime."
update public.rating_records set "minAgeMonths" = 36, "maxAgeMonths" = null where id = 'goodday-b282-kids-sleep-50' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=19253175-4185-468d-9d3d-9b53be764e18 — "otherwise use age. • if needed, repeat dose every 6-8 hours • do not use more than 4 times a day Dosing Chart Weight (lb) Age (yr) Tablets under 24 under 2 ask a doctor 24-35 2-3 1 36-47 4-5 1 ½ 48-59 6-8 2 60-71 9-10 2 ½ 72-95 11 3 Dosing Chart Weight (lb) Age (yr) Tablets under 24 under 2 ask a doctor 24-35 2-3 1 36-47 4-5 1 &#xBD;"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b109-childrens-ibuprofen-d5d7' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=cd06ffc5-4921-4b2d-88ea-939fa4daf59c — "otherwise use age. • if needed, repeat dose every 6-8 hours • do not use more than 4 times a day Dosing Chart Weight (lb) Age (yr) Tablets under 24 under 2 ask a doctor 24-35 2-3 1 36-47 4-5 1 ½ 48-59 6-8 2 60-71 9-10 2 ½ 72-95 11 3 Dosing Chart Weight (lb) Age (yr) Tablets under 24 under 2 ask a doctor 24-35 2-3 1 36-47 4-5 1 &#xBD;"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b109-childrens-ibuprofen-e356' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=e56edd0e-4873-41bc-a727-05c02ec943ed — "Directions • use only with enclosed dosing cup • find right dose on chart below • mL = milliliter adults and children 6 years and over 5 mL or 10 mL once daily depending upon severity of symptoms; adults 65 years and over 5 mL once daily; children 2 to under 6 years of age 2.5 mL once daily"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b111-childrens-all-day-allergy-3b14' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=e56edd0e-4873-41bc-a727-05c02ec943ed — "Directions • use only with enclosed dosing cup • find right dose on chart below • mL = milliliter adults and children 6 years and over 5 mL or 10 mL once daily depending upon severity of symptoms; adults 65 years and over 5 mL once daily; children 2 to under 6 years of age 2.5 mL once daily"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b111-childrens-all-day-allergy-3b14-240-ml' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=19120ef7-e9ca-435d-beab-6278b5756d6b — "Directions • use only with enclosed dosing cup • find right dose on chart below • mL = milliliter adults and children 6 years and over 5 mL or 10 mL once daily depending upon severity of symptoms; adults 65 years and over 5 mL once daily; children 2 to under 6 years of age 2.5 mL once daily"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b111-childrens-all-day-allergy-b790' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=8a87104f-94a4-4585-afd5-d610eea32e39 — "Directions • do not take more than 6 doses in any 24-hour period • measure only with dosage cup provided • keep dosage cup with product • mL = milliliter age dose adults and children 12 years and over 20 mL every 4 hours children 6 to under 12 years 10 mL every 4 hours children under 6 year"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'goodsense-b111-childrens-cold-and-cough-4184' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2ffe0fbc-236d-417b-bbfd-5b9294f3c90a — "Directions • do not take more than 6 doses in any 24-hour period • measure only with dosage cup provided • keep dosage cup with product • mL = milliliter age dose adults and children 12 years over 20 mL every 4 hours children 6 to under 12 years 10 mL every 4 hours children under 6 years do"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'goodsense-b111-childrens-cold-cough-4184' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=7b4c7e4c-1536-45ab-a59b-4d5dd8eb2eb4 — "otherwise, use age. • pull yellow part of syringe until it reaches and stays at the correct dose • dispense liquid slowly into child’s mouth, toward inner cheek • repeat dose every 4 hours while symptoms last • do not give more than 5 times in 24 hours • replace cap tightly to maintain child resistance Dosing Chart Weight (lb) Age (yr) Dose (mL)* under 24 under 2 years ask a doctor 24-35 2-3 years 5 mL * or as directed by a doctor Attention: use only enclosed syringe specifically designed for us"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b111-childrens-pain-and-fever-237e' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c6b79501-d08b-4430-9545-70da5f545975 — "otherwise, use age. • remove the child protective cap and squeeze your child’s dose into the dosing cup • repeat dose every 4 hours while symptoms last • do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (mL)* under 24 under 2 years ask a doctor 24-35 2-3 years 5 mL 36-47 4-5 years 7.5 mL 48-59 6-8 years 10 mL 60-71 9-10 years 12.5 mL 72-95 11 years 15 mL *or as directed by a doctor Attention: use only enclosed dosing cup specifically designed for use with this product. Weight"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b111-childrens-pain-and-fever-237e-118-ml' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c6b79501-d08b-4430-9545-70da5f545975 — "otherwise, use age. • remove the child protective cap and squeeze your child’s dose into the dosing cup • repeat dose every 4 hours while symptoms last • do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (mL)* under 24 under 2 years ask a doctor 24-35 2-3 years 5 mL 36-47 4-5 years 7.5 mL 48-59 6-8 years 10 mL 60-71 9-10 years 12.5 mL 72-95 11 years 15 mL *or as directed by a doctor Attention: use only enclosed dosing cup specifically designed for use with this product. Weight"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b111-childrens-pain-and-fever-237e-148-ml' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c6b79501-d08b-4430-9545-70da5f545975 — "otherwise, use age. • remove the child protective cap and squeeze your child’s dose into the dosing cup • repeat dose every 4 hours while symptoms last • do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (mL)* under 24 under 2 years ask a doctor 24-35 2-3 years 5 mL 36-47 4-5 years 7.5 mL 48-59 6-8 years 10 mL 60-71 9-10 years 12.5 mL 72-95 11 years 15 mL *or as directed by a doctor Attention: use only enclosed dosing cup specifically designed for use with this product. Weight"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b111-childrens-pain-and-fever-237e-236-ml' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=45ddd71d-de6c-4e21-a22a-0b37afcc429b — "otherwise, use age. •remove the children protective cap and squeeze your child’s dose into the dosing cup •repeat dose every 4 hours while symptoms last •do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (mL or tsp)* under 24 under 2 years ask a doctor 24-35 2-3 years 5 mL (1 tsp) 36-47 4-5 years 7.5 mL ( 1 ½ tsp) 48-59 6-8 years 10 mL (2 tsp) 60-71 9-10 years 12.5 mL (2 ½ tsp) 72-95 11 years 15 mL (3 tsp) *or as directed by a doctor Attention: use only enclosed dosing cup spec"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b111-childrens-pain-and-fever-23fa' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ab96395c-a19e-40d6-b37e-7f988026fc95 — "otherwise, use age. • remove the child protective cap and squeeze your child’s dose into the dosing cup • repeat dose every 4 hours while symptoms last • do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (mL)* under 24 under 2 years ask a doctor 24-35 2-3 years 5 mL 36-47 4-5 years 7.5 mL 48-59 6-8 years 10 mL 60-71 9-10 years 12.5 mL 72-95 11 years 15 mL *or as directed by a doctor Attention: use only enclosed dosing cup specifically designed for use with this product. Weight"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b111-childrens-pain-and-fever-3964' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ab96395c-a19e-40d6-b37e-7f988026fc95 — "otherwise, use age. • remove the child protective cap and squeeze your child’s dose into the dosing cup • repeat dose every 4 hours while symptoms last • do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (mL)* under 24 under 2 years ask a doctor 24-35 2-3 years 5 mL 36-47 4-5 years 7.5 mL 48-59 6-8 years 10 mL 60-71 9-10 years 12.5 mL 72-95 11 years 15 mL *or as directed by a doctor Attention: use only enclosed dosing cup specifically designed for use with this product. Weight"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b111-childrens-pain-and-fever-3964-148-ml' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=61a88a72-cf4f-4ec9-bc24-e110adfb98ba — "otherwise, use age. • remove the child protective cap and squeeze your child’s dose into the dosing cup • repeat dose every 4 hours while symptoms last • do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (mL)* under 24 under 2 years ask a doctor 24-35 2-3 years 5 mL 36-47 4-5 years 7.5 mL 48-59 6-8 years 10 mL 60-71 9-10 years 12.5 mL 72-95 11 years 15 mL *or as directed by a doctor Attention: use only enclosed dosing cup specifically designed for use with this product. Weight"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b111-childrens-pain-and-fever-952c' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=61a88a72-cf4f-4ec9-bc24-e110adfb98ba — "otherwise, use age. • remove the child protective cap and squeeze your child’s dose into the dosing cup • repeat dose every 4 hours while symptoms last • do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (mL)* under 24 under 2 years ask a doctor 24-35 2-3 years 5 mL 36-47 4-5 years 7.5 mL 48-59 6-8 years 10 mL 60-71 9-10 years 12.5 mL 72-95 11 years 15 mL *or as directed by a doctor Attention: use only enclosed dosing cup specifically designed for use with this product. Weight"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b111-childrens-pain-and-fever-952c-148-ml' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=61a88a72-cf4f-4ec9-bc24-e110adfb98ba — "otherwise, use age. • remove the child protective cap and squeeze your child’s dose into the dosing cup • repeat dose every 4 hours while symptoms last • do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (mL)* under 24 under 2 years ask a doctor 24-35 2-3 years 5 mL 36-47 4-5 years 7.5 mL 48-59 6-8 years 10 mL 60-71 9-10 years 12.5 mL 72-95 11 years 15 mL *or as directed by a doctor Attention: use only enclosed dosing cup specifically designed for use with this product. Weight"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b111-childrens-pain-and-fever-952c-236-ml' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=b8e3ad4f-3212-4674-bcdf-a60a6b23d7bb — "otherwise use age. • if needed, repeat dose every 6-8 hours • do not use more than 4 times a day • replace original bottle cap to maintain child resistance • wash dosage cup after each use Dosing Chart Weight (lb) Age (yr) Dose (mL)** under 24 lbs under 2 years ask a doctor 24-35 lbs 2-3 years 5 mL 36-47 lbs 4-5 years 7.5 mL 48-59 lbs 6-8 years 10 mL 60-71 lbs 9-10 years 12.5 mL 72-95 lbs 11 years 15 mL **or as directed by a doctor Weight (lb) Age (yr) Dose (mL)** under 24 lbs under 2 years ask"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b111-ibuprofen-21a3' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=b8e3ad4f-3212-4674-bcdf-a60a6b23d7bb — "otherwise use age. • if needed, repeat dose every 6-8 hours • do not use more than 4 times a day • replace original bottle cap to maintain child resistance • wash dosage cup after each use Dosing Chart Weight (lb) Age (yr) Dose (mL)** under 24 lbs under 2 years ask a doctor 24-35 lbs 2-3 years 5 mL 36-47 lbs 4-5 years 7.5 mL 48-59 lbs 6-8 years 10 mL 60-71 lbs 9-10 years 12.5 mL 72-95 lbs 11 years 15 mL **or as directed by a doctor Weight (lb) Age (yr) Dose (mL)** under 24 lbs under 2 years ask"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b111-ibuprofen-21a3-150-ml' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=b8e3ad4f-3212-4674-bcdf-a60a6b23d7bb — "otherwise use age. • if needed, repeat dose every 6-8 hours • do not use more than 4 times a day • replace original bottle cap to maintain child resistance • wash dosage cup after each use Dosing Chart Weight (lb) Age (yr) Dose (mL)** under 24 lbs under 2 years ask a doctor 24-35 lbs 2-3 years 5 mL 36-47 lbs 4-5 years 7.5 mL 48-59 lbs 6-8 years 10 mL 60-71 lbs 9-10 years 12.5 mL 72-95 lbs 11 years 15 mL **or as directed by a doctor Weight (lb) Age (yr) Dose (mL)** under 24 lbs under 2 years ask"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b111-ibuprofen-21a3-240-ml' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=6127469c-143f-4dd2-bd37-6630291fcd5a — "otherwise use age. • if needed, repeat dose every 6-8 hours • do not use more than 4 times a day • replace original bottle cap to maintain child resistance • wash dosage cup after each use Dosing Chart Weight (lb) Age (yr) Dose (mL)** under 24 lbs under 2 years ask a doctor 24-35 lbs 2-3 years 5 mL 36-47 lbs 4-5 years 7.5 mL 48-59 lbs 6-8 years 10 mL 60-71 lbs 9-10 years 12.5 mL 72-95 lbs 11 years 15 mL **or as directed by a doctor Dosing Chart Weight (lb) Age (yr) Dose (mL)** under 24 lbs under"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b111-ibuprofen-749e' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=6127469c-143f-4dd2-bd37-6630291fcd5a — "otherwise use age. • if needed, repeat dose every 6-8 hours • do not use more than 4 times a day • replace original bottle cap to maintain child resistance • wash dosage cup after each use Dosing Chart Weight (lb) Age (yr) Dose (mL)** under 24 lbs under 2 years ask a doctor 24-35 lbs 2-3 years 5 mL 36-47 lbs 4-5 years 7.5 mL 48-59 lbs 6-8 years 10 mL 60-71 lbs 9-10 years 12.5 mL 72-95 lbs 11 years 15 mL **or as directed by a doctor Dosing Chart Weight (lb) Age (yr) Dose (mL)** under 24 lbs under"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b111-ibuprofen-749e-150-ml' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=6127469c-143f-4dd2-bd37-6630291fcd5a — "otherwise use age. • if needed, repeat dose every 6-8 hours • do not use more than 4 times a day • replace original bottle cap to maintain child resistance • wash dosage cup after each use Dosing Chart Weight (lb) Age (yr) Dose (mL)** under 24 lbs under 2 years ask a doctor 24-35 lbs 2-3 years 5 mL 36-47 lbs 4-5 years 7.5 mL 48-59 lbs 6-8 years 10 mL 60-71 lbs 9-10 years 12.5 mL 72-95 lbs 11 years 15 mL **or as directed by a doctor Dosing Chart Weight (lb) Age (yr) Dose (mL)** under 24 lbs under"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b111-ibuprofen-749e-240-ml' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c79e65e7-149b-450f-b083-99e16ff71729 — "otherwise use age. • dispense liquid slowly into the child’s mouth, toward the inner cheek • if needed, repeat dose every 6-8 hours • do not use more than 4 times a day Dosing Chart Weight (lbs) Age (mos) Dose (mL) under 6 mos ask a doctor 12-17 lbs 6-11 mos 1.25 mL 18-23 lbs 12-23 mos 1.875 mL Dosing Chart Weight (lbs) Age (mos) Dose (mL) under 6 mos ask a doctor 12-17 lbs 6-11 mos 1.25 mL 18-23 lbs 12-23 mos 1.875 mL Uses temporarily: • reduces fever • relieves minor aches and pains due to the"
update public.rating_records set "minAgeMonths" = 6, "maxAgeMonths" = null where id = 'goodsense-b111-ibuprofen-92a3' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=321d6b3a-3dff-4334-b6ee-6ac801b9907c — "otherwise use age. • if needed, repeat dose every 6-8 hours • do not use more than 4 times a day • replace original bottle cap to maintain child resistance • wash dosage cup after each use Dosing Chart Weight (lb) Age (yr) Dose (mL)** under 24 lbs under 2 years ask a doctor 24-35 lbs 2-3 years 5 mL 36-47 lbs 4-5 years 7.5 mL 48-59 lbs 6-8 years 10 mL 60-71 lbs 9-10 years 12.5 mL 72-95 lbs 11 years 15 mL **or as directed by a doctor Dosing Chart Weight (lb) Age (yr) Dose (mL)** under 24 lbs under"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b111-ibuprofen-9de3' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=321d6b3a-3dff-4334-b6ee-6ac801b9907c — "otherwise use age. • if needed, repeat dose every 6-8 hours • do not use more than 4 times a day • replace original bottle cap to maintain child resistance • wash dosage cup after each use Dosing Chart Weight (lb) Age (yr) Dose (mL)** under 24 lbs under 2 years ask a doctor 24-35 lbs 2-3 years 5 mL 36-47 lbs 4-5 years 7.5 mL 48-59 lbs 6-8 years 10 mL 60-71 lbs 9-10 years 12.5 mL 72-95 lbs 11 years 15 mL **or as directed by a doctor Dosing Chart Weight (lb) Age (yr) Dose (mL)** under 24 lbs under"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b111-ibuprofen-9de3-150-ml' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=3d2fa7ad-1574-4c79-959d-3ee284468a99 — "otherwise use age. • dispense liquid slowly into the child’s mouth, toward the inner cheek • if needed, repeat dose every 6-8 hours • do not use more than 4 times a day Dosing Chart Weight (lbs) Age (mos) Dose (mL) under 6 mos ask a doctor 12-17 lbs 6-11 mos 1.25 mL 18-23 lbs 12-23 mos 1.875 mL Dosing Chart Weight (lbs) Age (mos) Dose (mL) under 6 mos ask a doctor 12-17 lbs 6-11 mos 1.25 mL 18-23 lbs 12-23 mos 1.875 mL Uses temporarily: • reduces fever • relieves minor aches and pains due to the"
update public.rating_records set "minAgeMonths" = 6, "maxAgeMonths" = null where id = 'goodsense-b111-infants-ibuprofen-ebbe' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a7cc3964-e8fa-41da-89ca-b0d2aa80f2a7 — "otherwise, use age. • pull yellow part of syringe until it reaches and stays at the correct dose • dispense liquid slowly into child’s mouth, toward inner cheek • repeat dose every 4 hours while symptoms last • do not give more than 5 times in 24 hours • replace cap tightly to maintain child resistance Dosing Chart Weight (lb) Age (yr) Dose (mL)* under 24 under 2 years ask a doctor 24-35 2-3 years 5 mL * or as directed by a doctor Attention: use only enclosed syringe specifically designed for us"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b111-infants-pain-and-fever-86ed' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=637e309d-9846-45a1-ad11-f67ea85c87b8 — "Directions • use only with enclosed dosing cup adults and children 6 years and over 2 teaspoonfuls (tsp) daily; do not take more than 2 teaspoonfuls (tsp) in 24 hours children 2 to under 6 years of age 1 teaspoonful (tsp) daily; do not take more than 1 teaspoonful (tsp) in 24 hours children"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b112-childrens-allergy-relief-3685' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4ce244e2-9fbc-4371-8806-789fd3a61a09 — "Directions • use only with enclosed dosing cup adults and children 6 years and over 2 teaspoonfuls (tsp) daily; do not take more than 2 teaspoonfuls (tsp) in 24 hours children 2 to under 6 years of age 1 teaspoonful (tsp) daily; do not take more than 1 teaspoonful (tsp) in 24 hours children"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b112-childrens-allergy-relief-3685-240-ml' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=1cd1d710-0c4d-49ef-8b7d-daac8597b2a9 — "Directions use only with enclosed dosing cup adults and children 6 years and over 2 teaspoonfuls (tsp) daily; do not take more than 2 teaspoonfuls (tsp) in 24 hours children 2 to under 6 years of age 1 teaspoonful (tsp) daily; do not take more than 1 teaspoonful (tsp) in 24 hours children u"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-b112-product-7da9' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a8fc1b0c-dd69-4567-8eea-de4d9b0c7740 — "otherwise use age. • if needed, repeat dose every 6-8 hours • do not use more than 4 times a day Dosing Chart Weight (lb) Age (yr) Tablets under 24 under 2 ask a doctor 24-35 2-3 1 36-47 4-5 1 ½ 48-59 6-8 2 60-71 9-10 2 ½ 72-95 11 3 Dosing Chart Weight (lb) Age (yr) Tablets under 24 under 2 ask a doctor 24-35 2-3 1 36-47 4-5 1 &#xBD;"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'goodsense-childrens-ibuprofen-chew' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=cb6df361-b8e5-4e2f-945f-c20159d76c4f — "Directions do not take more than directed do not take more than 6 doses in 24 hours mL = milliliter only use the dosing cup provided find right dose on chart below take every 4 to 6 hours, or as directed by a doctor children under 2 years: do not use children 2 to 5 years: do not use unless"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'healtha2z-b102-kids-diphen-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=f4b9fcfc-f3f7-4ce0-8f97-3d475081aa67 — "Directions read the Quick Start Guide for how to: prime the bottle use the spray clean the spray nozzle shake gently before each use use this product only once a day do not use more than directed ADULTS AND CHILDREN 12 YEARS OF AGE AND OLDER Week 1: use 2 sprays in each nostril daily Week 2"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'healtha2z-b96-fluticasone-50-kids-72' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=44c90cbe-8ece-4dd8-9ea5-7f8d6f4c0096 — "otherwise, use age. this product will soften in mouth for ease of chewing repeat dose every 4 hours while symptoms last do not give more than 5 times in 24 hours do not give for more than 5 days unless directed by a doctor Weight (lb) Age (yr) Dose (chewable tablets)** Under 24 Under 2 Ask a doctor 24-35 2-3 1 tablet 36-47 4-5 1 1/2 tablets 48-59 6-8 2 tablets 60-71 9-10 2 1/2 tablets 72-95 11 3 tablets **or as directed by a doctor Weight (lb) Age (yr) Dose (chewable tablets)** Under 24 Under 2"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'healtha2z-childrens-apap-chew' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=8dae1ad1-14fa-4e4e-8c76-889ff1d0bee1 — "Directions Children 2 years to under 6 years Dissolve 2 tablets under tongue every 15 minutes up to 8 doses, then every 4 hours until relieved. Children 6 years to under 12 years Dissolve 3 tablets under tongue every 15 minutes up to 8 doses, then every 4 hours until relieved. Adults and ch"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'hylands-4kids-calm-restful' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=798e2a4d-da2d-4bbd-a9b8-574490ef7357 — "Children 2 years to under 6 years 5 mL up to 6 times per day (every 4 hours). Children 6 years to under 12 years 10 mL up to 6 times per day (every 4 hours). Adults and children 12 years and over 15 mL up to 6 times per day (every 4 hours). Children 2 years to under 6 years 5 mL up to 6 times per day (every 4 hours). Children 6 years to under 12 years 10 mL up to 6 times per day (every 4 hours). Adults and children 12 years and over 15 mL up to 6 times per day (every 4 hours). Uses* ■ Helps temp"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'hylands-4kids-cold-n-cough' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=7923e59a-f62c-44df-e053-2991aa0afc1e — "Children 2 years to under 6 years 5 mL at bedtime and every 4 hours during the night until relieved. Children 6 years to under 12 years 10 mL at bedtime and every 4 hours during the night until relieved. Adults and children 12 years and over 15 mL at bedtime and every 4 hours during the night until relieved. Children 2 years to under 6 years 5 mL at bedtime and every 4 hours during the night until relieved. Children 6 years to under 12 years 10 mL at bedtime and every 4 hours during the night un"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'hylands-4kids-cold-n-cough-night-grape' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=71e93027-33c9-6147-e053-2a95a90aaa09 — "Children 2 years to under 6 years 5 mL at bedtime and every 4 hours during the night until relieved. Children 6 years to under 12 years 10 mL at bedtime and every 4 hours during the night until relieved. Adults and children 12 years and over 15 mL at bedtime and every 4 hours during the night until relieved. Children 2 years to under 6 years 5 mL at bedtime and every 4 hours during the night until relieved. Children 6 years to under 12 years 10 mL at bedtime and every 4 hours during the night un"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'hylands-4kids-cold-n-cough-night-original' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=804e0e7a-20eb-128b-e053-2991aa0aa82c — "Directions Measure only with the dosing cup provided Do not use dosing cup with other products On dosing cup, mL = milliliter, tsp = teaspoon Children 2 years to under 6 years 5 mL or 1 teaspoon up to 6 times per day (every 4 hours) Children 6 years to under 12 years 10 mL or 2 teaspoons up"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'hylands-4kids-cold-n-cough-original' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a00f1db3-cae4-5729-e053-2a95a90ab001 — "Children 2 years to under 6 years At onset of symptoms, dissolve 1 tablet under tongue every hour up to 4 hours. Children 6 years to under 12 years At onset of symptoms, dissolve 2 tablets under tongue every hour up to 4 hours. Adults and children 12 years and over At onset of symptoms, dissolve 3 tablets under tongue every hour up to 4 hours. Children 2 years to under 6 years At onset of symptoms, dissolve 1 tablet under tongue every hour up to 4 hours. Children 6 years to under 12 years At ons"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'hylands-4kids-stuffy-nose-sinus' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=d934cc8a-1e43-4942-858a-05b5d068679a — "Children under 6 months Ask a doctor before use. Children 6 months to under 1 year 2.5 mL up to 4 times per day (every 6 hours). Children 1 year to under 3 years 5 mL up to 6 times per day (every 4 hours). Children under 6 months Ask a doctor before use. Children 6 months to under 1 year 2.5 mL up to 4 times per day (every 6 hours). Children 1 year to under 3 years 5 mL up to 6 times per day (every 4 hours). Uses* ■ Helps temporarily relieve symptoms of common cold in children, including: ■ accu"
update public.rating_records set "minAgeMonths" = 6, "maxAgeMonths" = null where id = 'hylands-baby-mucus-cold-day' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=736b2487-e81d-d172-e053-2a91aa0ab0cf — "Children under 6 months Ask a doctor before use. Children 6 months to under 1 year 2.5 mL at bedtime and every 6 hours during the night until relieved. Children 1 year to under 3 years 5 mL at bedtime and every 4 hours during the night until relieved. Children under 6 months Ask a doctor before use. Children 6 months to under 1 year 2.5 mL at bedtime and every 6 hours during the night until relieved. Children 1 year to under 3 years 5 mL at bedtime and every 4 hours during the night until reliev"
update public.rating_records set "minAgeMonths" = 6, "maxAgeMonths" = null where id = 'hylands-baby-mucus-cold-night' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=7576bd5e-502e-4edf-99da-59cb1e97043f — "Children under 6 months Ask a doctor before use. Children 6 months to under 1 year At onset of symptoms, dissolve 2 tablets on tongue every hour up to 4 hours. Children 1 year to under 3 years At onset of symptoms, dissolve 3 tablets on tongue every hour up to 4 hours. Children under 6 months Ask a doctor before use. Children 6 months to under 1 year At onset of symptoms, dissolve 2 tablets on tongue every hour up to 4 hours. Children 1 year to under 3 years At onset of symptoms, dissolve 3 tabl"
update public.rating_records set "minAgeMonths" = 6, "maxAgeMonths" = null where id = 'hylands-baby-tiny-cold-day' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=275f18d5-739e-4055-9553-10ae2be836ad — "Children under 6 months Ask a doctor before use. Children 6 months to under 1 year At onset of symptoms, dissolve 2 tablets on tongue every hour up to 4 hours as needed. Children 1 year to under 3 years At onset of symptoms, dissolve 3 tablets on tongue every hour up to 4 hours as needed. Children under 6 months Ask a doctor before use. Children 6 months to under 1 year At onset of symptoms, dissolve 2 tablets on tongue every hour up to 4 hours as needed. Children 1 year to under 3 years At onse"
update public.rating_records set "minAgeMonths" = 6, "maxAgeMonths" = null where id = 'hylands-baby-tiny-cold-night' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=63ce9942-a299-4d9b-b63b-35b297472dc9 — "Adults and children 12 years and over As a relaxant: swallow 1-2 tablets with water until relieved, up to 3 times per day. Children 6 years to under 12 years As a relaxant: swallow 1 tablet with water until relieved, up to 3 times per day. Adults and children 12 years and over As a relaxant: swallow 1-2 tablets with water until relieved, up to 3 times per day. Children 6 years to under 12 years As a relaxant: swallow 1 tablet with water until relieved, up to 3 times per day."
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'hylands-calms-forte' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=d0eb15c6-bf12-19b7-e053-2a95a90abbe0 — "■ On dosing cup, mL = millilite Children 2 years to under 6 years 5 mL up to 6 times per day (every 4 hours). Children 6 years to under 12 years 10 mL up to 6 times per day (every 4 hours). Adults and children 12 years and over 15 mL up to 6 times per day (every 4 hours). Children 2 years to under 6 years 5 mL up to 6 times per day (every 4 hours). Children 6 years to under 12 years 10 mL up to 6 times per day (every 4 hours). Adults and children 12 years and over 15 mL up to 6 times per day (ev"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'hylands-kids-cough-mucus-day' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=d83e7877-f599-b364-e053-2995a90ab35f — "Children 2 years to under 6 years 5 mL at bedtime and every 4 hours during the night until relieved. Children 6 years to under 12 years 10 mL at bedtime and every 4 hours during the night until relieved. Adults and children 12 years and over 15 mL at bedtime and every 4 hours during the night until relieved. Children 2 years to under 6 years 5 mL at bedtime and every 4 hours during the night until relieved. Children 6 years to under 12 years 10 mL at bedtime and every 4 hours during the night un"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'hylands-kids-cough-mucus-night' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=5e9924be-4dad-324a-e053-2a91aa0a8ec1 — "Directions Adults & Children 12 years and over: Dissolve 2-3 tablets under tongue ½ hour to 1 hour before retiring. Children 6 years to under 12 years of age: Dissolve 1-2 tablets under tongue ½ hour to 1 hour before retiring."
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'hylands-rest' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=8ad9775f-367c-45c9-890d-69a3734965f1 — "Directions Adults and children 12 years and over: Dissolve 2-3 tablets under tongue at bedtime, then 2-3 tablets every 4 hours during the night as necessary. Children 6 years to under 12 years: Dissolve 1-2 tablets under tongue at bedtime, then 1-2 tablets every 4 hours during the night as"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'hylands-sleep' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=db5ed801-7a7e-3c83-0172-77f914daaa5a — "otherwise use age. Dosing Chart Weight (lb) Age (mos) Dose (mL) under 6 mos ask a doctor 12-17 lb 6-11 mos 1.25 mL 18-23 lb 12-23 mos 1.875 mL Dosing Chart Weight (lb) Age (mos) Dose (mL) under 6 mos ask a doctor 12-17 lb 6-11 mos 1.25 mL 18-23 lb 12-23 mos 1.875 mL Uses temporarily: • reduces fever • relieves minor aches and pains due to the common cold, flu, headaches and toothaches Ask a doctor before use if • stomach bleeding warning applies to the child • child has problems or serious side"
update public.rating_records set "minAgeMonths" = 6, "maxAgeMonths" = null where id = 'infants-advil-drops' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=07d4c400-b182-92f7-7574-9e0e94c39cce — "otherwise use age. • repeat dose every 6-8 hours , if needed • do not use more than 4 times a day Dosing Chart Weight (lb) Age (yr) Dose (tablets) under 24 lb under 2 yr ask a doctor 24-35 lb 2-3 yr 1 tablet 36-47 lb 4-5 yr 1 ½ tablets 48-59 lb 6-8 yr 2 tablets 60-71 lb 9-10 yr 2 ½ tablets 72-95 lb 11 yr 3 tablets Dosing Chart Weight (lb) Age (yr) Dose (tablets) under 24 lb under 2 yr ask a doctor 24-35 lb 2-3 yr 1 tablet 36-47 lb 4-5 yr 1 &#xBD;"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'junior-strength-advil' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=5ed0d404-c54d-b05f-578a-d2730e8a78ee — "otherwise use age. • repeat dose every 6-8 hours , if needed • do not use more than 4 times a day Dosing Chart Weight (lb) Age (yr) Dose (tablets) under 48 lb under 6 yr ask a doctor 48-71 lb 6-10 yr 2 tablets 72-95 lb 11 yr 3 tablets Dosing Chart Weight (lb) Age (yr) Dose (tablets) under 48 lb under 6 yr ask a doctor 48-71 lb 6-10 yr 2 tablets 72-95 lb 11 yr 3 tablets USES temporarily: • reduces fever • relieves minor aches and pains due to the common cold, flu, sore throat, headaches and tooth"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'junior-strength-advil-coated' and audience = 'kids';

-- https://dsld.od.nih.gov/label/239486 — "Suggested Use: Children 2 and 3 years of age: Chew one (1) gummy daily. Children 4 years of age and older: Chew two (2) gummies daily. This product requires adult supervision and is not to be dispensed by children. Keep out of the reach of children. Kirkland Signature Children's Complete Multi"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'kirkland-childrens-multi-gummies-palm' and audience = 'kids';

-- https://dsld.od.nih.gov/label/303559 — "Suggested use: As a dietary supplement, parents may give each child, two to three years old, one (1) gummy bear per day. Parents may give each child, four years old or older, two (2) gummy bears per day. Not recommended for children under two years of age due to choking. Keep out of the reach"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'lil-critters-gummy-vites-palm' and audience = 'kids';

-- https://dsld.od.nih.gov/label/271868 — "Suggested Use: As a dietary supplement, parents may give each child, four years old or older up to two (2) gummy bears per day. Not recommended for children under four years of age. Keep out of the reach of children"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'lil-critters-immune-c-zinc-d-gummies-palm' and audience = 'kids';

-- https://dsld.od.nih.gov/label/300217 — "Suggested use: kids 2-3 years of age take 1 gummy daily. Children 2-3 yrs Children 4+ yrs"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'mama-bear-kids-black-elderberry-gummies' and audience = 'kids';

-- https://dsld.od.nih.gov/label/266481 — "Directions: Children 2-3 years of age, chew one (1) gummy per day, under adult supervision. Children 4 years of age and older chew two (2) gummies per day, under adult supervision. children 2-3 years of age children 4 years of age and older"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'mama-bear-organic-kids-multivitamin-gummies' and audience = 'kids';

-- https://dsld.od.nih.gov/label/300215 — "Suggested use: Kids 2 years of age and older take 1 gummy daily."
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'mama-bear-organic-kids-vitamin-d3-gummies' and audience = 'kids';

-- https://dsld.od.nih.gov/label/300216 — "Suggested use: Kids 2 years of age and older take 1 gummy daily."
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'mama-bear-vegan-kids-vitamin-c-gummies' and audience = 'kids';

-- https://thrivemarket.com/p/maryruths-infant-vitamin-c-liquid-drops-orange-vanilla — "How to Use: Ages 6-12 months"
update public.rating_records set "minAgeMonths" = 6, "maxAgeMonths" = 12 where id = 'maryruth-infant-c-drops' and audience = 'kids';

-- https://thrivemarket.com/p/maryruths-infant-multivitamin-with-iron-liquid-drops-orange-vanilla — "How to Use: Ages 6-12 months"
update public.rating_records set "minAgeMonths" = 6, "maxAgeMonths" = 12 where id = 'maryruth-infant-multi-iron' and audience = 'kids';

-- https://thrivemarket.com/p/maryruths-kids-immunity-gummies-mixed-berry — "How to Use: Ages 4+, take 2 gummies per day or as recomm"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'maryruth-kids-immunity-gummies' and audience = 'kids';

-- https://thrivemarket.com/p/maryruths-kids-liquid-nighttime-multimineral-with-lutein-peaches-and-cream — "How to Use: Ages 1-3 years"
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'maryruth-kids-nighttime-multimineral' and audience = 'kids';

-- https://dsld.od.nih.gov/label/331108 — "Suggested use: Ages 4+, take up to 2 gummies daily or as recommended by a physician or healthcare professional. keep out of reach of children."
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'maryruth-organic-kids-multi-gummies-sunflower' and audience = 'kids';

-- https://dsld.od.nih.gov/label/327724 — "Suggested use: Shake gently before use. Ages 1-3 years, take up to 1 mL daily, or as recommended by a physician or healthcare professional. Keep out of reach of children Please consult with a physician or healthcare professional before starting any health supplement, especially if pregnant or"
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = 47 where id = 'maryruth-toddler-c-drops' and audience = 'kids';

-- https://dsld.od.nih.gov/label/251085 — "This product is recommended for children five years of age and older. This product is recommended for children five years of age and older. Keep out of reach of children. Once open, consume within three months."
update public.rating_records set "minAgeMonths" = 60, "maxAgeMonths" = null where id = 'megafood-kids-one-daily-mini' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=05e26650-81b3-d7b1-e063-6394a90a14ed — "otherwise, use age ▪ remove cap and seal, then insert the adapter plug by pushing down firmly until a tight seal is formed ▪ top of plug should be flush with bottle neck and not removeable ▪ push air out of syringe and insert syringe tip into adapter plug opening ▪ flip bottle upside down ▪ pull plunger of syringe up to correct dose ▪ dispense liquid slowly into child’s mouth, toward inner cheek ▪ repeat dose every 4 hours while symptoms last ▪ do not give more than 5 times in 24 hours ▪ replace"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'mommys-bliss-infants-pain-fever' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=152189e5-391c-42d3-a03b-c8364e2de6bf — "otherwise use age. if needed, repeat dose every 6-8 hours do not use more than 4 times a day replace original bottle cap to maintain child resistance Dosing Chart Weight (lb) Age (yr) Dose (mL) or as directed by a doctor under 24 under 2 years ask a doctor 24-35 lbs 2-3 years 5 mL 36-47 lbs 4-5 years 7.5 mL 48-59 lbs 6-8 years 10 mL 60-71 lbs 9-10 years 12.5 mL 72-95 lbs 11 years 15 mL Dosing Chart Weight (lb) Age (yr) Dose (mL) or as directed by a doctor under 24 under 2 years ask a doctor 24-3"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'motrin-b184-bubble-4' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=9e1cdef7-921f-4163-869c-6c062e31c5bb — "otherwise use age. if needed, repeat dose every 6-8 hours do not use more than 4 times a day replace original bottle cap to maintain child resistance Dosing Chart Weight (lb) Age (yr) Dose (mL) or as directed by a doctor under 24 under 2 years ask a doctor 24-35 lbs 2-3 years 5 mL 36-47 lbs 4-5 years 7.5 mL 48-59 lbs 6-8 years 10 mL 60-71 lbs 9-10 years 12.5 mL 72-95 lbs 11 years 15 mL Dosing Chart Weight (lb) Age (yr) Dose (mL) or as directed by a doctor under 24 under 2 years ask a doctor 24-3"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'motrin-b184-df-berry-4' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=9e1cdef7-921f-4163-869c-6c062e31c5bb — "otherwise use age. if needed, repeat dose every 6-8 hours do not use more than 4 times a day replace original bottle cap to maintain child resistance Dosing Chart Weight (lb) Age (yr) Dose (mL) or as directed by a doctor under 24 under 2 years ask a doctor 24-35 lbs 2-3 years 5 mL 36-47 lbs 4-5 years 7.5 mL 48-59 lbs 6-8 years 10 mL 60-71 lbs 9-10 years 12.5 mL 72-95 lbs 11 years 15 mL Dosing Chart Weight (lb) Age (yr) Dose (mL) or as directed by a doctor under 24 under 2 years ask a doctor 24-3"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'motrin-b184-df-berry-8' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=15b0b56d-6188-4937-b541-902022e35b24 — "otherwise use age. if needed, repeat dose every 6-8 hours do not use more than 4 times a day Dosing Chart Weight (lb) Age (yr) Tablets under 24 under 2 ask a doctor 24-35 2-3 1 36-47 4-5 1 ½ 48-59 6-8 2 60-71 9-10 2 ½ 72-95 11 3 Dosing Chart Weight (lb) Age (yr) Tablets under 24 under 2 ask a doctor 24-35 2-3 1 36-47 4-5 1 &#xBD; 72-95 11 3 Uses temporarily: reduces fever relieves minor aches and pains due to the common cold, flu, sore throat, headaches and toothaches Ask a doctor before use if"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'motrin-b184-df-grape-24' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=63ec7636-bf2a-4d52-ab88-fb93d41661ec — "otherwise use age. if needed, repeat dose every 6-8 hours do not use more than 4 times a day Dosing Chart Weight (lb) Age (yr) Tablets under 24 under 2 ask a doctor 24-35 2-3 1 36-47 4-5 1 ½ 48-59 6-8 2 60-71 9-10 2 ½ 72-95 11 3 Dosing Chart Weight (lb) Age (yr) Tablets under 24 under 2 ask a doctor 24-35 2-3 1 36-47 4-5 1 &#xBD;"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'motrin-children-chew-dyed' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=15b0b56d-6188-4937-b541-902022e35b24 — "otherwise use age. if needed, repeat dose every 6-8 hours do not use more than 4 times a day Dosing Chart Weight (lb) Age (yr) Tablets under 24 under 2 ask a doctor 24-35 2-3 1 36-47 4-5 1 ½ 48-59 6-8 2 60-71 9-10 2 ½ 72-95 11 3 Dosing Chart Weight (lb) Age (yr) Tablets under 24 under 2 ask a doctor 24-35 2-3 1 36-47 4-5 1 &#xBD; 72-95 11 3 Uses temporarily: reduces fever relieves minor aches and pains due to the common cold, flu, sore throat, headaches and toothaches Ask a doctor before use if"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'motrin-children-chew-dyefree' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=152189e5-391c-42d3-a03b-c8364e2de6bf — "otherwise use age. if needed, repeat dose every 6-8 hours do not use more than 4 times a day replace original bottle cap to maintain child resistance Dosing Chart Weight (lb) Age (yr) Dose (mL) or as directed by a doctor under 24 under 2 years ask a doctor 24-35 lbs 2-3 years 5 mL 36-47 lbs 4-5 years 7.5 mL 48-59 lbs 6-8 years 10 mL 60-71 lbs 9-10 years 12.5 mL 72-95 lbs 11 years 15 mL Dosing Chart Weight (lb) Age (yr) Dose (mL) or as directed by a doctor under 24 under 2 years ask a doctor 24-3"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'motrin-children-liquid-dyed' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=9e1cdef7-921f-4163-869c-6c062e31c5bb — "otherwise use age. if needed, repeat dose every 6-8 hours do not use more than 4 times a day replace original bottle cap to maintain child resistance Dosing Chart Weight (lb) Age (yr) Dose (mL) or as directed by a doctor under 24 under 2 years ask a doctor 24-35 lbs 2-3 years 5 mL 36-47 lbs 4-5 years 7.5 mL 48-59 lbs 6-8 years 10 mL 60-71 lbs 9-10 years 12.5 mL 72-95 lbs 11 years 15 mL Dosing Chart Weight (lb) Age (yr) Dose (mL) or as directed by a doctor under 24 under 2 years ask a doctor 24-3"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'motrin-children-liquid-dyefree' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c2302bfe-b367-4867-b803-29f066a42dc7 — "otherwise use age. dispense liquid slowly into the child's mouth, toward the inner cheek if needed, repeat dose every 6-8 hours do not use more than 4 times a day Dosing Chart Weight (lb) Age (mos) Dose (mL) under 6 mos ask a doctor 12-17 lbs 6-11 mos 1.25 mL 18-23 lbs 12-23 mos 1.875 mL Dosing Chart Weight (lb) Age (mos) Dose (mL) under 6 mos ask a doctor 12-17 lbs 6-11 mos 1.25 mL 18-23 lbs 12-23 mos 1.875 mL Uses temporarily: reduces fever relieves minor aches and pains due to the common cold"
update public.rating_records set "minAgeMonths" = 6, "maxAgeMonths" = null where id = 'motrin-infants-liquid-dyed' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c57f6ded-c0bd-45ae-823a-4c02ce334d98 — "otherwise use age. dispense liquid slowly into the child's mouth, toward the inner cheek if needed, repeat dose every 6-8 hours do not use more than 4 times a day Dosing Chart Weight (lb) Age (mos) Dose (mL) under 6 mos ask a doctor 12-17 lbs 6-11 mos 1.25 mL 18-23 lbs 12-23 mos 1.875 mL Dosing Chart Weight (lb) Age (mos) Dose (mL) under 6 mos ask a doctor 12-17 lbs 6-11 mos 1.25 mL 18-23 lbs 12-23 mos 1.875 mL Uses temporarily: reduces fever relieves minor aches and pains due to the common cold"
update public.rating_records set "minAgeMonths" = 6, "maxAgeMonths" = null where id = 'motrin-infants-liquid-dyefree' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=1538a75d-582a-9501-e063-6394a90a6c55 — "Directions Directions ■ this product does not contain directions or complete warnings for adult use ■ do not give more than directed (see Overdose warning) ■ measure only with dosing cup provided ■ do not use dosing cup with other products ■ dose as follows or as directed by a doctor ■ chil"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = 143 where id = 'mucinex-childrens-fever-sore-cough' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=14c56f3d-67fd-45ef-a16b-f27604722883 — "Directions this product does not contain directions or complete warnings for adult use do not give more than directed (see Overdose warning ) measure only with dosing cup provided do not use dosing cup with other products dose as follows or as directed by a doctor children 6 to under 12 yea"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = 143 where id = 'mucinex-childrens-freefrom-multi' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c07dad99-87b0-419b-9230-7c22a77ecf9e — "Directions do not give more than 6 doses in any 24-hour period measure only with dosing cup provided do not use dosing cup with other products dose as follows or as directed by a doctor Age Dose children 6 to under 12 years of age 10 mL every 4 hours children 4 to under 6 years of age 5 mL"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'mucinex-childrens-freefrom-stuffy' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2ce20ab5-5f2d-1c97-e063-6394a90ad67b — "Directions ■ do not take more than directed (see Overdose warning) ■ chew thoroughly before swallowing ■ dose as follows or as directed by a doctor adults and children 12 years of age and over 4 chewable tablets every 4 hours, not to exceed 6 doses (24 chewable tablets) in any 24-hour perio"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'mucinex-childrens-mighty-chews-cold-flu' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=155e07b3-0a08-3be8-e063-6394a90a7635 — "Directions ■ take every 4 hours or as directed by a doctor ■ chew thoroughly before swallowing ■ do not swallow whole adults and children 12 years of age and over 2 chewable tablets every 4 hours, not to exceed 12 chewable tablets in any 24-hour period children 6 to under 12 years of age 1"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'mucinex-childrens-mighty-chews-cough' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=156033ae-b16a-007b-e063-6294a90a7445 — "Directions ■ take every 4 hours, or as directed by a doctor ■ chew thoroughly before swallowing ■ do not swallow whole adults and children 12 years of age and over 2 chewable tablets every 4 hours, not to exceed 12 chewable tablets in any 24-hour period children 6 to under 12 years of age 1"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'mucinex-childrens-mighty-chews-night' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=60daf6e2-ded8-44e6-bd8d-9d221384adde — "Directions do not take more than 6 doses in any 24-hour period measure only with dosing cup provided do not use dosing cup with other products dose as follows or as directed by a doctor mL = milliliter Age Dose children 6 years to under 12 years 10 mL every 4 hours children 4 years to under"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'mucinex-childrens-multi-cold-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=85f7d60b-32ec-4ec2-86ec-f677093bce1d — "Directions do not take more than 6 doses in any 24-hour period measure only with dosing cup provided do not use dosing cup with other products dose as follows or as directed by a doctor mL = milliliter Age Dose children 6 years to under 12 years 10 mL every 4 hours children 4 years to under"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'mucinex-childrens-multi-daynight-kit' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=0952eba8-6de2-4a77-956d-339fab437472 — "Directions shake well before use measure with dosing cup provided follow directions based on age/weight below or as directed by a doctor repeat as needed do not use the maximum dosage for more than two weeks except under the advice and supervision of a doctor clean dosing cup after use mL ="
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'mylicon-all-in-one-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=432d5b4c-a69b-45f9-b7f0-216726a3eead — "Directions follow directions based on age/weight below repeat as needed do not use the maximum dosage for more than two weeks except under the advice and supervision of a doctor Weight Age Dosage under 24 lbs under 2 yrs ask a doctor 24-47 lbs 2-5 yrs 1 tablet, Not more than 3 tablets in 24"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'mylicon-tummy-relief-chew' and audience = 'kids';

-- https://www.northamericanherbandspice.com/shop/kid-e-kare-elderberry/ — "How to take Children 1–3 years: ¼ dropperful daily Children 4 years and older: ½ dropperful"
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'nahs-b370-elderberry-2' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=e15d055e-9a25-46b4-8724-3609cf2dc062 — "Directions Read insert (inside package) for how to: • prime the bottle • use the spray • clean the nozzle • shake well before each use • use this product only once a day • do not use more than directed Adults & children 12 years of age and older • 2 sprays in each nostril once daily while s"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'nasonex-b154-child-30' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=e15d055e-9a25-46b4-8724-3609cf2dc062 — "Directions Read insert (inside package) for how to: • prime the bottle • use the spray • clean the nozzle • shake well before each use • use this product only once a day • do not use more than directed Adults & children 12 years of age and older • 2 sprays in each nostril once daily while s"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'nasonex-b154-child-60' and audience = 'kids';

-- https://dsld.od.nih.gov/label/332309 — "Suggested use: For children ages 4 and up, take 1 gummy 30 minutes before bedtime. Consult a physician before using this product if under the age of 18, taking medication, have any medical condition, are pregnant or lactating, have an autoimmune condition or depressive disorder. Consult a phys"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'natrol-kids-melatonin-gummies' and audience = 'kids';

-- https://dsld.od.nih.gov/label/302041 — "Directions: 4-12 years: chew and swallow one gummy per day; 13 years and older: chew and swallow up to four gummies a day. Not recommended for children under 4. Keep kids safe: To avoid choking, give gummies only to children who can easily swallow chewy foods. Children should be seated and"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'natural-vitality-calm-kids-gummies' and audience = 'kids';

-- https://dsld.od.nih.gov/label/332884 — "Warning: Accidental overdose of iron-containing products is a leading cause of fatal poisoning in children under 6. Keep this product out of reach of children. Keep out of reach of children. Recommendation: Not for children under 2 years of age due to choking hazard. Children 2-3 years of age, chew 1 tablet daily. Children 4 years of age and older, chew 2 tablets daily. Ages 2-3 Years Ages 4+ Years"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'natures-way-alive-kids-chewable' and audience = 'kids';

-- https://dsld.od.nih.gov/label/327857 — "Keep out of reach of children. Recommendation: Not for children under 2 years of age due to choking hazard. Children 2-3 years of age, chew 1 gummy daily. Children 4 years of age and older, chew 2 gummies daily. Recommendation: Not for children under 2 years of age due to choking hazard."
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'natures-way-alive-kids-gummy' and audience = 'kids';

-- https://dsld.od.nih.gov/label/337204 — "Keep out of reach of children. Recommendation: Not for children under 2 years of age due to choking hazard. Children 2-3 years of age, chew 1 gummy daily. Children 4 years of age and older, chew 2 gummies daily."
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'natures-way-alive-zero-sugar-kids-gummy' and audience = 'kids';

-- https://dsld.od.nih.gov/label/317045 — "Safe and effective for children, made with the quality, purity, and safety you trust Keep out of reach of children. Recommendation: Not for children under 2 years of age due to choking hazard. Children 2-5 years of age, chew 1 gummy three times daily. Children 6-12 years of age, chew gummies three times daily. Children 2-5 years of age Children 6-12 years of age"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'natures-way-sambucus-kids-cough-immune-gummies' and audience = 'kids';

-- https://dsld.od.nih.gov/label/267956 — "Keep out of reach of children. Recommendation: Not for children under 2 years of age due to choking hazard. Children 2-3 years of age, chew 1 gummy daily. For children 4 years of age and older, chew 2 gummies daily. Children 2-3 years Children 4 years and older"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'natures-way-sambucus-kids-gummies-coconut' and audience = 'kids';

-- https://dsld.od.nih.gov/label/295204 — "For daily maintenance: Children 1-6 years of age: Take 1 teaspoon (tsp) (5 mL) daily. Children 7 years of age and older: Take 2 teaspoons (10 mL) daily. For intensive use: Children 1-6 years of age: Take 1 teaspoon (5 mL) three times daily. Children 7 years of age and older: Take 2 teaspoons (10 mL) three times daily. Keep out of reach of children. You can take elderberry extract daily for year-round traditional immune support. Our proprietary herbal blend uses two species of echinacea to suppor"
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'natures-way-sambucus-kids-immune-syrup' and audience = 'kids';

-- https://dsld.od.nih.gov/label/333770 — "Keep out of reach of children. Recommendation: Not for children under 2 years of age due to choking hazard. Children 2-3 years of age, chew 1 gummy daily. Children 4 years of age and older, chew 2 gummies daily."
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'natures-way-sambucus-zero-sugar-kids-immune-gummy' and audience = 'kids';

-- https://dsld.od.nih.gov/label/326738 — "Suggested use: If your child is taking medication, consult your pediatrician before use. As a dietary supplement: For occasional use or as directed by a physician or at the onset of cough or throat irritation: children aged 2 to 6 take 5 mL (1) teaspoon daily with 8"
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'naturesanswer-b342-kids-mullein-cough-4' and audience = 'kids';

-- https://dsld.od.nih.gov/label/239393 — "Warning: Keep out of reach of children. Children 4-13 years old, repeat as necessary up to 3 (three) times per day. Adults 14 years and older, repeat as necessary up to 4 (four) times per day."
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'naturesanswer-b348-sambucus-chewables-45' and audience = 'kids';

-- https://dsld.od.nih.gov/label/264109 — "Suggested Use: For daily maintenance, as a dietary supplement, children 4-12 years of age, take two (2) teaspoons daily."
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = 155 where id = 'naturesanswer-b348-sambucus-kids-4' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=23222e54-d793-4d79-980e-550e32a95742 — "Directions adults and children 2 years of age and older: clean the affected area apply a small amount of this product (an amount equal to the surface area of the tip of a finger) on the area 1 to 3 times daily may be covered with a sterile bandage children under 2 years of age: ask a doctor"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'neosporin-plus-pain-cream' and audience = 'kids';

-- https://dsld.od.nih.gov/label/253236 — "Suggested use: Ages 2 years and above, chew one gummy daily. Great-tasting immune booster Supports children's healthy immune systems every day with clinically studied Black Elderberry (Sambucus nigra). Caution: As with any dietary supplement, you should advise your healthcare professional of t"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'new-chapter-kids-elderberry-gummies' and audience = 'kids';

-- https://dsld.od.nih.gov/label/288761 — "Suggested Use: For ages 2-6 years, one gummy daily, or as directed by your health care professional."
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = 83 where id = 'nordic-naturals-childrens-dha-gummies-canola' and audience = 'kids';

-- https://dsld.od.nih.gov/label/214324 — "Suggested use: For ages 1-6 years, one-half teaspoon daily, with food, or as directed by your health care professional or pharmacist. Keep out of the reach of children. Children's DHA 530 mg Omega-3 Warning: Consult with your physician before using this product if you are allergic to iodine, o"
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = 83 where id = 'nordic-naturals-childrens-dha-liquid' and audience = 'kids';

-- https://dsld.od.nih.gov/label/15784 — "SUGGESTED USAGE: A chewable dietary supplement for children. Children age 4 and up: Take 2 chewables daily with food. Children 1- 3 years of age: Take 1 or 2 chewables daily with food. WARNING: Accidental overdose of iron-containing products is a leading cause of fatal poisoning in children unde"
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'now-kids-kid-vits-berry-lemonade-120-chewable-tablets' and audience = 'kids';

-- https://dsld.od.nih.gov/label/306411 — "Keep out of reach of children. Not recommended for children under 4 years old due to potential choking hazard."
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'nutricost-b79-kids-vitamin-d3-gummies' and audience = 'kids';

-- https://olbas.com/product/olbas-breathe-easy-patches-6-ct-box/ — "Directions Suitable for children aged 3 years and older."
update public.rating_records set "minAgeMonths" = 36, "maxAgeMonths" = null where id = 'olbas-b334-patches-6' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=27d2f6cb-8661-da9c-e063-6394a90a5bde — "Directions ■ twist off cap and remove foil seal ■ do not swallow ■ supervise children as necessary until capable of using wilhout supervision adults and children 2 years and older brush teeth thoroughly after meals or at least twice a day, or use as directed by a dentist or physician childr"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'orajel-b182-mario-58' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4b80947d-f389-2f80-e063-6294a90abd55 — "Directions ■ twist off cap and remove foil seal ■ do not swallow ■ supervise children as necessary until capable of using without supervision adults and children 2 years and older brush teeth thoroughly after meals or at least twice a day, or use as directed by a dentist or physician childr"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'orajel-b182-toystory-58' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=99d87bea-3e99-5d04-e053-2a95a90aaf54 — "Directions Directions • twist off cap and remove foil seal • do not swallow • supervise children as necessary until capable of using without supervision adults and children 2 years and older brush teeth thoroughly after meals or at least twice a day, or use as directed by a dentist or physi"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'orajel-b183-paw-119' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=fabafdc1-9dd8-4258-af49-bab1e29ad109 — "Directions do not take more than 6 doses in any 24-hour period measure only with dosage cup provided keep dosing cup with product mL = milliliter age dose adults and children 12 years and over 20 mL every 4 hours children 6 to under 12 years 10 mL every 4 hours children under 6 years do not"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'pediacare-cough-cold' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=9576723b-748c-45e7-bc0d-cc109b9f6735 — "Directions do not take more than 6 doses in any 24-hour period measure only with dosing cup provided keep dosing cup with product mL=milliliter AGE DOSE children under 4 years do not use children 4 to under 6 years 5 mL every 4 hours children 6 to under 12 years 10 mL every 4 hours adults a"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'pediacare-cough-congestion' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=673c45dc-84fd-5b45-e053-2a91aa0adea8 — "Directions find the right dose on chart below based on weight (preferred), otherwise use age repeat dose as needed do not take more than 3 tablets (ages 2-5) or 6 tablets (ages 6-11) in a 24-hour period, or use the maximum dosage for more than two weeks, except under the advice and supervis"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'pepto-kids' and audience = 'kids';

-- https://dsld.od.nih.gov/label/75799 — "Suggested Use: For children 1-5 years old, 1/4 teaspoon, 2-3 times daily. For children 5 years and older, 1/2 teaspoon, 2-3 times daily."
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'ph-b390-calm-child-liquid-1' and audience = 'kids';

-- https://dsld.od.nih.gov/label/75801 — "Suggested Use: For children 1-5 years old, 1/4 teaspoon, 2-3 times daily. For children over 5 years, 1/2 teaspoon, 2-3 times daily. Keep out of the reach of children."
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'ph-b390-calm-child-liquid-2' and audience = 'kids';

-- https://dsld.od.nih.gov/label/271843 — "Suggested Use: For children 1-5 years old, 1/4 teaspoon, 2-3 times daily. For children over 5 years, 1/2 teaspoon, 2-3 times daily. Planetary Herbals Calm Child is a unique formula, designed to support calm, focused attention in children. Planetary Herbals Calm Child is a unique formula, desig"
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'ph-b390-calm-child-liquid-4' and audience = 'kids';

-- https://dsld.od.nih.gov/label/75719 — "Suggested Use: For children 1-5 years old, 1/4 teaspoon, 2-3 times daily. For children over 5 years, 1/2 teaspoon, 2-3 times daily. These are combined with other supporting herbs and nutrients to support calm, focused attention in children. Keep out of the reach of children."
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'ph-b390-calm-child-liquid-8' and audience = 'kids';

-- https://dsld.od.nih.gov/label/213317 — "Suggested Use: Children ages 1-2 years: 1/2 teaspoon 2 times daily, children ages 3-6: 1 teaspoon 2 times daily, children ages 7-11: 1 to 2 teaspoons 2 to 3 times daily, 12 years and older: 1 tbsp 2 to 3 times a day. Keep out of the reach of children."
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'ph-b390-dr-tierra-s-wild-cherry-bark-syrup-for-kids-liquid-4' and audience = 'kids';

-- https://dsld.od.nih.gov/label/213333 — "Suggested Use: Children ages 1-2 years: 1/2 teaspoon 2 times daily, children ages 3-6: 1 teaspoon 2 times daily, children ages 7-11: 1 to 2 teaspoons 2 to 3 times daily, 12 years and older: 1 tbsp 2 to 3 times a day. Keep out of the reach of children."
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'ph-b390-dr-tierra-s-wild-cherry-bark-syrup-for-kids-liquid-8' and audience = 'kids';

-- https://dsld.od.nih.gov/label/76686 — "Suggested Use: For children 1-5 years, 15 drops twice daily between meals. For children 5 years and older, 35 drops twice daily between meals. Keep out of the reach of children."
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'ph-b390-kids-immune-protect-liquid-2' and audience = 'kids';

-- https://dsld.od.nih.gov/label/76688 — "Suggested Use: For children 1-5 years, 15 drops twice daily between meals. For children 5 years and older, 35 drops twice daily between meals. Keep out of the reach of children."
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'ph-b390-kids-immune-protect-liquid-4' and audience = 'kids';

-- https://dsld.od.nih.gov/label/76694 — "Take every 2 hours as needed: Toddlers ages: 1 to 3 years: 1/2 teaspoon (approx. 2.5 mL), children ages 3-10: 1 teaspoon (approx. 5 mL), children 10 years or older and adults: 1 tablespoon (approx. Not for use by children under 1 year of age."
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'ph-b390-loquat-respiratory-syrup-for-kids-liquid-4' and audience = 'kids';

-- https://dsld.od.nih.gov/label/271970 — "Take every 2 hours as needed: Toddlers ages: 1 to 3 years: 1/2 teaspoon (approx. 2.5 mL), children ages 3-10: 1 teaspoon (approx. 5 mL), children 10 years or older and adults: 1 tablespoon (approx. Not for use by children under 1 year of age. Keep out of the reach of children."
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'ph-b390-loquat-respiratory-syrup-for-kids-liquid-8' and audience = 'kids';

-- https://dsld.od.nih.gov/label/77572 — "Suggested Use: For children 1-5 years, 1/2 teaspoon, 2-3 times daily. For children 5 years and older, 1 teaspoon, 2-3 times daily. Not for use by children under 1 year of age. Keep out of the reach of children."
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'ph-b390-well-child-liquid-2' and audience = 'kids';

-- https://dsld.od.nih.gov/label/77573 — "Suggested Use: For children 1-5 years, 1/2 teaspoon, 2-3 times daily. For children 5 years and older, 1 teaspoon, 2-3 times daily. Not for use by children under 1 year of age. Keep out of the reach of children."
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'ph-b390-well-child-liquid-4' and audience = 'kids';

-- https://dsld.od.nih.gov/label/77575 — "Suggested Use: For children 1-5 years, 1/2 teaspoon, 2-3 times daily. For children 5 years and older, 1 teaspoon, 2-3 times daily. Not for use by children under 1 year of age. Keep out of the reach of children."
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'ph-b390-well-child-liquid-8' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=6bcad434-5714-443c-ba83-ed534df9f20a — "Do not use dosing cup with other products dose as follows or as directed by doctor mL = milliliter adults and children 12 years of age and over 10 mL every 12 hours, not to exceed 20 mL in 24 hours children 6 to under 12 years of age 5 mL every 12 hours, not to exceed 10 mL in 24 hours children 4 to under 6 years of age 2.5 mL every 12 hours, not to exceed 5 mL in 24 hours children under 4 years of age do not use adults and children 12 years of age and over 10 mL every 12 hours, not to exceed 20"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'robitussin-childrens-12hr' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=b9772292-9eb6-47cf-abb8-007c25478090 — "Directions measure only with dosing cup provided keep dosing cup with product ml = milliliter do not take more than 6 doses in any 24-hour period age dose children under 4 years do not use children 4 to under 6 years 5 ml every 4 hours children 6 to under 12 years 10 ml every 4 hours adults"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'robitussin-childrens-dm-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=6afaf85b-bf0c-4c99-acf3-a34f06be20f1 — "Directions measure only with dosing cup provided keep dosing cup with product mL = milliliter do not take more than 4 doses in any 24-hour period age dose children under 6 years do not use children 6 to under 12 years 10 mL every 6 hours adults and children 12 years and older 20 mL every 6"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'robitussin-childrens-honey-night-dm' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=75bc7827-4439-e6a8-a65c-7154d5592e58 — "Directions measure only with dosing cup provided keep dosing cup with product ml = milliliter do not take more than 4 doses in any 24-hour period age dose children under 4 years do not use children 4 to under 6 years 5 ml every 6 - 8 hours children 6 to under 12 years 10 ml every 6 to 8 hou"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'robitussin-childrens-long-acting' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=8a8380f4-fa8a-4cca-8b8f-f8d7c5a33f9c — "Directions measure only with dosing cup provided keep dosing cup with product mL = milliliter do not take more than 4 doses in any 24-hour period Age Dose Children under 6 years do not use children 6 to under 12 years 10 mL every 6 hours adults and children 12 years and older 20 mL every 6"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'robitussin-childrens-night-long-dm' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=fccb5aca-5707-491f-beb4-08f568919169 — "otherwise, use age. • remove the child protective cap and squeeze your child’s dose into the dosing cup • repeat dose every 4 hours while symptoms last • do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (mL)* under 24 under 2 years ask a doctor 24-35 2-3 years 5 mL 36-47 4-5 years 7.5 mL 48-59 6-8 years 10 mL 60-71 9-10 years 12.5 mL 72-95 11 years 15 mL *or as directed by a doctor Attention: use only enclosed dosing cup specifically designed for use with this product. Weight"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'signature-care-children-apap-dyed' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c30fbb8f-a293-4f6e-9495-11402548fe2d — "otherwise use age. • if needed, repeat dose every 6-8 hours • do not use more than 4 times a day Dosing Chart Weight (lb) Age (yr) Tablets under 24 under 2 ask a doctor 24-35 2-3 1 36-47 4-5 1 ½ 48-59 6-8 2 60-71 9-10 2 ½ 72-95 11 3 Dosing Chart Weight (lb) Age (yr) Tablets under 24 under 2 ask a doctor 24-35 2-3 1 36-47 4-5 1 &#xBD;"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'signature-care-children-ibu-chew-dyed' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=1f1fadb3-e74c-411a-a116-08cb541e8921 — "otherwise use age. • if needed, repeat dose every 6-8 hours • do not use more than 4 times a day • replace original bottle cap to maintain child resistance • wash dosage cup after each use Dosing Chart Weight (lb) Age (yr) Dose (mL)** under 24 lbs under 2 years ask a doctor 24-35 lbs 2-3 years 5 mL 36-47 lbs 4-5 years 7.5 mL 48-59 lbs 6-8 years 10 mL 60-71 lbs 9-10 years 12.5 mL 72-95 lbs 11 years 15 mL **or as directed by a doctor Weight (lb) Age (yr) Dose (mL)** under 24 lbs under 2 years ask"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'signature-care-children-ibu-dyed' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=62d71572-d157-484a-8676-7ce6da413ee8 — "Directions • shake bottle well before use • measure only with dosing cup provided • do not use dosing cup with other products • dose as follows or as directed by a doctor adults and children 12 years of age and over 10 mL every 12 hours, not to exceed 20 mL in 24 hours children 6 to under 1"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'signature-care-childrens-12hr-cough' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=831da7b6-25c7-4601-b7f1-1800a238b016 — "Directions ▪ do not take more than 6 doses in any 24-hour period ▪ measure only with dosing cup provided ▪ do not use dosing cup with other products ▪ dose as follows or as directed by a doctor Age Dose children 6 years to under 12 years 10 mL every 4 hours children 4 years to under 6 years"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'signature-care-childrens-multi-cold' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=236df05a-cf11-42f3-a347-b54f5113680c — "otherwise, use age. • pull yellow part of syringe until it reaches and stays at the correct dose • dispense liquid slowly into child’s mouth, toward inner cheek • repeat dose every 4 hours while symptoms last • do not give more than 5 times in 24 hours • replace cap tightly to maintain child resistance Dosing Chart Weight (lb) Age (yr) Dose (mL)* under 24 under 2 years ask a doctor 24-35 2-3 years 5 mL * or as directed by a doctor Attention: use only enclosed syringe specifically designed for us"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'signature-care-infants-apap-dyefree' and audience = 'kids';

-- https://dsld.od.nih.gov/label/243369 — "Directions: For children 4 years of age and older, take four (4) gummies daily. Warning Keep out of reach of children."
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'smartypants-kids-formula-organic-multi' and audience = 'kids';

-- https://thrivemarket.com/p/smartypants-kids-multi-and-immunity-gummies — "How to Use: Ages 4+, take"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'smartypants-kids-plus-immunity' and audience = 'kids';

-- https://dsld.od.nih.gov/label/227988 — "Directions: For children 3 years of age and older, take two (2) gummies daily. Warning Keep out of reach of children."
update public.rating_records set "minAgeMonths" = 36, "maxAgeMonths" = null where id = 'smartypants-kids-prebiotic-probiotic' and audience = 'kids';

-- https://thrivemarket.com/p/smartypants-kids-sleep-zero-melatonin-gummies — "How to Use: Ages 4+, start with 1 gummy and give up to 2 gummies as needed 30 minutes before bedtime"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'smartypants-kids-sleep-zero-melatonin' and audience = 'kids';

-- https://thrivemarket.com/p/smartypants-kids-triple-action-immunity-gummies — "How to Use: Ages 4+ take 2 gummies daily with or without fo"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'smartypants-kids-triple-action-immunity' and audience = 'kids';

-- https://thrivemarket.com/p/smartypants-zero-sugar-kids-multi-and-omegas-gummies — "How to Use: Ages 4+, take 2 gummies daily with or without food"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'smartypants-kids-zero-sugar' and audience = 'kids';

-- https://dsld.od.nih.gov/label/205042 — "Directions: For children 2 and 3 years of age, take two (2) gummies daily under adult supervision. Warning Keep out of reach of children. Not for children under 2 years of age."
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'smartypants-organic-toddlers' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=52e9307b-ad38-4f65-bb2f-4fa262e82010 — "Directions find right dose on chart below mL = milliliter repeat dose every 4 to 6 hours do not use more than 4 times in 24 hours Age (yr) Dose (mL) under 4 years do not use 4 to 5 years 5 mL 6 to 11 years 10 mL Attention: use only enclosed dosing cup specifically designed for use with this"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'sudafed-childrens-pseudo-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=20e45243-3989-413a-bcf1-49d754ff2e44 — "Directions find right dose on chart below mL = milliliters repeat dose every 4 hours do not give more than 6 times in 24 hours Age (yr) Dose (mL) under 4 years do not use 4 to 5 years 5 mL 6 to 11 years 10 mL Attention: use only enclosed dosing cup specifically designed for use with this pr"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'sudafed-pe-childrens-cold-cough' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4dfd46e4-b9f9-464d-aa47-e8fa9e526a5d — "Directions find right dose on chart below mL = milliliter repeat dose every 4 hours do not use more than 6 times in 24 hours Age (yr) Dose (mL) under 4 years do not use 4 to 5 years 5 mL 6 to 11 years 10 mL Attention: use only enclosed dosing cup specifically designed for use with this prod"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'sudafed-pe-childrens-nasal' and audience = 'kids';

-- https://dsld.od.nih.gov/label/72111 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age and older, chew two (2) gummies daily. For Children 2 and 3 years of age For Children 4 and up"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b405-kids-vitamin-c-gummies-disney-mickey-mouse-fantastic-orange-flavor' and audience = 'kids';

-- https://dsld.od.nih.gov/label/197373 — "Directions: For adults and children 4 years of age and over, chew one (1) tablet daily. For children 2-4 years of age, chew one-half (1/2) tablet daily. This product is intended for use by children under adult supervision. Warning: Accidental overdose of iron-containing products is a leadin"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b405-marvel-the-amazing-spider-man-complete' and audience = 'kids';

-- https://dsld.od.nih.gov/label/212200 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age and older, chew two (2) gummies daily. This product requires adult supervision and is not to be dispensed by children. Keep out of reach of children for Children 2 and 3 Years of"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-complete-multivitamin-gummies-cars' and audience = 'kids';

-- https://dsld.od.nih.gov/label/242678 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age and older, chew two (2) gummies daily. This product requires adult supervision and is not to be dispensed by children. Keep out of reach of children for Children 2 and 3 Years of"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-complete-multivitamin-gummies-frozen-ii' and audience = 'kids';

-- https://dsld.od.nih.gov/label/212222 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age and older, chew two (2) gummies daily. This product requires adult supervision and is not to be dispensed by children. Keep out of reach of children for Children 2 and 3 Years of"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-complete-multivitamin-gummies-incredibles-2' and audience = 'kids';

-- https://dsld.od.nih.gov/label/242676 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age and older, chew two (2) gummies daily. This product requires adult supervision and is not to be dispensed by children. Keep out of reach of children for Children 2 and 3 Years of"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-complete-multivitamin-gummies-marvel' and audience = 'kids';

-- https://dsld.od.nih.gov/label/242667 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age and older, chew two (2) gummies daily. This product requires adult supervision and is not to be dispensed by children. Keep out of reach of children for Children 2 and 3 Years of"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-complete-multivitamin-gummies-marvel-242667' and audience = 'kids';

-- https://dsld.od.nih.gov/label/242664 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age and older, chew two (2) gummies daily. This product requires adult supervision and is not to be dispensed by children. Keep out of reach of children for Children 2 and 3 Years of"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-complete-multivitamin-gummies-princess' and audience = 'kids';

-- https://dsld.od.nih.gov/label/212091 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age and older, chew two (2) gummies daily. This product requires adult supervision and is not to be dispensed by children. Keep out of reach of children for Children 2 and 3 Years of"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-complete-multivitamin-gummies-toy-story-4' and audience = 'kids';

-- https://dsld.od.nih.gov/label/242672 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age and older, chew two (2) gummies daily. This product requires adult supervision and is not to be dispensed by children. Keep out of reach of children for Children 2 and 3 Years of"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-complete-multivitamin-marvel-gummies' and audience = 'kids';

-- https://dsld.od.nih.gov/label/242677 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age and older, chew two (2) gummies daily. This product requires adult supervision and is not to be dispensed by children. Keep out of reach of children For Children 2 and 3 Years of"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-disney-frozen-ii-complete-multivitamin-gummies' and audience = 'kids';

-- https://dsld.od.nih.gov/label/242681 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age and older, chew two (2) gummies daily. This product requires adult supervision and is not to be dispensed by children. Keep out of reach of children For Children 2 and 3 Years of"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-disney-princess-complete-multivitamin-gummies' and audience = 'kids';

-- https://dsld.od.nih.gov/label/75983 — "Directions: For Children 2 And 3 Years Of Age: Chew one (1) gummy daily. For Adults And Children 4 Years Of Age And Older: Chew two (2) gummies daily. For Children 2 and 3 Years of Age For Adults and Children 4 and Up"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-kids-complete-multivitamin-disney-frozen-gummies' and audience = 'kids';

-- https://dsld.od.nih.gov/label/75900 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age older, chew two (2) gummies daily. For Children 2 and 3 Years of Age For Adults and Children 4 and Up"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-kids-complete-multivitamin-disney-junior-doc-mcstuffins-gummies' and audience = 'kids';

-- https://dsld.od.nih.gov/label/75902 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age older, chew two (2) gummies daily. For Children 2 and 3 Years of Age For Adults and Children 4 and Up"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-kids-complete-multivitamin-disney-junior-doc-mcstuffins-gummies-75902' and audience = 'kids';

-- https://dsld.od.nih.gov/label/72025 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age older, chew two (2) gummies daily. For Children 2 and 3 Years of Age For Children 4 and Up"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-kids-complete-multivitamin-disney-junior-miles-from-tomorrowland-gummi' and audience = 'kids';

-- https://dsld.od.nih.gov/label/75879 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age older, chew two (2) gummies daily. For Children 2 and 3 Years of Age For Adults and Children 4 Years of Age and Over"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-kids-complete-multivitamin-disney-junior-miles-from-tomorrowland-gummi-75879' and audience = 'kids';

-- https://dsld.od.nih.gov/label/75904 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age and older, chew two (2) gummies daily. For Children 2 and 3 Years of Age For Adults and Children 4 and Up"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-kids-complete-multivitamin-disney-mickey-mouse-gummies' and audience = 'kids';

-- https://dsld.od.nih.gov/label/75999 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age and older, chew two (2) gummies daily. For Children 2 and 3 Years of Age For Adults and Children 4 and Up"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-kids-complete-multivitamin-disney-pixar-cars-gummies-75999' and audience = 'kids';

-- https://dsld.od.nih.gov/label/76002 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age and older, chew two (2) gummies daily. For Children 2 and 3 Years of Age For Adults and Children 4 and Up"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-kids-complete-multivitamin-disney-princess-gummies' and audience = 'kids';

-- https://dsld.od.nih.gov/label/76001 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age and older, chew two (2) gummies daily. For Children 2 and 3 Years of Age For Adults and Children 4 and up"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-kids-complete-multivitamin-disney-princess-gummies-76001' and audience = 'kids';

-- https://dsld.od.nih.gov/label/77105 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age and older, chew two (2) gummies daily. For Children 2 and 3 Years of Age For Adults and Children 4 and Up"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-kids-complete-multivitamin-gummies' and audience = 'kids';

-- https://dsld.od.nih.gov/label/75995 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age and older, chew two (2) gummies daily. For Children 2 and 3 Years of Age For Adults and Children 4 and Up"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-kids-complete-multivitamin-marvel-gummies' and audience = 'kids';

-- https://dsld.od.nih.gov/label/75997 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age and older, chew two (2) gummies daily. For Children 2 and 3 Years of Age For Adults and Children 4 and up"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-kids-complete-multivitamin-marvel-gummies-75997' and audience = 'kids';

-- https://dsld.od.nih.gov/label/75987 — "Directions: For Children 2 And 3 Years Of Age: Chew one (1) gummy daily. For Adults And Children 4 Years Of Age And Older: Chew two (2) gummies daily. For Children 2 and 3 Years of Age For Adults and Children 4 and Up"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-kids-complete-multivitamin-star-wars-gummies' and audience = 'kids';

-- https://dsld.od.nih.gov/label/69939 — "DIRECTIONS: ADULTS & CHILDREN 4 YEARS OF AGE AND OLDER, POUR ONE (1) STICK PACK INTO 4-6 OZ OF WATER DAILY"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'sundown-b406-kids-non-gmo-multivitamin-fruit-punch-flavor' and audience = 'kids';

-- https://dsld.od.nih.gov/label/3110 — "Directions: For adults and children 2 years of age and over, chew two (2) gummy Super Heroes per day. This product is intended for use by children under adult supervision. This product is intended for use by children under adult supervision. Keep out of reach of children. Children's Multipl"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-marvel-the-amazing-spider-man-gummies' and audience = 'kids';

-- https://dsld.od.nih.gov/label/212219 — "Directions: Children 4 years of age and older, chew one (1) gummy daily, after a meal. Keep out of reach of children."
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'sundown-b406-probiotic-gummies-212219' and audience = 'kids';

-- https://dsld.od.nih.gov/label/242674 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age and older, chew two (2) gummies daily. This product requires adult supervision and is not to be dispensed by children. Keep out of reach of children Do not use if seal under cap i"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-star-wars-complete-multivitamin-gummies' and audience = 'kids';

-- https://dsld.od.nih.gov/label/242661 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age and older, chew two (2) gummies daily. This product requires adult supervision and is not to be dispensed by children. Keep out of reach of children For Children 2 and 3 Years of"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b406-star-wars-complete-multivitamin-gummies-242661' and audience = 'kids';

-- https://dsld.od.nih.gov/label/212073 — "Directions: For children 2 and 3 years of age, chew one (1) gummy daily. For adults and children 4 years of age and older, chew two (2) gummies daily. This product requires adult supervision and is not to be dispensed by children. Keep out of reach of children for Children 2 and 3 Years of"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'sundown-b495-complete-multivitamin-gummies-cars-60' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=333f6231-3778-4c1f-9558-2afddca22c86 — "otherwise, use age. remove the child protective cap and squeeze your child's dose into the dosing cup repeat dose every 4 hours while symptoms last do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (mL) or as directed by a doctor under 24 under 2 years ask a doctor 24-35 2-3 years 5 mL 36-47 4-5 years 7.5 mL 48-59 6-8 years 10 mL 60-71 9-10 years 12.5 mL 72-95 11 years 15 mL Attention: use only enclosed dosing cup specifically designed for use with this product. Weight (lb) Age"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'tylenol-b184-bubble-4' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=3a935584-6045-0a58-e063-6394a90a40c4 — "otherwise, use age. repeat dose every 4 hours while symptoms last do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (tablets)* under 24 under 2 years ask a doctor 24-35 lbs 2-3 years 1 tablet 36-47 lbs 4-5 years 1½ tablets 48-59 lbs 6-8 years 2 tablets 60-71 lbs 9-10 years 2½ tablets 72-95 lbs 11 years 3 tablets *or as directed by a doctor Weight (lb) Age (yr) Dose (tablets)* under 24 under 2 years ask a doctor 24-35 lbs 2-3 years 1 tablet 36-47 lbs 4-5 years 1&#xBD; tablets 48"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'tylenol-b184-df-berry-24' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=46ddbfde-54ab-4373-b832-b9c0620b1e9d — "otherwise, use age. remove the child protective cap and squeeze your child's dose into the dosing cup repeat dose every 4 hours while symptoms last do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (mL) or as directed by a doctor under 24 under 2 years ask a doctor 24-35 lbs 2-3 years 5 mL 36-47 lbs 4-5 years 7.5 mL 48-59 lbs 6-8 years 10 mL 60-71 lbs 9-10 years 12.5 mL 72-95 lbs 11 years 15 mL Attention: use only enclosed dosing cup specifically designed for use with this prod"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'tylenol-b184-df-cherry-8' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=b297aff8-a08b-4d37-b168-800a56564cbd — "otherwise, use age. repeat dose every 4 hours while symptoms last do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (tablets) or as directed by a doctor under 24 under 2 years ask a doctor 24-35 2-3 years 1 tablet 36-47 4-5 years 1½ tablets 48-59 6-8 years 2 tablets 60-71 9-10 years 2½ tablets 72-95 11 years 3 tablets Weight (lb) Age (yr) Dose (tablets) or as directed by a doctor under 24 under 2 years ask a doctor 24-35 2-3 years 1 tablet 36-47 4-5 years 1&#xBD; tablets 48-59"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'tylenol-children-chew-dyed' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=3a935584-6045-0a58-e063-6394a90a40c4 — "otherwise, use age. repeat dose every 4 hours while symptoms last do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (tablets)* under 24 under 2 years ask a doctor 24-35 lbs 2-3 years 1 tablet 36-47 lbs 4-5 years 1½ tablets 48-59 lbs 6-8 years 2 tablets 60-71 lbs 9-10 years 2½ tablets 72-95 lbs 11 years 3 tablets *or as directed by a doctor Weight (lb) Age (yr) Dose (tablets)* under 24 under 2 years ask a doctor 24-35 lbs 2-3 years 1 tablet 36-47 lbs 4-5 years 1&#xBD; tablets 48"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'tylenol-children-chew-dyefree' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=79669930-f744-4bb1-8325-b75951489b64 — "otherwise, use age. tear packet and pour powder on your child's tongue repeat dose every 4 hours while symptoms last do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (powder) or as directed by a doctor under 48 under 6 years do not use 48-59 lbs 6-8 years 2 powders 60-71 lbs 9-10 years 2 powders 72-95 lbs 11 years 3 powders Weight (lb) Age (yr) Dose (powder) or as directed by a doctor under 48 under 6 years do not use 48-59 lbs 6-8 years 2 powders 60-71 lbs 9-10 years 2 powder"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'tylenol-children-dissolve-packs' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a51c2deb-c703-4dc8-9255-8ac9fe635170 — "otherwise, use age. remove the child protective cap and squeeze your child's dose into the dosing cup repeat dose every 4 hours while symptoms last do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (mL) or as directed by a doctor under 24 under 2 years ask a doctor 24-35 2-3 years 5 mL 36-47 4-5 years 7.5 mL 48-59 6-8 years 10 mL 60-71 9-10 years 12.5 mL 72-95 11 years 15 mL Attention: use only enclosed dosing cup specifically designed for use with this product. Weight (lb) Age"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'tylenol-children-liquid-dyed' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=46ddbfde-54ab-4373-b832-b9c0620b1e9d — "otherwise, use age. remove the child protective cap and squeeze your child's dose into the dosing cup repeat dose every 4 hours while symptoms last do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (mL) or as directed by a doctor under 24 under 2 years ask a doctor 24-35 lbs 2-3 years 5 mL 36-47 lbs 4-5 years 7.5 mL 48-59 lbs 6-8 years 10 mL 60-71 lbs 9-10 years 12.5 mL 72-95 lbs 11 years 15 mL Attention: use only enclosed dosing cup specifically designed for use with this prod"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'tylenol-children-liquid-dyefree' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=5bb8ef99-a94b-49f9-89f9-cd1ce0a47a42 — "Directions ■ do not give more than directed (see overdose warning) ■ shake well before using ■ mL = milliliter ■ Children 2 years to under 12 years: ■ find right dose on chart below. otherwise, use age. ■ remove the child protective cap and squeeze the dose into the dosing cup ■ repeat dose"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'tylenol-for-children-plus-adults' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=997b9551-c222-4a9c-8ba1-09a5f97495fa — "otherwise, use age. Pull yellow part of syringe to correct dose dispense liquid slowly into child's mouth, toward inner cheek repeat dose every 4 hours while symptoms last do not give more than 5 times in 24 hours replace cap tightly to maintain child resistance Dosing Chart Weight (lb) Age (yr) Dose (mL) or as directed by a doctor under 24 under 2 years ask a doctor 24-35 lbs 2-3 years 5 mL Attention: use only enclosed syringe specifically designed for use with this product. Dosing Chart Weight"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'tylenol-infants-liquid-dyed' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4a121a53-dbae-05c7-e063-6294a90aed89 — "otherwise, use age. Pull yellow part of syringe to correct dose ■ dispense liquid slowly into child’s mouth, toward inner cheek ■ repeat dose every 4 hours while symptoms last ■ do not give more than 5 times in 24 hours ■ replace cap tightly to maintain child resistance Dosing Chart Weight (lb) Age (yr) Dose (mL)* under 24 under 2 years ask a doctor 24-35 lbs 2-3 years 5 mL * or as directed by a doctor Attention: use only enclosed syringe specifically designed for use with this product. Weight ("
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'tylenol-infants-liquid-dyefree' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=9c3ba4dd-f51b-46ce-91b8-8b617c7b78da — "otherwise, use age. • remove the child protective cap and squeeze your child’s dose into the dosing cup • repeat dose every 4 hours while symptoms last • do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (mL)* under 24 under 2 years ask a doctor 24-35 2-3 years 5 mL 36-47 4-5 years 7.5 mL 48-59 6-8 years 10 mL 60-71 9-10 years 12.5 mL 72-95 11 years 15 mL *or as directed by a doctor Attention: use only enclosed dosing cup specifically designed for use with this product. Weight"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'upup-children-apap-dyed' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=e2989ead-7fdc-4295-bf94-423195775670 — "otherwise, use age. • remove the child protective cap and squeeze your child’s dose into the dosing cup • repeat dose every 4 hours while symptoms last • do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (mL)* under 24 under 2 years ask a doctor 24-35 2-3 years 5 mL 36-47 4-5 years 7.5 mL 48-59 6-8 years 10 mL 60-71 9-10 years 12.5 mL 72-95 11 years 15 mL *or as directed by a doctor Attention: use only enclosed dosing cup specifically designed for use with this product. Weight"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'upup-children-apap-dyefree' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=17b3ca97-1bd6-4e76-a47f-2e35ef36b707 — "otherwise use age. • if needed, repeat dose every 6-8 hours • do not use more than 4 times a day Dosing Chart Weight (lb) Age (yr) Tablets under 24 under 2 ask a doctor 24-35 2-3 1 36-47 4-5 1 ½ 48-59 6-8 2 60-71 9-10 2 ½ 72-95 11 3 Dosing Chart Weight (lb) Age (yr) Tablets under 24 under 2 ask a doctor 24-35 2-3 1 36-47 4-5 1 &#xBD;"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'upup-children-ibu-chew-dyed' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=28911692-882b-4e30-ba1d-5c10f847be80 — "otherwise use age. • if needed, repeat dose every 6-8 hours • do not use more than 4 times a day • replace original bottle cap to maintain child resistance • wash dosage cup after each use Dosing Chart Weight (lb) Age (yr) Dose (mL)** under 24 lbs under 2 years ask a doctor 24-35 lbs 2-3 years 5 mL 36-47 lbs 4-5 years 7.5 mL 48-59 lbs 6-8 years 10 mL 60-71 lbs 9-10 years 12.5 mL 72-95 lbs 11 years 15 mL **or as directed by a doctor Weight (lb) Age (yr) Dose (mL)** under 24 lbs under 2 years ask"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'upup-children-ibu-dyed' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=6e0330ac-a111-4574-9197-d7aab33b8608 — "otherwise use age. • if needed, repeat dose every 6-8 hours • do not use more than 4 times a day • replace original bottle cap to maintain child resistance • wash dosage cup after each use Dosing Chart Weight (lb) Age (yr) Dose (mL)** under 24 lbs under 2 years ask a doctor 24-35 lbs 2-3 years 5 mL 36-47 lbs 4-5 years 7.5 mL 48-59 lbs 6-8 years 10 mL 60-71 lbs 9-10 years 12.5 mL 72-95 lbs 11 years 15 mL **or as directed by a doctor Dosing Chart Weight (lb) Age (yr) Dose (mL)** under 24 lbs under"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'upup-children-ibu-dyefree-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a2d99bc8-7295-4922-acff-0cb02c91273c — "Directions ▪ do not give more than 6 doses in any 24-hour period ▪ measure only with dosing cup provided ▪ do not use dosing cup with other products ▪ dose as follows or as directed by a doctor Age Dose children 6 years to under 12 years of age 10 mL every 4 hours children 4 to under 6 year"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'upup-childrens-multi-cold' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c1dd8330-fb6b-4d1f-9484-c199dc69214d — "otherwise, use age. • pull yellow part of syringe until it reaches and stays at the correct dose • dispense liquid slowly into child’s mouth, toward inner cheek • repeat dose every 4 hours while symptoms last • do not give more than 5 times in 24 hours • replace cap tightly to maintain child resistance Dosing Chart Weight (lb) Age (yr) Dose (mL)* under 24 under 2 years ask a doctor 24-35 2-3 years 5 mL * or as directed by a doctor Attention: use only enclosed syringe specifically designed for us"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'upup-infants-apap-dyefree' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=6cfdcd94-95cb-4447-a14b-cdb49a1e3114 — "otherwise use age. • dispense liquid slowly into the child’s mouth, toward the inner cheek • if needed, repeat dose every 6-8 hours • do not use more than 4 times a day Dosing Chart Weight (lbs) Age (mos) Dose (mL) under 6 mos ask a doctor 12-17 lbs 6-11 mos 1.25 mL 18-23 lbs 12-23 mos 1.875 mL Weight (lbs) Age (mos) Dose (mL) under 6 mos ask a doctor 12-17 lbs 6-11 mos 1.25 mL 18-23 lbs 12-23 mos 1.875 mL Uses temporarily: • reduces fever • relieves minor aches and pains due to the common cold,"
update public.rating_records set "minAgeMonths" = 6, "maxAgeMonths" = null where id = 'upup-infants-ibu-dyefree' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=1f37c327-cd4c-4bc1-ae70-713569694e2e — "Directions • use only with enclosed dosing cup • find right dose on chart below • mL = milliliter adults and children 6 years and over 5 mL or 10 mL once daily depending upon severity of symptoms; adults 65 years and over 5 mL once daily; children 2 to under 6 years of age 2.5 mL once daily"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'upup-kids-cetirizine-bubblegum' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4b1ee9b1-d22e-4fb2-8dcd-912374da12d7 — "Directions • use only with enclosed dosing cup • find right dose on chart below • mL = milliliter adults and children 6 years and over 5 mL or 10 mL once daily depending upon severity of symptoms; adults 65 years and over 5 mL once daily; children 2 to under 6 years of age 2.5 mL once daily"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'upup-kids-cetirizine-grape' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=f98d1d54-8e11-4bb1-825a-ab5447d37847 — "▪ take every 4 to 6 hours or as directed by a doctor ▪ do not take more than 6 times in 24 hours children under 2 years do not use children 2 to 5 years do not use unless directed by a doctor children 6 to 11 years of age 1 to 2 chewable tablets (12.5 mg to 25 mg) adults and children 12 years of age and over 2 to 4 tablets (25 mg to 50 mg) children under 2 years do not use children 2 to 5 years do not use unless directed by a doctor children 6 to 11 years of age 1 to 2 chewable tablets (12.5 mg"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'upup-kids-dph-melts' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a9f6ae02-cf29-4111-99e7-7e6b1ecb88f0 — "Directions • use only with enclosed dosing cup adults and children 6 years and over 2 teaspoonfuls (tsp) daily; do not take more than 2 teaspoonfuls (tsp) in 24 hours children 2 to under 6 years of age 1 teaspoonful (tsp) daily; do not take more than 1 teaspoonful (tsp) in 24 hours children"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'upup-kids-loratadine-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=327a7226-84b9-26d7-e063-6394a90a99b9 — "Directions see important warning under "When using this product" adults and children 2 years and over: rub a thick layer on the throat and chest for cough, or rub on sore aching muscles or joints cover with a warm, dry cloth if desired clothing should be left loose about the throat and ches"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'walgreens-childrens-chest-rub' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=8714d4e6-3a3b-48c8-8ac1-51b933a2ceac — "otherwise, use age. ▪ remove the child protective cap and squeeze your child's dose into the dosing cup ▪ repeat dose every 4 hours, while symptoms last ▪ do not give more than 5 times in 24 hours Weight (lb) Age (yr) Dose (mL) under 36 under 4 years do not use 36-47 4 to 5 years do not use unless directed by a doctor 48-95 6 to 11 years 10 mL Attention: use only enclosed dosing cup specifically designed for use with this product. Weight (lb) Age (yr) Dose (mL) under 36 under 4 years do not use"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'walgreens-childrens-cold-cough-runny' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=8b5d391b-6c23-44c3-81d0-c08822bf6d01 — "Directions do not take more than directed do not take more than 6 doses in any 24-hour period mL = milliliter only use the dose cup provided dose as follows or as directed by a doctor Age Dose children 6 to under 12 years 10 mL every 4 hours children 4 to under 6 years 5 mL every 4 hours ch"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'walgreens-childrens-cough-chest' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a270cbe3-bf0a-44da-9359-00e218eba239 — "• keep dosing cup with product • mL= milliliter • do not take more than 4 doses in any 24-hour period age dose Children under 6 years Do not use Children 6 to under 12 years 10 mL every 6 hours Adults and children 12 years and older 20 mL every 6 hours age dose Children under 6 years Do not use Children 6 to under 12 years 10 mL every 6 hours Adults and children 12 years and older 20 mL every 6 hours Uses • temporarily relieves cough due to minor throat and bronchial irritation as may occur with"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'walgreens-childrens-night-cough' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c0f317cd-723d-47f2-b600-aaeae6399482 — "Directions ▪ take only as directed ▪ only use dose cup provided ▪ do not exceed 4 doses per 24 hrs adults & children 12 yrs & over 30 mL every 4 hrs children 6 to under 12 yrs 15 mL every 4 hrs children 4 to under 6 yrs do not use unless directed by a doctor children under 4 yrs do not use"
update public.rating_records set "minAgeMonths" = 48, "maxAgeMonths" = null where id = 'walgreens-kids-honey-night-cold' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a33f2704-d350-428b-b467-91f4775ce17f — "Directions ■ use only with enclosed dosing cup adults 65 years of age and older ■ ask a doctor adults and children 12-64 years of age ■ take 5 mL or 10 mL once daily in the evening depending upon severity of symptoms ■ do not take more than 10 mL in 24 hours children 6-11 years of age ■ tak"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'xyzal-b149-liquid-bubblegum-5oz' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a33f2704-d350-428b-b467-91f4775ce17f — "Directions ■ use only with enclosed dosing cup adults 65 years of age and older ■ ask a doctor adults and children 12-64 years of age ■ take 5 mL or 10 mL once daily in the evening depending upon severity of symptoms ■ do not take more than 10 mL in 24 hours children 6-11 years of age ■ tak"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'xyzal-b149-liquid-grape-5oz' and audience = 'kids';

-- https://dsld.od.nih.gov/label/288612 — "Occasional coughs Irritated throats Hoarseness Serving Suggestion: Under 12 months Not recommended 12 months to 24 months 3 milliliters Suggestions for use: Shake well before using. Keep out of reach of children Warning: This product contains honey and as such it should not be used by children under 12 months of age. Warning: This product contains honey and as such it should not be used by children under 12 months of age. #1 Pediatrician Recommended cough syrup brand for babies & children 12 & u"
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'zarbees-b165-baby-cough-grape-2' and audience = 'kids';

-- https://dsld.od.nih.gov/label/288609 — "Serving Suggestion: Under 12 months Not recommended 12 months to 24 months 3 milliliters Suggestions for use: Shake well before using. Keep out of reach of children Warning: This product contains honey and as such it should not be used by children under 12 months of age. Warning: This product contains honey and as such it should not be used by children under 12 months of age. Safe & Effective #1 Pediatrician Recommended cough syrup brand for babies & children 12 & under"
update public.rating_records set "minAgeMonths" = 12, "maxAgeMonths" = null where id = 'zarbees-b165-baby-cough-peach-2' and audience = 'kids';

-- https://dsld.od.nih.gov/label/302827 — "#1 Pediatrician Recommended Cough Syrup Brand For Children 12 & Under Serving Suggestion: 2 through 6 years 1tsp (5 mL) Suggestions For Use: Shake well before using. Keep out of reach of children Talk with your doctor before use if your child is taking medicine or is under a doctor's care for a medical condition. 1 tsp (2 through 6 years)"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = 155 where id = 'zarbees-b165-mucus-day-8' and audience = 'kids';

-- https://dsld.od.nih.gov/label/273032 — "#1 Pediatrician Recommended Sleep Support Brand for Children Recommended Uses: Specially formulated to help promote peaceful sleep. Serving Suggestion: 3 years through 5 years Take 1 tablet 6 years through 12 years Take 1 to 2 tablets Suggestions for Use: Administer 30-60 minutes before bedtime. Keep out of reach of children."
update public.rating_records set "minAgeMonths" = 36, "maxAgeMonths" = 155 where id = 'zarbees-b166-sleep-chew-30' and audience = 'kids';

-- https://dsld.od.nih.gov/label/288603 — "Serving suggestion: 3 years through 5 years take 1 tablet 6 years through 12 years take 1 to 2 tablets Suggestions for use: Administer 30-60 minutes before bedtime. Keep out of reach of children. #1 Pediatrician recommended sleep support brand for children 3 Years Through 5 Years 6 Years Through 12 Years"
update public.rating_records set "minAgeMonths" = 36, "maxAgeMonths" = null where id = 'zarbees-b166-sleep-chew-50' and audience = 'kids';

-- https://dsld.od.nih.gov/label/272751 — "Allergen friendly Keep out of reach of children. Suggestions for use: For children ages 2-3 years, take one (1) gummy per day. For children ages 4+ years, take two (2) gummies per day. children 2-3 years children 4+ years"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'zarbees-kids-immune-gummies' and audience = 'kids';

-- https://dsld.od.nih.gov/label/302819 — "Keep out of reach of children. Recommended uses: Highly concentrated elderberry for immune support Supports immune system Serving suggestion: Under 2 years Not recommended 2 years to under 4 years 1 teaspoon 4 years to 12 years 2 teaspoons Suggestions for use: Shake well before use. 1 tsp, 2 years to under 4 years 2 tsp, 4 years to 12 years"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'zarbees-kids-immune-syrup' and audience = 'kids';

-- https://dsld.od.nih.gov/label/309661 — "Serving suggestion: 3 years through 5 years - 1 gummy 6 years to 12 years - 1 gummy, up to 2 as needed Suggestions for use: Take 30-60 minutes before bedtime. Talk with your doctor before use in children. Keep out of reach of children. #1 pediatrician recommended sleep support brand for children 3 through 5 Years of Age 6 to 12 Years of Age"
update public.rating_records set "minAgeMonths" = 36, "maxAgeMonths" = null where id = 'zarbees-kids-sleep-gummies' and audience = 'kids';

-- https://dsld.od.nih.gov/label/273031 — "#1 Pediatrician Recommended Sleep Support Brand for Children Safe and Effective for children 3 years+ Recommended Uses: Specially formulated to help promote peaceful sleep Serving Suggestion: For children 3 years of age and older and weighing over 31 lbs (14 kg). If your child weighs less than 31 lbs (14 kg), or is under 3 years of age, this product is not recommended for use. 3 years to 5 years Consult your doctor for adequate serving, not to exceed one 1 mL dose 6 years to 12 years and older T"
update public.rating_records set "minAgeMonths" = 36, "maxAgeMonths" = null where id = 'zarbees-kids-sleep-liquid' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=31400cb2-fe85-ef74-e063-6294a90a11fb — "Directions ■ use only with enclosed dosing cup ■ find right dose on chart below ■ mL = milliliter adults and children 6 years and over 5 mL or 10 mL once daily depending upon severity of symptoms; adults 65 years and over 5 mL once daily; children under 6 years of age ask a doctor consumers"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'zyrtec-b132-hives-syrup-4oz' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=0fe77356-d945-46a0-882e-b3bbab784556 — "Directions may be taken with or without water chew or crush tablets completely before swallowing adults and children 6 years and over Chew and swallow 1 tablet (10 mg) once daily; adults 65 years and over ask a doctor children under 6 years of age ask a doctor consumers with liver or kidney"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'zyrtec-b132-kids-chew-10mg-24ct' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=0fe77356-d945-46a0-882e-b3bbab784556 — "Directions may be taken with or without water chew or crush tablets completely before swallowing adults and children 6 years and over Chew and swallow 1 tablet (10 mg) once daily; adults 65 years and over ask a doctor children under 6 years of age ask a doctor consumers with liver or kidney"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'zyrtec-b132-kids-chew-10mg-48ct' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=0fe77356-d945-46a0-882e-b3bbab784556 — "Directions may be taken with or without water chew or crush tablets completely before swallowing adults and children 6 years and over Chew and swallow 1 tablet (10 mg) once daily; adults 65 years and over ask a doctor children under 6 years of age ask a doctor consumers with liver or kidney"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'zyrtec-b132-kids-chew-10mg-72ct' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a1edc2e6-3661-4d7a-884c-709d73cb89e0 — "adults and children 6 years and over one 10 mg tablet once daily; adults 65 years and over ask a doctor children under 6 years of age ask a doctor consumers with liver or kidney disease ask a doctor adults and children 6 years and over one 10 mg tablet once daily; adults 65 years and over ask a doctor children under 6 years of age ask a doctor consumers with liver or kidney disease ask a doctor Uses temporarily relieves these symptoms due to hay fever or other upper respiratory allergies: runny"
update public.rating_records set "minAgeMonths" = 72, "maxAgeMonths" = null where id = 'zyrtec-b132-kids-dissolve-24ct' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=013ce40e-37c9-4b84-b530-ed895f60ce0e — "Directions may be taken with or without water chew or crush tablets completely before swallowing children 2 to under 6 years of age Chew and swallow 1 tablet (2.5 mg) once daily; adults and children 6 years and over Chew and swallow 2 tablets (5 mg) or 4 tablets (10 mg) once daily depending"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'zyrtec-b141-kids-chew-25mg-24ct' and audience = 'kids';

-- https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=9d8e78ea-af98-4f7c-8db5-044b49582f80 — "Directions use only with enclosed dosing cup find right dose on chart below mL = milliliter adults and children 6 years and over 5 mL or 10 mL once daily depending upon severity of symptoms; adults 65 years and over 5 mL once daily; children 2 to under 6 years of age 2.5 mL once daily. chil"
update public.rating_records set "minAgeMonths" = 24, "maxAgeMonths" = null where id = 'zyrtec-b142-kids-syrup-bubblegum-4oz' and audience = 'kids';

commit;
