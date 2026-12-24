import { t240uNorm } from './t240uLocks';

type Lock = { grade: 'cleared'; counts: false; why: string };

const LOCKS: Array<[string, string]> = [
  ["Vitamin D3 (from 2,500 IU's)", "Vitamin D3 is cholecalciferol. It is included as a source of vitamin D."],
  ["Bergavit®40 Bergamot (Citrus aurantium L. var. bergamia) fruit extract", "Bergamot fruit extract is an extract of the bergamot fruit. It is included for its plant compounds."],
  ["Organic Quinoa", "Organic quinoa is a grain. It is included for its plant compounds and fiber."],
  ["Vitamin D (from Cholecalciferol)", "Vitamin D from cholecalciferol is vitamin D3. It is included as a source of vitamin D."],
  ["Vitamin D (as Cholecalciferol) (5000 IU)", "Vitamin D as cholecalciferol is vitamin D3. It is included as a source of vitamin D."],
  ["Vitamin K1 (as Phylloquinone)", "Vitamin K1 as phylloquinone is a form of vitamin K. It is included as a source of vitamin K."],
  ["Vitamin K2 (as Menaquinone-7)", "Vitamin K2 as menaquinone-7 is a form of vitamin K. It is included as a source of vitamin K."],
  ["Vitamin K2 (as All-Trans Menaquinone-7 (MK-7) (K2VITAL™ Delta))", "Vitamin K2 as menaquinone-7 is a form of vitamin K. It is included as a source of vitamin K."],
  ["Thiamin (as Thiamine Mononitrate)", "Thiamin as thiamine mononitrate is a form of vitamin B1. It is included as a source of vitamin B1."],
  ["Thiamin (Thiamine Mononitrate)(B1)", "Thiamin as thiamine mononitrate is a form of vitamin B1. It is included as a source of vitamin B1."],
  ["Niacin (as Niacin)", "Niacin is vitamin B3. It is included as a source of vitamin B3."],
  ["Niacinamide (as Niacinamide)", "Niacinamide is a form of vitamin B3. It is included as a source of vitamin B3."],
  ["Vitamin B6 (as Pyridoxal 5-Phosphate)", "Vitamin B6 as pyridoxal 5-phosphate is a form of vitamin B6. It is included as a source of vitamin B6."],
  ["Vitamin B12 (as Methylcobalamin)", "Vitamin B12 as methylcobalamin is a form of vitamin B12. It is included as a source of vitamin B12."],
  ["Pantothenate (as D-Calcium Pantothenate)", "Pantothenate as D-calcium pantothenate is a form of vitamin B5. It is included as a source of vitamin B5."],
  ["Calcium (as Albion® Calcium Bisglycinate Chelate)", "Calcium bisglycinate chelate is calcium bound to glycine. It is included as a source of calcium."],
  ["Calcium (Microcrystalline Hydroxyapatite)", "Microcrystalline hydroxyapatite is a calcium compound from bone mineral. It is included as a source of calcium."],
  ["Albion® Calcium Bisglycinate Chelate", "Calcium bisglycinate chelate is calcium bound to glycine. It is included as a source of calcium."],
  ["Calcium Citrate", "Calcium citrate is a calcium salt. It is included as a source of calcium."],
  ["Copper (as Albion® Copper Bisglycinate Chelate)", "Copper bisglycinate chelate is copper bound to glycine. It is included as a source of copper."],
  ["Inositol", "Inositol is a nutrient compound related to the B vitamins. It is included for its nutrient compounds."],
  ["Inositol (as myo-inositol)", "Myo-inositol is a form of inositol. It is included for its nutrient compounds."],
  ["Rutin", "Rutin is a flavonoid from plants. It is included for its plant compounds."],
  ["Boron (as Albion® Bororganic Glycine)", "Boron glycinate is boron bound to glycine. It is included as a source of boron."],
  ["Vanadium (as Albion® Vanadium Nicotinate Glycinate Chelate)", "Vanadium nicotinate glycinate chelate is vanadium bound to niacin and glycine. It is included as a source of vanadium."],
  ["Organic Mung Bean", "Organic mung bean is a legume. It is included for its plant compounds and fiber."],
  ["Organic Millet", "Organic millet is a grain. It is included for its plant compounds and fiber."],
  ["Acidophilus", "Acidophilus is the probiotic bacteria strain Lactobacillus acidophilus. It is included as a live culture."],
  ["Lipase", "Lipase is an enzyme. It is included to help break down fat."],
  ["Lactase", "Lactase is an enzyme. It is included to help break down lactose."],
  ["Protease", "Protease is an enzyme. It is included to help break down protein."],
  ["Hemicellulase", "Hemicellulase is an enzyme. It is included to help break down hemicellulose."],
  ["Cellulase", "Cellulase is an enzyme. It is included to help break down cellulose."],
  ["Alpha-Galactosidase", "Alpha-galactosidase is an enzyme. It is included to help break down some complex carbohydrates."],
  ["Amylase", "Amylase is an enzyme. It is included to help break down starch."],
  ["Acid Stable Protease", "Acid-stable protease is an enzyme. It is included to help break down protein."],
  ["Fungal Amylase (non-pathogenic aspergillus orzae)", "Fungal amylase is an amylase enzyme from Aspergillus oryzae. It is included to help break down starch."],
  ["Fructo-Oligosaccharides", "Fructo-oligosaccharides are short chains of fruit sugars. They are included for their fiber."],
  ["Whole Food Pomegranate Juice Powder", "Whole food pomegranate juice powder is dried pomegranate juice. It is included for its plant compounds."],
  ["Organic Whole Food Freeze-Dried Fresh Acai Powder", "Organic whole food freeze-dried fresh acai powder is dried acai fruit. It is included for its plant compounds."],
  ["Whole Food Mangosteen Hull Powder", "Whole food mangosteen hull powder is dried mangosteen hull. It is included for its plant compounds."],
  ["Organic Whole Food Noni Fruit Powder", "Organic whole food noni fruit powder is dried noni fruit. It is included for its plant compounds."],
  ["PABA (Para Amino Benzoic Acid)", "PABA is para-aminobenzoic acid. It is included for its nutrient compounds."],
  ["Rhodiola Extract", "Rhodiola extract is an extract of the rhodiola root. It is included for its plant compounds."],
  ["KSM-66 Ashwagandha®", "KSM-66 ashwagandha is a root extract of ashwagandha. It is included for its plant compounds."],
  ["Eleutherococcus Extract", "Eleutherococcus extract is an extract of eleuthero root. It is included for its plant compounds."],
  ["Potassium (as Albion® Potassium Glycinate Complex)", "Potassium glycinate complex is potassium bound to glycine. It is included as a source of potassium."],
  ["European Hawthorn Berry Extract", "European hawthorn berry extract is an extract of hawthorn berry. It is included for its plant compounds."],
  ["Dandelion Leaf Powder", "Dandelion leaf powder is dried dandelion leaf. It is included for its plant compounds."],
  ["Chromium (as Albion® Chromium Nicotinate Glycinate Chelate)", "Chromium nicotinate glycinate chelate is chromium bound to niacin and glycine. It is included as a source of chromium."],
  ["Gymnema Sylvestre Extract", "Gymnema sylvestre extract is an extract of gymnema leaf. It is included for its plant compounds."],
  ["Cinnamon Bark Extract", "Cinnamon bark extract is an extract of cinnamon bark. It is included for its plant compounds."],
  ["Chamomile Extract", "Chamomile extract is an extract of the chamomile flower. It is included for its plant compounds."],
  ["Chamomile Extract 1.2% Apigenin (from Matricaria chamomilla flower)", "Chamomile extract is an extract of the chamomile flower. It is included for its plant compounds."],
  ["Suntheanine® L-Theanine", "L-theanine is an amino acid from tea. It is included for its amino acid content."],
  ["GABA", "GABA is gamma-aminobutyric acid. It is included for that amino acid compound."],
  ["GABA 98% (gamma-Aminobutryric Acid)", "GABA is gamma-aminobutyric acid. It is included for that amino acid compound."],
  ["Flush-Free Niacin (Inositol Hexanicotinate)", "Flush-free niacin is inositol hexanicotinate, a form of vitamin B3. It is included as a source of vitamin B3."],
  ["Garlic Powder", "Garlic powder is dried garlic. It is included for its plant compounds."],
  ["Turkey Tail Mushroom Extract", "Turkey tail mushroom extract is an extract of the turkey tail mushroom. It is included for its fungal compounds."],
  ["Astragalus Extract", "Astragalus extract is an extract of astragalus root. It is included for its plant compounds."],
  ["Maitake PD-Fraction®", "Maitake PD-Fraction is an extract of the maitake mushroom. It is included for its fungal compounds."],
  ["Gentian Root Powder", "Gentian root powder is dried gentian root. It is included for its plant compounds."],
  ["Ginger Root Powder", "Ginger root powder is dried ginger root. It is included for its plant compounds."],
  ["Fennel Seed Powder", "Fennel seed powder is dried fennel seed. It is included for its plant compounds."],
  ["L-Glutathione (Setria®)", "Setria glutathione is a form of glutathione. It is included for its glutathione content."],
  ["L-Glutathione (as Setria®)", "Setria glutathione is a form of glutathione. It is included for its glutathione content."],
  ["Indole-3-Carbinol (I3C)", "Indole-3-carbinol is a compound from cruciferous vegetables. It is included for its plant compounds."],
  ["SelenoExcell® Selenium", "SelenoExcell selenium is selenium from yeast. It is included as a source of selenium."],
  ["Selenium (SelenoExcell®)", "SelenoExcell selenium is selenium from yeast. It is included as a source of selenium."],
  ["Selenium (Yeast - Seleno Excell®)", "SelenoExcell selenium is selenium from yeast. It is included as a source of selenium."],
  ["Cayenne Powder", "Cayenne powder is dried cayenne pepper. It is included for its plant compounds."],
  ["Glucosamine Sulfate (2KCl)", "Glucosamine sulfate 2KCl is glucosamine sulfate with potassium chloride. It is included for its glucosamine content."],
  ["Glucosamine Sulfate (2KCI)", "Glucosamine sulfate 2KCl is glucosamine sulfate with potassium chloride. It is included for its glucosamine content."],
  ["Glucosamine Sulfate 2KCl (crustaceous shellfish-sourced)", "Glucosamine sulfate 2KCl is glucosamine sulfate from shellfish shells. It is included for its glucosamine content."],
  ["Glucosamine Sulfate", "Glucosamine sulfate is a salt of glucosamine. It is included for its glucosamine content."],
  ["Potassium Chloride", "Potassium chloride is a mineral salt. It is included as a source of potassium."],
  ["Chondroitin Sulfate", "Chondroitin sulfate is a compound from cartilage. It is included for its cartilage compounds."],
  ["Meriva® Phytosome Turmeric Root Extract", "Meriva phytosome turmeric root extract is a turmeric extract bound to phospholipids. It is included for its plant compounds."],
  ["Artichoke Extract", "Artichoke extract is an extract of artichoke leaf. It is included for its plant compounds."],
  ["Taurine", "Taurine is an amino acid. It is included for its amino acid content."],
  ["Manganese (as Albion® Manganese Glycinate Complex)", "Manganese glycinate is manganese bound to glycine. It is included as a source of manganese."],
  ["Saw Palmetto Extract", "Saw palmetto extract is an extract of saw palmetto berry. It is included for its plant compounds."],
  ["Flower Pollen Extract", "Flower pollen extract is an extract of flower pollen. It is included for its plant compounds."],
  ["G63® Flower Pollen Extract™", "G63 flower pollen extract is an extract of flower pollen. It is included for its plant compounds."],
  ["Pumpkin Seed Extract (10:1)", "Pumpkin seed extract is an extract of pumpkin seed. It is included for its plant compounds."],
  ["Stinging Nettle Root Extract (4:1)", "Stinging nettle root extract is an extract of nettle root. It is included for its plant compounds."],
  ["Mucosave® FG", "Mucosave FG is an extract of prickly pear cladodes and olive leaves. It is included for its plant compounds."],
  ["Aloe Vera Extract (200:1)", "Aloe vera extract is an extract of the aloe leaf. It is included for its plant compounds."],
  ["DGL (Deglycyrrhizinated Licorice Root Extract 4:1)", "DGL is a deglycyrrhizinated extract of licorice root. It is included for its plant compounds."],
  ["Melatonin Powder", "Melatonin powder is melatonin in powdered form. It is included for its hormone content."],
  ["European Lemon Balm", "European lemon balm is the lemon balm plant. It is included for its plant compounds."],
  ["Passionflower Extract 4:1", "Passionflower extract is an extract of passionflower. It is included for its plant compounds."],
  ["Eurycoma Longifolia Extract (100:1)", "Eurycoma longifolia extract is an extract of tongkat ali root. It is included for its plant compounds."],
  ["L-Citrulline", "L-citrulline is an amino acid. It is included for its amino acid content."],
  ["Iodine (Potassium Iodide)", "Potassium iodide is a mineral salt. It is included as a source of iodine."],
  ["Tyrosine", "Tyrosine is an amino acid. It is included for its amino acid content."],
  ["Green Coffee Bean Extract", "Green coffee bean extract is an extract of unroasted coffee beans. It is included for its plant compounds."],
  ["Glucomannan (Konjac Root)", "Glucomannan is a fiber from konjac root. It is included for its fiber."],
  ["Glucomanann (Konjac Root)", "Glucomannan is a fiber from konjac root. It is included for its fiber."],
  ["Quercefit® Quercetin Phytosome", "Quercefit quercetin phytosome is a quercetin extract bound to phospholipids. It is included for its plant compounds."],
  ["European Elderberry Extract (10:1)", "European elderberry extract is an extract of elderberry. It is included for its plant compounds."],
  ["Grapeseed Extract", "Grapeseed extract is an extract of grape seeds. It is included for its plant compounds."],
  ["Spirulina Powder", "Spirulina powder is dried spirulina, a blue-green alga. It is included for its algal compounds."],
  ["Alfalfa Herb Powder", "Alfalfa herb powder is dried alfalfa. It is included for its plant compounds."],
  ["Trans-Resveratrol", "Trans-resveratrol is a form of resveratrol from Japanese knotweed. It is included for its plant compounds."],
  ["CoQ10 (fermented, tobacco-free Ubiquinone)", "CoQ10 is ubiquinone made by fermentation. It is included for its nutrient compounds."],
  ["Organic Acai Berry Powder", "Organic acai berry powder is dried acai fruit. It is included for its plant compounds."],
  ["Total Collagen", "Total collagen is the collagen measured in this cartilage ingredient. It is included as a protein."],
  ["Magnesium (from 600 mg Magnesium Chelate)", "Magnesium chelate is magnesium bound to another compound. It is included as a source of magnesium."],
  ["Protease 250 DPP-IV (Gluten Digesting Enzyme)", "Protease DPP-IV is an enzyme. It is included to help break down protein."],
  ["Protease 30000 HUT", "Protease is an enzyme. It is included to help break down protein."],
  ["Lipase 1000 FIP", "Lipase is an enzyme. It is included to help break down fat."],
  ["Lactase 500 ALU", "Lactase is an enzyme. It is included to help break down lactose."],
  ["Invertase 1000 Sumner", "Invertase is an enzyme. It is included to help break down sucrose."],
  ["Hemicellulase 2000 HCU", "Hemicellulase is an enzyme. It is included to help break down hemicellulose."],
  ["Cellulase 900 CU", "Cellulase is an enzyme. It is included to help break down cellulose."],
  ["Alpha-Galactosidase 75 GALU", "Alpha-galactosidase is an enzyme. It is included to help break down some complex carbohydrates."],
  ["Amylase 4500 SKB", "Amylase is an enzyme. It is included to help break down starch."],
  ["Bacterial Amylase 3400 BAU", "Bacterial amylase is an enzyme. It is included to help break down starch."],
  ["Beta-Glucanase 61 BGU", "Beta-glucanase is an enzyme. It is included to help break down beta-glucan."],
  ["Xylanase 4400 XU", "Xylanase is an enzyme. It is included to help break down xylan, a plant fiber."],
  ["Bromelain 225 GDU", "Bromelain is an enzyme from pineapple. It is included to help break down protein."],
  ["Papain 5100 TU", "Papain is an enzyme from papaya. It is included to help break down protein."],
  ["Acid-Stable Protease 30 SAPU", "Acid-stable protease is an enzyme. It is included to help break down protein."],
  ["Maltase 150 DP", "Maltase is an enzyme. It is included to help break down maltose."],
  ["Reishi Mushroom (Ganoderma lingzhi (lucidum)) DE Extract 8:1 (fruiting body, 25% beta-(1,3)(1,6)-glucan, equivalent to approximately 500 mg of dry reishi) (RealReishi®)", "Reishi mushroom extract is a dried extract of the reishi mushroom. It is included for its fungal compounds."],
  ["Lion's Mane Mushroom (Hericium erinaceus) Extract 8:1 (fruiting body, 15% beta-(1,3)(1,6)-glucan, equivalent to approximately 3000 mg of dry lion's mane) (RealLionsMane®)", "Lion's mane mushroom extract is a dried extract of the lion's mane mushroom. It is included for its fungal compounds."],
  ["Golden Oyster Mushroom (Pleurotus citrinopileatus) Extract 1:1 (fruiting body, 15% Beta-(1,3)(1,6)-glucan, 2.0 mg/0.5g ergothioneine) (ErgoGold™)", "Golden oyster mushroom extract is a dried extract of the golden oyster mushroom. It is included for its fungal compounds."],
];

