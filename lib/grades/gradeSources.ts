export type GradeSource = { name: string; note: string; url: string };
export type GradeSourceGroup = { title: string; sources: GradeSource[] };

export const HUMAN_GRADE_SOURCES: GradeSourceGroup[] = [
  {
    title: "Government and science agencies",
    sources: [
      { name: "EFSA", note: "The European Union's food safety agency.", url: "https://www.efsa.europa.eu/" },
      { name: "IARC", note: "The World Health Organization's cancer research agency.", url: "https://www.iarc.who.int/" },
      { name: "Health Canada", note: "Canada's federal health department.", url: "https://www.canada.ca/en/health-canada.html" },
      { name: "EMA", note: "The European Medicines Agency, which reviews medicine ingredients.", url: "https://www.ema.europa.eu/" },
      { name: "UK Food Standards Agency", note: "The United Kingdom's food safety agency.", url: "https://www.food.gov.uk/" },
      { name: "FSANZ", note: "Food Standards Australia New Zealand.", url: "https://www.foodstandards.gov.au/" },
      { name: "Japan MHLW", note: "Japan's Ministry of Health, Labour and Welfare.", url: "https://www.mhlw.go.jp/index.html" },
      { name: "JECFA", note: "The joint expert committee on food additives.", url: "https://www.fao.org/food/food-safety-quality/scientific-advice/jecfa/en/" },
      { name: "NTP", note: "The US National Toxicology Program.", url: "https://ntp.niehs.nih.gov/" },
      { name: "NIEHS", note: "The US National Institute of Environmental Health Sciences.", url: "https://www.niehs.nih.gov/" },
      { name: "EPA IRIS", note: "The US EPA's chemical safety assessments.", url: "https://www.epa.gov/iris" },
      { name: "ATSDR", note: "The US agency for toxic substances and disease.", url: "https://www.atsdr.cdc.gov/" },
      { name: "OEHHA", note: "California's environmental health agency, including Prop 65.", url: "https://oehha.ca.gov/" },
      { name: "ECHA REACH", note: "The EU chemicals safety rules, run by the European Chemicals Agency.", url: "https://environment.ec.europa.eu/topics/chemicals/reach-regulation_en" },
      { name: "PubChem", note: "The NIH database of chemical information.", url: "https://pubchem.ncbi.nlm.nih.gov/" },
      { name: "CERSI Excipients Browser", note: "A UCSF and FDA browser of medicine ingredients.", url: "https://excipients.compbio.ucsf.edu/" },
      { name: "Handbook of Pharmaceutical Excipients", note: "The standard reference book on medicine ingredients.", url: "https://www.pharmaceuticalpress.com/" },
    ],
  },
  {
    title: "Research",
    sources: [
      { name: "PubMed", note: "The NIH library of medical studies.", url: "https://pubmed.ncbi.nlm.nih.gov/" },
      { name: "PubMed Central", note: "Free full-text research papers.", url: "https://pmc.ncbi.nlm.nih.gov/" },
      { name: "Cochrane", note: "Reviews that weigh the medical evidence.", url: "https://www.cochrane.org/" },
      { name: "National Academies", note: "Independent US science and medicine advice.", url: "https://www.ncbi.nlm.nih.gov/books/" },
    ],
  },
  {
    title: "Consumer watchdogs",
    sources: [
      { name: "EWG", note: "A consumer group that rates ingredient concerns.", url: "https://www.ewg.org/" },
      { name: "CSPI", note: "The Center for Science in the Public Interest.", url: "https://www.cspi.org/" },
      { name: "Environmental Defense Fund", note: "A nonprofit that tracks chemical and health risks.", url: "https://www.edf.org/" },
      { name: "Center for Food Safety", note: "A nonprofit focused on food safety.", url: "https://www.centerforfoodsafety.org/" },
      { name: "Center for Environmental Health", note: "A nonprofit focused on toxic chemicals.", url: "https://www.ceh.org/" },
      { name: "Cornucopia Institute", note: "A nonprofit that reviews organic and food standards.", url: "https://www.cornucopia.org/" },
    ],
  },
  {
    title: "Herbs and natural medicine",
    sources: [
      { name: "Natural Medicines", note: "A professional database on supplements and herbs.", url: "https://naturalmedicines.therapeuticresearch.com/" },
      { name: "NIH NCCIH", note: "The NIH center for complementary and integrative health.", url: "https://www.nccih.nih.gov/" },
      { name: "MSK About Herbs", note: "Memorial Sloan Kettering's herb guide.", url: "https://www.mskcc.org/cancer-care/diagnosis-treatment/symptom-management/integrative-medicine/herbs" },
      { name: "Examine.com", note: "An independent review of supplement research.", url: "https://examine.com/" },
      { name: "ConsumerLab", note: "An independent tester of supplement products.", url: "https://www.consumerlab.com/" },
      { name: "NSF", note: "A public-health standards and certification group.", url: "https://www.nsf.org/" },
      { name: "USP", note: "The US Pharmacopeia, which sets ingredient quality standards.", url: "https://www.usp.org/" },
      { name: "German Commission E", note: "Germany's official herbal medicine monographs.", url: "https://www.bfarm.de/EN/Medicinal-products/Licensing/Types-of-marketing-authorisation/Complementary-alternative-medicines-and-traditional-medicinal-products/_node.html" },
      { name: "ESCOP", note: "The European herbal medicine cooperative.", url: "https://www.escop.com/" },
      { name: "EMA herbal monographs", note: "European herbal medicine assessments.", url: "https://www.ema.europa.eu/en/human-regulatory-overview/herbal-medicinal-products" },
      { name: "American College of Lifestyle Medicine", note: "A medical group focused on lifestyle and integrative care.", url: "https://lifestylemedicine.org/" },
    ],
  },
];

