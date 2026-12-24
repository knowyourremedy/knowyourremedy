/**
 * Verified independent sources for shopper-facing ingredient details.
 * Label databases are not in this registry. DailyMed and NIH DSLD show what a
 * label prints. They are not a reason for a grade.
 */

export type SourceRecord = {
  id: string;
  chip: string;
  name: string;
  href: string;
};

export const SOURCE_REGISTRY: Record<string, SourceRecord> = {
  'efsa-tio2-2021': {
    id: 'efsa-tio2-2021',
    chip: 'EFSA 2021',
    name: 'European Food Safety Authority',
    href: 'https://www.efsa.europa.eu/en/news/titanium-dioxide-e171-no-longer-considered-safe-when-used-food-additive',
  },
  'oehha-tio2': {
    id: 'oehha-tio2',
    chip: 'OEHHA Prop 65',
    name: 'California Office of Environmental Health Hazard Assessment',
    href: 'https://oehha.ca.gov/proposition-65/chemicals/titanium-dioxide-airborne-unbound-particles-respirable-size',
  },
  'efsa-colours': {
    id: 'efsa-colours',
    chip: 'EFSA food colours',
    name: 'European Food Safety Authority',
    href: 'https://www.efsa.europa.eu/en/topics/topic/food-colours',
  },
  'fda-color-qa': {
    id: 'fda-color-qa',
    chip: 'FDA color additives',
    name: 'U.S. Food and Drug Administration',
    href: 'https://www.fda.gov/food/food-additives-petitions/color-additives-questions-and-answers-consumers',
  },
  'fda-color-list': {
    id: 'fda-color-list',
    chip: 'FDA color list',
    name: 'U.S. Food and Drug Administration',
    href: 'https://www.fda.gov/industry/color-additive-inventories/color-additive-status-list',
  },
  'fda-red-3': {
    id: 'fda-red-3',
    chip: 'FDA Red No. 3',
    name: 'U.S. Food and Drug Administration',
    href: 'https://www.fda.gov/industry/color-additives/fdc-red-no-3',
  },
  'cspi-cuisine': {
    id: 'cspi-cuisine',
    chip: 'CSPI Chemical Cuisine',
    name: 'Center for Science in the Public Interest',
    href: 'https://www.cspi.org/eating-healthy/chemical-cuisine',
  },
  'iarc-classes': {
    id: 'iarc-classes',
    chip: 'IARC',
    name: 'International Agency for Research on Cancer',
    href: 'https://monographs.iarc.who.int/list-of-classifications',
  },
  'fda-talc': {
    id: 'fda-talc',
    chip: 'FDA talc',
    name: 'U.S. Food and Drug Administration',
    href: 'https://www.fda.gov/cosmetics/cosmetic-ingredients/talc',
  },
  'who-aspartame': {
    id: 'who-aspartame',
    chip: 'WHO 2023',
    name: 'World Health Organization',
    href: 'https://www.who.int/news/item/14-07-2023-aspartame-hazard-and-risk-assessment-results-released',
  },
  'efsa-aspartame': {
    id: 'efsa-aspartame',
    chip: 'EFSA aspartame',
    name: 'European Food Safety Authority',
    href: 'https://www.efsa.europa.eu/en/topics/topic/aspartame',
  },
  'efsa-sweeteners': {
    id: 'efsa-sweeteners',
    chip: 'EFSA sweeteners',
    name: 'European Food Safety Authority',
    href: 'https://www.efsa.europa.eu/en/topics/topic/sweeteners',
  },
  'ntp-roc': {
    id: 'ntp-roc',
    chip: 'NTP Report on Carcinogens',
    name: 'U.S. National Toxicology Program',
    href: 'https://ntp.niehs.nih.gov/whatwestudy/assessments/cancer/roc',
  },
  'ntp-bha': {
    id: 'ntp-bha',
    chip: 'NTP BHA',
    name: 'U.S. National Toxicology Program',
    href: 'https://ntp.niehs.nih.gov/sites/default/files/ntp/roc/content/profiles/butylatedhydroxyanisole.pdf',
  },
  'fda-additives': {
    id: 'fda-additives',
    chip: 'FDA additive list',
    name: 'U.S. Food and Drug Administration',
    href: 'https://www.fda.gov/food/food-additives-petitions/food-additive-status-list',
  },
  'fda-parabens': {
    id: 'fda-parabens',
    chip: 'FDA parabens',
    name: 'U.S. Food and Drug Administration',
    href: 'https://www.fda.gov/cosmetics/cosmetic-ingredients/parabens-cosmetics',
  },
  'who-trans-fat': {
    id: 'who-trans-fat',
    chip: 'WHO trans fat',
    name: 'World Health Organization',
    href: 'https://www.who.int/news-room/fact-sheets/detail/trans-fat',
  },
  'who-replace': {
    id: 'who-replace',
    chip: 'WHO REPLACE',
    name: 'World Health Organization',
    href: 'https://www.who.int/teams/nutrition-and-food-safety/replace-trans-fat/',
  },
  'efsa-additives': {
    id: 'efsa-additives',
    chip: 'EFSA additives',
    name: 'European Food Safety Authority',
    href: 'https://www.efsa.europa.eu/en/topics/topic/food-additives',
  },
  'ema-excipients': {
    id: 'ema-excipients',
    chip: 'EMA excipients',
    name: 'European Medicines Agency',
    href: 'https://www.ema.europa.eu/en/human-regulatory-overview/research-development/scientific-guidelines/quality-guidelines/quality-guidelines-excipients',
  },
  'fda-flavor-label': {
    id: 'fda-flavor-label',
    chip: 'FDA flavor labeling',
    name: 'U.S. Food and Drug Administration',
    href: 'https://www.fda.gov/food/dietary-supplements-guidance-documents-regulatory-information/dietary-supplement-labeling-guide-chapter-v-ingredient-labeling',
  },
  'fda-ingredient-types': {
    id: 'fda-ingredient-types',
    chip: 'FDA ingredient types',
    name: 'U.S. Food and Drug Administration',
    href: 'https://www.fda.gov/food/food-additives-and-gras-ingredients-information-consumers/types-food-ingredients',
  },
  'fda-cfr-101-22': {
    id: 'fda-cfr-101-22',
    chip: 'FDA 21 CFR § 101.22',
    name: 'U.S. Food and Drug Administration',
    href: 'https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfCFR/CFRSearch.cfm?fr=101.22',
  },
  'fda-gras': {
    id: 'fda-gras',
    chip: 'FDA GRAS',
    name: 'U.S. Food and Drug Administration',
    href: 'https://www.fda.gov/food/food-ingredients-packaging/generally-recognized-safe-gras',
  },
  'fda-scogs': {
    id: 'fda-scogs',
    chip: 'FDA SCOGS',
    name: 'U.S. Food and Drug Administration',
    href: 'https://www.fda.gov/food/generally-recognized-safe-gras/gras-substances-scogs-database',
  },
  'oehha-prop65': {
    id: 'oehha-prop65',
    chip: 'Prop 65 list',
    name: 'California Office of Environmental Health Hazard Assessment',
    href: 'https://oehha.ca.gov/proposition-65/proposition-65-list',
  },
  'fda-gras-1133': {
    id: 'fda-gras-1133',
    chip: 'FDA GRN 1133',
    name: 'U.S. Food and Drug Administration',
    href: 'https://www.hfpappexternal.fda.gov/scripts/fdcc/index.cfm?set=GRASNotices&id=1133',
  },
  'fda-gras-1045': {
    id: 'fda-gras-1045',
    chip: 'FDA GRN 1045',
    name: 'U.S. Food and Drug Administration',
    href: 'https://www.hfpappexternal.fda.gov/scripts/fdcc/index.cfm?set=GRASNotices&id=1045',
  },
  'fda-fiber-qa': {
    id: 'fda-fiber-qa',
    chip: 'FDA dietary fiber',
    name: 'U.S. Food and Drug Administration',
    href: 'https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/questions-and-answers-dietary-fiber',
  },
  'pubmed-nutriose': {
    id: 'pubmed-nutriose',
    chip: 'PubMed 42087965',
    name: 'National Library of Medicine',
    href: 'https://pubmed.ncbi.nlm.nih.gov/42087965/',
  },
  'pmc-resistant-dextrin': {
    id: 'pmc-resistant-dextrin',
    chip: 'PMC13072545',
    name: 'National Library of Medicine',
    href: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC13072545/',
  },
  'cspi-maltodextrin': {
    id: 'cspi-maltodextrin',
    chip: 'CSPI maltodextrin',
    name: 'Center for Science in the Public Interest',
    href: 'https://www.cspi.org/chemical-cuisine/maltodextrin',
  },
  'fda-cfr-101-4': {
    id: 'fda-cfr-101-4',
    chip: 'FDA 21 CFR § 101.4',
    name: 'U.S. Food and Drug Administration',
    href: 'https://www.ecfr.gov/current/title-21/chapter-I/subchapter-B/part-101/subpart-A/section-101.4',
  },
  'fda-cfr-101-9': {
    id: 'fda-cfr-101-9',
    chip: 'FDA 21 CFR § 101.9',
    name: 'U.S. Food and Drug Administration',
    href: 'https://www.ecfr.gov/current/title-21/chapter-I/subchapter-B/part-101/subpart-A/section-101.9',
  },
  'cspi-oligofructose': {
    id: 'cspi-oligofructose',
    chip: 'CSPI oligofructose',
    name: 'Center for Science in the Public Interest',
    href: 'https://www.cspi.org/chemical-cuisine/oligofructose',
  },
  'nccih-ibs': {
    id: 'nccih-ibs',
    chip: 'NCCIH fiber',
    name: 'National Center for Complementary and Integrative Health',
    href: 'https://www.nccih.nih.gov/health/providers/digest/irritable-bowel-syndrome-and-complementary-health-approaches-science',
  },
  'fda-gras-449': {
    id: 'fda-gras-449',
    chip: 'FDA GRN 449',
    name: 'U.S. Food and Drug Administration',
    href: 'https://www.hfpappexternal.fda.gov/scripts/fdcc/index.cfm?set=GRASNotices&id=449',
  },
  'fda-gras-1049': {
    id: 'fda-gras-1049',
    chip: 'FDA GRN 1049',
    name: 'U.S. Food and Drug Administration',
    href: 'https://www.hfpappexternal.fda.gov/scripts/fdcc/index.cfm?set=GRASNotices&id=1049',
  },
  'mdpi-mct': {
    id: 'mdpi-mct',
    chip: 'MDPI MCT review',
    name: 'Nutrients',
    href: 'https://www.mdpi.com/2072-6643/18/7/1027',
  },
  'pubmed-traul-mct': {
    id: 'pubmed-traul-mct',
    chip: 'PubMed 10685018',
    name: 'National Library of Medicine',
    href: 'https://pubmed.ncbi.nlm.nih.gov/10685018/',
  },
  'pubmed-mct-review': {
    id: 'pubmed-mct-review',
    chip: 'PubMed 35181994',
    name: 'National Library of Medicine',
    href: 'https://pubmed.ncbi.nlm.nih.gov/35181994/',
  },
  'pmc-mct-gi': {
    id: 'pmc-mct-gi',
    chip: 'PMC13533690',
    name: 'National Library of Medicine',
    href: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC13533690/',
  },
  'msk-mct': {
    id: 'msk-mct',
    chip: 'MSK MCT',
    name: 'Memorial Sloan Kettering Cancer Center',
    href: 'https://www.mskcc.org/cancer-care/patient-education/medications/adult/medium-chain-triglycerides',
  },
};

export function sourceById(id: string): SourceRecord | undefined {
  return SOURCE_REGISTRY[id];
}
