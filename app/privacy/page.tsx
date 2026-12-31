import { AppShell } from '@/components/app/AppChrome'
import LegalPageLayout from '@/components/LegalPageLayout'

export const metadata = {
  title: 'Privacy Policy | KnowYourRemedy',
  description: 'Privacy Policy for Know Your Remedy — what the scanner collects, what stays on your device, and how to reach us.',
}

export default function PrivacyPage() {
  return (
    <AppShell>
    <LegalPageLayout title="Privacy Policy" lastUpdated="December 29, 2026">

      <p>
        This Privacy Policy explains what Know Your Remedy (&ldquo;Know Your Remedy,&rdquo; &ldquo;we,&rdquo; &ldquo;us,&rdquo; or &ldquo;our&rdquo;) collects when you use KnowYourRemedy.com, the barcode scanner, search, Medicine Cabinet, Scan History, Instant Grade, and accounts (the &ldquo;Services&rdquo;), and how we use it. If you do not agree, do not use the Services.
      </p>

      <h2>1. Information you provide</h2>
      <p>
        When you create an account, we collect:
      </p>
      <ul>
        <li>Your email address</li>
        <li>A 6-digit sign-in code sent to your email. Older accounts may still have a password stored by Supabase Auth in hashed form. We do not keep a readable copy of a password or a sign-in code</li>
        <li>If you choose to sign in with Apple or Google, your name and email address. Apple may give us a private relay email instead of your personal address. We never see your Apple or Google password. The 6-digit email code sign-in always stays available. We do not share that name or email for ads</li>
        <li>Signed-in device labels and the last time each device was active, used to keep an account on at most 3 devices</li>
        <li>Your date of birth, which the signup form uses to apply the rule that an account holder must be 18 or older</li>
        <li>The time you accept the Terms of Service and this Privacy Policy (<em>terms_accepted_at</em>, and the related agreement timestamps on your profile)</li>
        <li>Whether a single-use founding invite was redeemed on the account, and the membership status that follows from it</li>
      </ul>
      <p>
        If you save products, we store your Medicine Cabinet (the products you star) and your Scan History (barcodes and products you scanned, the result we showed, and a thumbnail of a bottle photo when that scan has one).
      </p>
      <p>
        If you add a family Cabinet, we store the household notes you type. A new child Cabinet asks only for a first name or nickname and an optional birth month and year. We do not collect an exact date of birth or a weight for a new child Cabinet. Those notes stay on your adult account. They are not sent to Instant Grade AI, they are not used for ads, and you can delete a Cabinet anytime with one tap. We do not use a family Cabinet to calculate a dose, we do not keep a dose log, and we do not share it with a caregiver. Older family profiles may still include a date of birth, notes, or weight you typed earlier.
      </p>
      <p>
        If you submit a bottle photo for Instant Grade or catalog review, we store that photo. Please do not include faces, prescriptions, insurance cards, or other personal documents in a product photo.
      </p>

      <h2>2. What stays on this device, and what syncs</h2>
      <p>
        When you are signed out, Medicine Cabinet and Scan History stay in local storage in that browser. They are not sent to our database. Clearing the browser&rsquo;s site data deletes that local copy.
      </p>
      <p>
        When you are signed in, Cabinet and History load from your account and each save, unsave, and scan is written to your account so the lists can follow you to another signed-in browser. On sign-in we also merge the items already stored in that browser into your account, matched by product or barcode, so a scan from before you signed in is not dropped. If the account tables are unavailable, the app keeps using the browser copy.
      </p>

      <h2>3. Camera and photo processing</h2>
      <p>
        The camera is used only while you scan a barcode or take a product photo. We do not record or upload a camera video stream. Barcode decoding runs in the browser on your device.
      </p>
      <p>
        When you submit bottle photos for Instant Grade, those images are sent over HTTPS to automated vision processors so the label text and inactive ingredients can be read. The live processor is <strong>xAI</strong>. <strong>OpenAI</strong> is the fallback when the xAI read does not return. The photos are also stored in our private review inbox so we can check the read against the catalog. They are not a public gallery. Automated reading can misread small type, glare, a curved bottle, or a cropped ingredient list. An Instant Grade is for that scan, and you should compare it with the bottle in your hand.
      </p>

      <h2>4. Technical data and cookies</h2>
      <p>
        Our host and database keep ordinary server logs: IP address, browser and device type, and basic request diagnostics, used to run and protect the Services. We use strictly necessary cookies and local storage to keep you signed in and to remember Cabinet and History on that device.
      </p>
      <p>
        We do not use third-party advertising cookies, and we do not sell personal information. You can block cookies in the browser. Sign-in and saved lists may then stop working.
      </p>

      <h2>5. How we use information, and who processes it</h2>
      <p>
        We use this information to run the scanner and your account, to read labels you submit, to keep Cabinet and History available when you are signed in, to apply a founding invite, to answer a correction or privacy request, and to enforce our Terms.
      </p>
      <p>
        <strong>Anonymous Cabinet totals.</strong> We count how many households save each product and each brand to their Cabinets. This includes adult, child, and dog Cabinets saved to an account. A household counts only once for the same product or brand, even if it saves that item in more than one Cabinet. These are anonymous totals. They do not show who saved a product. Only the Know Your Remedy admin can see these totals. A product is included only when at least 10 households have saved it. Cabinets kept only on a signed-out device are not counted.
      </p>
      <p>
        We use these totals only to improve the app and decide which Deal$ to look for, including which brands to contact about featured Deal$. We never sell or share these totals or anything about what&apos;s in your Cabinet. We will update this Privacy Policy before that ever changes.
      </p>
      <p>
        Any sponsored or affiliate Deal$ is labeled to show that it is sponsored or that we may earn a commission. Payment or a commission never changes a product&apos;s grade.
      </p>
      <p>
        The processors that actually handle personal information are:
      </p>
      <ul>
        <li><strong>Supabase</strong> &mdash; account authentication, the database (with row-level security so a signed-in person reads and writes their own Cabinet and History), and private storage for review-inbox photos</li>
        <li><strong>Vercel</strong> &mdash; web hosting and the logs that come with hosting</li>
        <li><strong>xAI</strong> and <strong>OpenAI</strong> &mdash; reading label text from Instant Grade photos, with OpenAI only as the fallback</li>
        <li><strong>Apple App Store</strong> and <strong>Google Play</strong> &mdash; only if you later subscribe in a native app. They bill and manage that subscription under their own policies. This website does not charge a card during the soft launch</li>
      </ul>
      <p>
        Account email, such as a sign-in code, is sent through Supabase Auth. If you choose to sign in with Apple or Google, we use the name and email those services send us only to run your account. We do not share that name or email for ads. We do not sell or share your personal information for cross-context behavioral advertising. We may disclose information if the law, a subpoena, or a court requires it, or if we reasonably believe disclosure is needed to protect the rights, safety, or security of Know Your Remedy, our users, or the public. If we sell or transfer the Services, account information may transfer with them, and we will post a notice on the site.
      </p>

      <h2>6. Children</h2>
      <p>
        The Services are for adults 18 and older. They are not directed to children under 13, and we do not knowingly let a child under 13 create an account. A parent or guardian may add a child Cabinet as a household note on their own adult account. That Cabinet is not a child login. New child Cabinets collect only a first name or nickname and an optional birth month and year, not an exact date of birth or a weight. Those notes are never sent to Instant Grade AI, never used for ads, and can be deleted anytime with one tap. If you believe a child has an account, email <a href="mailto:hello@knowyourremedy.com">hello@knowyourremedy.com</a> and we will delete it.
      </p>

      <h2>7. Security and retention</h2>
      <p>
        Pages are served over HTTPS. Passwords are hashed by Supabase Auth. Row-level security limits Cabinet and History rows to the signed-in account that owns them. Review-inbox photos sit in private storage that is not a public catalog.
      </p>
      <p>
        A front-of-package photo you submit with a scan may, after review, be shown publicly as that product&rsquo;s image. Photos that show people are not used.
      </p>
      <p>
        We keep account information while the account is open. If you email <a href="mailto:hello@knowyourremedy.com">hello@knowyourremedy.com</a> and ask us to delete the account, we delete the personal information we hold for it within 30 days, except for records we must keep to comply with law, resolve a dispute, or prevent fraud. Local Cabinet and History on a signed-out browser stay on that device until you clear site data. No method of storage or transmission is perfectly secure.
      </p>

      <h2>8. Your privacy rights</h2>
      <p>
        Depending on where you live, including under the California Consumer Privacy Act and California Privacy Rights Act, and under similar laws in other U.S. states, you may have the right to know and access the personal information we hold, to correct it, to delete it, to receive a portable copy, and not to be discriminated against for exercising those rights. We do not sell personal information and we do not share it for cross-context behavioral advertising, so there is no sale or share to opt out of.
      </p>
      <p>
        Email <a href="mailto:hello@knowyourremedy.com">hello@knowyourremedy.com</a> to exercise a request. We may need to confirm that the request comes from the account holder. You may use an authorized agent where your state allows it, with proof of authorization. If we deny a request, you may appeal by replying to that email.
      </p>

      <h2>9. Changes and contact</h2>
      <p>
        We may update this Policy. The &ldquo;Last updated&rdquo; date shows the latest revision. If a change is material, we will post the new Policy and, when we have your email, send a notice. Continued use after the update means you accept the revised Policy.
      </p>
      <p>
        Privacy questions and deletion requests: <a href="mailto:hello@knowyourremedy.com">hello@knowyourremedy.com</a>.
      </p>

    </LegalPageLayout>
    </AppShell>
  )
}