/** Printed variants. Each points at a string that is already locked. Not a new lock. */
const ALIAS: Array<[string, string]> = [
  ["Vitamin D3 (from 2,500 IU's) (as Cholecalciferol)", "Vitamin D3 (from 2,500 IU's)"],
  ["Camu Camu Fruit (Myrciaria dubia) (20% Vitamin C) (Each serving has 30mg of Vitamin C)", "Camu Camu Fruit"],
  ["Thyroid Glandular Powder (bovine-sourced, thyroxine-free, freeze-dried)", "Thyroid Glandular Powder"],
  ["KSM-66 Ashwagandha® (Withania somnifera) (root) (Std. to contain ≥ 5% withanolides)", "KSM-66 Ashwagandha®"],
  ["Riboflavin (as Riboflavin 5-Phosphate) (B2)", "Riboflavin"],
  ["Thiamin (as Thiamine Mononitrate) (B1)", "Thiamin (as Thiamine Mononitrate)"],
  ["Niacin (as Niacin) (B3)", "Niacin (as Niacin)"],
  ["Niacinamide (as Niacinamide) (B3a)", "Niacinamide (as Niacinamide)"],
  ["Pantothenate (as D-Calcium Pantothenate)(B5)", "Pantothenate (as D-Calcium Pantothenate)"],
  ["Pomegranate Juice Powder (fruit)", "Pomegranate Juice Powder"],
  ["Pomegranate Extract (fruit)", "Pomegranate Extract"],
  ["European Grape Seed Extract (fruit)", "European Grape Seed Extract"],
  ["Selenium (SelenoExcell®) (non-pathogenic, non-GMO Saccharomyces cerevisiae yeast)", "Selenium (SelenoExcell®)"],
  ["Vitamin D (from Cholecalciferol) (800 IU)", "Vitamin D (from Cholecalciferol)"],
  ["European Ginkgo Biloba Extract (24:6)", "European Ginkgo Biloba Extract"],
  ["Glucosamine Sulfate (2KCl) (shellfish-sourced)", "Glucosamine Sulfate (2KCl)"],
];

