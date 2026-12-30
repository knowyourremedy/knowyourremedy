import { AppShell } from '@/components/app/AppChrome'
import LegalPageLayout from '@/components/LegalPageLayout'

export const metadata = {
  title: 'Terms of Service | KnowYourRemedy',
  description: 'Terms of Service for Know Your Remedy, a barcode scanner for over-the-counter medicines, vitamins, and supplements.',
}

export default function TermsPage() {
  return (
    <AppShell>
    <LegalPageLayout title="Terms of Service" lastUpdated="December 29, 2026">

      <p>
        These Terms of Service (&ldquo;Terms&rdquo;) are a contract between you and Know Your Remedy (&ldquo;Know Your Remedy,&rdquo; &ldquo;we,&rdquo; &ldquo;us,&rdquo; or &ldquo;our&rdquo;) for the website at KnowYourRemedy.com, including the barcode scanner, search, Medicine Cabinet, Scan History, Instant Grade, and account features (the &ldquo;Services&rdquo;). By using the Services, or by creating an account, you agree to these Terms and to our Privacy Policy. If you do not agree, do not use the Services.
      </p>

      <h2>1. Acceptance and informational purpose only</h2>
      <p>
        Know Your Remedy is a general educational and consumer-information tool. It helps you look up over-the-counter medicines, vitamins, and dietary supplements and read our published cleanliness grades. It is not a medical service.
      </p>
      <p>
        <strong>We do not provide medical advice, diagnosis, or treatment.</strong> Nothing on the Services is a substitute for a licensed physician, pharmacist, or other qualified clinician. Do not start, stop, or change a medication, supplement, or essential oil because of a grade, note, or search result. Ask your clinician or pharmacist about any product you take, especially if you are pregnant, nursing, giving a product to a child, or managing a medical condition.
      </p>
      <p>
        <strong>If you think you have a medical emergency, call 911</strong> (or your local emergency number). Do not rely on the Services in an emergency.
      </p>

      <h2>2. How our grading methodology works</h2>
      <p>
        Know Your Remedy grades over-the-counter medicines, vitamins, and dietary supplements as <strong>Clean</strong>, <strong>Usable</strong>, or <strong>Not clean</strong>. The grade looks at <strong>inactive ingredients</strong> (excipients and additives such as synthetic food dyes, synthetic preservatives, artificial sweeteners, titanium dioxide, and other additives printed on the Drug Facts or Supplement Facts panel). We do not laboratory-test a bottle for manufacturing purity, potency, contamination, or whether the active ingredient works.
      </p>
      <p>
        We do not grade whether a drug or supplement is effective. The active ingredient is identified so you can tell products apart. A documented safety limit on an active ingredient can cap a product&rsquo;s grade. That cap is still an editorial application of our published criteria. It is not a determination that the product is illegal, defective, adulterated, or unsafe to consume, and it is not a medical or regulatory determination.
      </p>
      <p>
        <strong>Grades, labels, and notes are good-faith editorial opinions and consumer-information commentary.</strong> They are not statements that a product is illegal, defective, adulterated, or unsafe to consume. They are not medical advice and they are not a finding by the U.S. Food and Drug Administration or any other regulator. A Not clean grade means the printed inactive ingredients meet our published High-risk criteria, or meet our published rule that three or more Limited-tier inactive ingredients make the product Not clean. A Usable grade means a more limited compromise under those same criteria. A Clean grade means we did not find a flagged inactive under those criteria on the panel we reviewed. FDA allowance, GRAS status, or a listing in the FDA Inactive Ingredient Database is context only. It is not, by itself, a Clean grade.
      </p>

      <h3>Locked ingredient tiers</h3>
      <p>
        Each inactive ingredient is reviewed once against published regulatory and toxicology references and assigned one consistent tier. That same tier is then applied to every brand that prints the ingredient, rather than scoring brands one by one. The tiers are:
      </p>
      <ul>
        <li><strong>Cleared</strong> &mdash; no flag under our criteria.</li>
        <li><strong>Limited</strong> &mdash; a limited compromise. One or two Limited ingredients, with no High-risk ingredient, produce a Usable product grade. Three or more Limited ingredients on the same panel produce a Not clean product grade. Silicon dioxide is a narrow exception: it can cap a product at Usable and does not count toward that stack of three.</li>
        <li><strong>Moderate-risk</strong> &mdash; a compromise that produces a Usable product grade and does not count toward the Limited stack.</li>
        <li><strong>High-risk</strong> &mdash; one High-risk inactive ingredient produces a Not clean product grade.</li>
      </ul>
      <p>
        A locked tier stays locked until we make a new, documented decision. We apply the current tier uniformly. We do not raise or lower a grade because of a sponsorship, an affiliate relationship, or a request to prefer one brand.
      </p>

      <h2>3. Public label and scientific reference sources</h2>
      <p>
        Catalog panels are read from public labels. The sources we actually use for the product list are <strong>FDA DailyMed</strong> Structured Product Labeling, the <strong>NIH Dietary Supplement Label Database (DSLD)</strong>, and the ingredient panel printed by the manufacturer or by a retailer that sells the pack. Amazon product pages are not a catalog source.
      </p>
      <p>
        Ingredient tiers are anchored to the published authorities in our methodology&rsquo;s source hierarchy. Primary references include opinions and additive rules of the <strong>European Food Safety Authority (EFSA)</strong> and EU additive law, European Medicines Agency excipient labeling, Health Canada / the Natural and Non-prescription Health Products Directorate, the UK Food Standards Agency, Food Standards Australia New Zealand, Japan&rsquo;s Ministry of Health, Labour and Welfare, WHO/JECFA, <strong>IARC Monographs</strong>, the <strong>U.S. National Toxicology Program Report on Carcinogens</strong>, NIEHS, EPA IRIS, ATSDR, <strong>California OEHHA / Proposition 65</strong>, PubMed and PubMed Central studies, Cochrane reviews, National Academies reports, the UCSF/FDA CERSI Excipients Browser, the Handbook of Pharmaceutical Excipients, and ECHA REACH and PubChem records. Ingredient names are matched with CAS, UNII, E-number, and FD&amp;C names.
      </p>
      <p>
        U.S. FDA materials we consult as context, not as an automatic Clean grade, include the color-additive listings, the Inactive Ingredient Database, and the GRAS notice inventory and GRAS affirmations in the Code of Federal Regulations.
      </p>
      <p>
        Supporting consumer and integrative references, when we cite them, are labeled as such. They include Environmental Working Group, Center for Science in the Public Interest (Chemical Cuisine), Environmental Defense Fund, Center for Food Safety, Center for Environmental Health, Cornucopia Institute, Natural Medicines, NIH NCCIH, Memorial Sloan Kettering About Herbs, Examine.com, ConsumerLab, NSF, USP, EMA herbal monographs, German Commission E, and ESCOP. Advocacy and integrative write-ups are not a substitute for the primary sources above.
      </p>

      <h2>4. Formulation changes, label verification, and accuracy</h2>
      <p>
        Manufacturers reformulate without notice. The same product name can differ by country, retailer, count, flavor, or lot. A grade describes the panel we reviewed. It may not match the bottle in your hand.
      </p>
      <p>
        <strong>Before you buy or take a product, read the physical Drug Facts or Supplement Facts panel on that bottle.</strong> If the inactive ingredients differ from what we show, trust the package you are holding and tell us, using the correction process below.
      </p>

      <h2>5. Instant Grade and AI-assisted label reading</h2>
      <p>
        If a barcode is not in our catalog, you can photograph the bottle front and the ingredient panel for an Instant Grade. Those photos are read by automated vision tools. The live reader is xAI, and OpenAI is the fallback if that read does not return. The tools extract label text so we can compare inactive ingredients with our locked tiers.
      </p>
      <p>
        Automated reading can miss or misread small print, a curved bottle, glare, a cropped list, or a line that is not the inactive-ingredient list. An Instant Grade is for that single scan. It is not a laboratory test, it is not medical advice, and it is not automatically a public catalog listing. Check it against the physical label before you rely on it.
      </p>

      <h2>6. Manufacturer, brand, and user corrections</h2>
      <p>
        If you are a manufacturer, a brand, or a user, and you believe a product was reformulated, the panel was misread, or an ingredient fact is wrong, email <a href="mailto:hello@knowyourremedy.com">hello@knowyourremedy.com</a>. Please include current packaging photos or a link to the updated DailyMed or DSLD listing. We review correction requests promptly and we correct a factual ingredient error when the materials support the change. A disagreement with an editorial tier, standing alone, is not an error of fact.
      </p>

      <h2>7. Supplements, herbal remedies, and essential oils</h2>
      <p>
        Dietary supplements, herbal products, and essential oils are not approved by the FDA the way drugs are. This FDA disclaimer applies to supplement and herbal discussion on the Services:
      </p>
      <p>
        <em>&ldquo;These statements have not been evaluated by the Food and Drug Administration. This product is not intended to diagnose, treat, cure, or prevent any disease.&rdquo;</em>
      </p>
      <p>
        An essential oil is a concentrated plant substance. Do not swallow an essential oil unless that bottle itself carries a Supplement Facts panel. Words such as &ldquo;pure,&rdquo; &ldquo;therapeutic grade,&rdquo; or &ldquo;natural&rdquo; do not mean a product is safe to swallow. Our oil pages are information about the ingredient. They are not dosing instructions.
      </p>

      <h2>8. Photos and other content you submit</h2>
      <p>
        If you upload a product photo for Instant Grade or for catalog review, you represent that you took the photo, that you have the right to submit it, and that it does not include a person&rsquo;s face, a prescription label, or another personal document. Please photograph the product only.
      </p>
      <p>
        You grant Know Your Remedy a non-exclusive, worldwide, royalty-free license to host, review, and store the photo, to read ingredient text from it, and to use the factual product data (such as the product name, barcode, and inactive ingredients) in the catalog. You keep ownership of your photo. That license includes displaying a submitted product photo, after review, as the catalog image for that product. We may decline or delete a photo that is not a product label. A user photo is not a public catalog grade until we review it. An Instant Grade result stays on that scan.
      </p>

      <h2>9. Accounts, soft-launch invites, and subscriptions</h2>
      <p>
        You must be <strong>18 or older</strong> to create an account. Signup asks for a date of birth so we can apply this rule. The Services are not directed to children.
      </p>
      <p>
        During this soft launch, a single-use invite link can grant <strong>founding access at no charge for as long as the account remains open</strong>, unless the account violates these Terms or we must close it for a legal or security reason. An invite works once. It cannot be transferred. A founding account is not a paid subscription and it is not a promise that every future feature is free.
      </p>
      <p>
        The public paid price, when billing is on, is: <strong>Early member rate: $10 a YEAR &mdash; locked in as long as you stay subscribed.</strong> The paid plan starts with a <strong>7-day free trial</strong>. You can <strong>cancel anytime</strong>.
      </p>
      <p>
        A paid subscription renews each year at the locked early-member rate until you cancel. Cancel before the renewal date if you do not want the next year charged. Cancellation stops future charges. Access continues through the end of the period you already paid for. We do not refund a partial year unless the law or the app store requires it. If you cancel and subscribe again later, the price then in effect applies, not the earlier locked rate. While the service is in soft launch, we do not charge a card on this website. When native apps launch, subscriptions are billed and managed by the Apple App Store or Google Play under that store&rsquo;s payment, renewal, cancellation, and refund rules. Those store terms control the charge.
      </p>
      <p>
        <strong>Household Cabinets and devices.</strong> Paid subscriptions and founding accounts may keep up to 2 adult Cabinets (18 and older, including the account holder) and unlimited child Cabinets for kids under 18. A child Cabinet is a parent- or guardian-managed household note on the adult account. It is not a separate login. An account may stay signed in on up to 3 devices at the same time. A fourth sign-in may ask you to sign out an earlier device. Sign-in uses a 6-digit code sent to the account email. Do not share the login outside your household.
      </p>
      <p>
        If you choose to sign in with Apple or Google, we receive only your name and email address. Apple may give us a private relay email instead of your personal address. We never see your Apple or Google password. Sign-in with the 6-digit email code always stays available.
      </p>

      <h2>10. App store purchases</h2>
      <p>
        If you subscribe through the Apple App Store or Google Play, that store handles the payment. The paid plan starts with a <strong>7-day free trial</strong>, then <strong>$10 a YEAR</strong>. The subscription renews automatically each year unless you cancel at least 24 hours before the renewal date. You can cancel any time in your Apple ID or Google Play subscription settings. Deleting the app does not cancel the subscription.
      </p>
      <p>
        Refunds for store purchases are handled by Apple or Google under their policies. Prices may vary by country, and taxes may apply. Any unused trial time ends when you buy.
      </p>
      <p>
        These store rules sit beside the website terms in section 9. The website does not charge a card during the soft launch. A paid website subscription, when billing is on, still uses the early member rate of <strong>$10 a YEAR</strong>, a <strong>7-day free trial</strong>, and cancel anytime. If you subscribe in a store, the store&rsquo;s payment, renewal, cancellation, and refund rules control that charge.
      </p>

      <h2>11. Acceptable use</h2>
      <p>
        You may use the Services for your own consumer research. You may not:
      </p>
      <ul>
        <li>Scrape, bulk-download, harvest, or resell the catalog, grades, or database</li>
        <li>Send automated or high-volume Instant Grade or account requests, or try to bypass a limit</li>
        <li>Interfere with the Services, probe them without permission, or upload malware</li>
        <li>Use the Services to harm someone, to impersonate a brand, or to submit a photo you do not have rights to</li>
        <li>Share your account login outside your household or bypass Cabinet or device limits.</li>
      </ul>
      <p>
        We may suspend or close an account that breaks these rules, including a founding account.
      </p>

      <h2>12. Intellectual property</h2>
      <p>
        Know Your Remedy owns the Services, the Know Your Remedy name and branding, the original grading methodology, the compilation of the catalog, and our original text. Product names, brand names, and package art belong to their owners. We use them only to identify the product you scanned or searched. That use is not sponsorship or endorsement by the brand.
      </p>
      <p>
        You may share a link to a result for personal, non-commercial use. You may not copy the catalog or the methodology to build a competing database.
      </p>

      <h2>13. Disclaimers, limitation of liability, and indemnification</h2>
      <p>
        The Services are provided <strong>&ldquo;as is&rdquo;</strong> and <strong>&ldquo;as available.&rdquo;</strong> To the fullest extent the law allows, we disclaim warranties of merchantability, fitness for a particular purpose, title, and non-infringement, and any warranty that a grade, Instant Grade, search result, or catalog row is complete, current, or error-free. We do not warrant that the Services will be uninterrupted.
      </p>
      <p>
        To the fullest extent the law allows, Know Your Remedy and its owners, contractors, and suppliers will not be liable for any indirect, incidental, special, consequential, exemplary, or punitive damages, or for lost profits, data, or goodwill, arising out of your use of the Services. This includes reliance on a grade or an Instant Grade, an adverse reaction, a formulation change, a misread label, or the Services being unavailable. Our total liability for any claim relating to the Services is limited to the amount you paid us for the Services in the twelve months before the claim, or <strong>one hundred dollars ($100)</strong> if you paid nothing in that period (including a free trial or founding access).
      </p>
      <p>
        Some states do not allow certain disclaimers or limits. In those states, our liability is limited to the maximum the law allows. Nothing in these Terms limits liability for fraud, willful misconduct, or any other liability that cannot legally be limited.
      </p>
      <p>
        You will indemnify and hold harmless Know Your Remedy and its owners and contractors from claims, damages, losses, and reasonable legal expenses arising out of your use of the Services, your content (including photos), or your violation of these Terms or of someone else&rsquo;s rights, except to the extent a court finds the claim was caused by our willful misconduct.
      </p>

      <h2>14. Disputes, California law, and severability</h2>
      <p>
        These Terms are governed by the laws of the State of California, without regard to conflict-of-law rules. Please email <a href="mailto:hello@knowyourremedy.com">hello@knowyourremedy.com</a> with a short description of the dispute and give us 30 days to try to resolve it informally before you file a claim. If we cannot resolve it, you or we may bring the claim in the state or federal courts located in California, and you consent to that venue and to personal jurisdiction there. A court may enter judgment on a claim that proceeds.
      </p>
      <p>
        If a court holds one part of these Terms unenforceable, the rest stays in effect. Waiting to enforce a right is not a waiver. These Terms are the entire agreement between you and us about the Services. They do not create a partnership or an agency.
      </p>

      <h2>15. Changes to these Terms</h2>
      <p>
        We may update these Terms. The &ldquo;Last updated&rdquo; date shows the latest revision. If a change is material, we will post the new Terms and, when we have your email, send a notice. If you keep using the Services after the update, you agree to the revised Terms. If you do not agree, stop using the Services and ask us to close your account.
      </p>

      <h2>16. Contact</h2>
      <p>
        Questions about these Terms, a grade, or a correction: <a href="mailto:hello@knowyourremedy.com">hello@knowyourremedy.com</a>.
      </p>

    </LegalPageLayout>
    </AppShell>
  )
}