export const DOG_GRADE_SOURCES: GradeSourceGroup[] = [
  {
    title: "Government and feed rules",
    sources: [
      { name: "AAFCO", note: "The US group that defines pet food ingredients.", url: "https://www.aafco.org/" },
      { name: "FDA CVM", note: "The FDA center for animal food and medicine.", url: "https://www.fda.gov/animal-veterinary" },
      { name: "FDA AFIC", note: "The FDA animal food ingredient consultation.", url: "https://www.fda.gov/animal-veterinary/animal-foods-feeds/animal-food-ingredient-consultation-afic" },
      { name: "FEDIAF", note: "The European pet food industry's nutrition guidelines.", url: "https://europeanpetfood.org/" },
      { name: "EUR-Lex", note: "The official EU law site, including the feed register.", url: "https://eur-lex.europa.eu/" },
      { name: "EFSA FEEDAP", note: "The EU panel on additives used in animal feed.", url: "https://www.efsa.europa.eu/en/topics/topic/feed-additives" },
      { name: "GB Feed Additives Register", note: "Great Britain's register of approved feed additives.", url: "https://www.food.gov.uk/business-guidance/animal-feed-legislation" },
      { name: "JECFA", note: "The joint expert committee on food additives.", url: "https://www.fao.org/food/food-safety-quality/scientific-advice/jecfa/en/" },
    ],
  },
  {
    title: "Veterinary and research",
    sources: [
      { name: "Merck Veterinary Manual", note: "A standard veterinary reference.", url: "https://www.merckvetmanual.com/" },
      { name: "NRC", note: "The National Research Council's dog and cat nutrient requirements.", url: "https://www.ncbi.nlm.nih.gov/books/?term=Nutrient+Requirements+of+Dogs+and+Cats" },
      { name: "Cornell CVM", note: "Cornell University's veterinary college.", url: "https://www.vet.cornell.edu/" },
      { name: "WSAVA", note: "The World Small Animal Veterinary Association.", url: "https://wsava.org/" },
      { name: "EFSA OpenFoodTox", note: "EFSA's chemical hazards database.", url: "https://www.efsa.europa.eu/en/data-report/chemical-hazards-database-openfoodtox" },
    ],
  },
  {
    title: "Poison and safety",
    sources: [
      { name: "ASPCA", note: "The animal welfare group, including its poison guidance.", url: "https://www.aspca.org/" },
      { name: "Pet Poison Helpline", note: "A veterinary poison information service.", url: "https://www.petpoisonhelpline.com/" },
      { name: "IARC", note: "Counts only when a cancer finding carries over to dogs.", url: "https://www.iarc.who.int/" },
    ],
  },
];