const BY_KEY = new Map<string, Lock>(LOCKS.map(([name, why]) => [t240uNorm(name), { grade: 'cleared', counts: false, why }]));
const ALIAS_KEY = new Map<string, string>(ALIAS.map(([printed, base]) => [t240uNorm(printed), base]));

/** Exact new strings. Cleared. Does not stack. */
export function t315uLock(name: string): Lock | undefined {
  return BY_KEY.get(t240uNorm(name));
}

/** Base string for a printed variant. The base must already be locked. */
export function t315uAlias(name: string): string | undefined {
  return ALIAS_KEY.get(t240uNorm(name));
}

if (process.env.NODE_ENV !== 'production') {
  if (BY_KEY.size !== LOCKS.length) throw new Error('t315u duplicate');
  if (ALIAS_KEY.size !== ALIAS.length) throw new Error('t315u alias duplicate');
  for (const [name, why] of LOCKS) {
    const hit = t315uLock(name);
    if (hit?.why !== why || hit.grade !== 'cleared' || hit.counts !== false) throw new Error(`t315u ${name}`);
  }
  for (const [printed, base] of ALIAS) {
    if (t315uAlias(printed) !== base) throw new Error(`t315u alias ${printed}`);
    if (t315uLock(printed)) throw new Error(`t315u alias locked ${printed}`);
  }
}
