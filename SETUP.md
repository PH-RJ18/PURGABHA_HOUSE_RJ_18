# Setup guide

## 1. Firebase Firestore rules

In Firebase Console → Firestore Database → Rules, use the rules below. These rules allow public product/settings reads, owner-only product/settings writes, and visitor log creation. Visitors cannot read visitor records.

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isOwner() {
      return request.auth != null
        && request.auth.uid == "srizTZmgrMaB6BJELcAbfWmu8pc2";
    }

    match /products/{productId} {
      allow read: if true;
      allow create, update, delete: if isOwner();
    }

    match /settings/{settingId} {
      allow read: if true;
      allow create, update, delete: if isOwner();
    }

    match /visitors/{visitorId} {
      allow create: if request.resource.data.keys().hasOnly([
        "name", "visitedAt", "visitTimeIndia", "page", "userAgent"
      ])
      && request.resource.data.name is string
      && request.resource.data.name.size() > 0
      && request.resource.data.name.size() <= 60
      && request.resource.data.page is string;
      allow read, update, delete: if isOwner();
    }
  }
}
```

These rules are a practical starter configuration, not full abuse prevention. Public visitor creation can be spammed by automated clients. For a public commercial launch, move visitor logging and email sending to a trusted backend (for example, Firebase Cloud Functions with App Check/rate limiting).

## 2. EmailJS template

The website sends the following template parameters:
- `visitor_name`
- `visit_time`
- `website_url`
- `to_email` (currently an empty optional value in `app.js`)

In EmailJS, make a template that uses those exact variable names, for example:
- Subject: `New Purgabha House website visitor`
- Body: `Visitor: {{visitor_name}} | Visit time: {{visit_time}} | Website: {{website_url}}`

Configure the template's recipient email in the EmailJS dashboard itself. If your template is configured to use `{{to_email}}`, add the store notification email to `OWNER_NOTIFICATION_EMAIL` near the top of `app.js`. Do not put an email account password, SMTP password, or private/service secret in website code.

The public key and service/template IDs are browser-side identifiers. Protect the EmailJS service with its allowed-origin/domain settings and any available rate limits. Test using your published GitHub Pages domain.

## 3. Cloudinary
The code is configured with:
- Cloud name: `kcrlny4c`
- Unsigned upload preset: `purgabha_products`

Make sure the preset is unsigned and has image uploads enabled. Unsigned presets can be used by anyone who knows the preset, so configure upload restrictions in Cloudinary where available.

## 4. Seven temporary homepage photos
In `app.js`, find `STORE_PHOTOS`. Replace `photo1` through `photo7` URLs with your chosen image URLs. All seven photos are displayed on the home page: photo1 is the hero, photo2–photo3 are collection cards, and photo4–photo7 are in the photo gallery.

## 5. Visitor behaviour
- First visit on a browser/device: visitor enters a name.
- Later visits on that same browser/device: the saved name is reused; date/time are automatically generated for each visit.
- The browser stores the name in local storage. Clearing site data makes the form appear again.
- If Firestore visitor logging is blocked by rules/network, the store still opens and shows a small status message.
- EmailJS notification failures do not prevent the visit from being logged.

## 6. Final checks
- GitHub Pages must serve the repository root `index.html`.
- Firebase Authentication Email/Password provider must be enabled.
- The owner email account must exist in Firebase Authentication and its UID must match the UID in `app.js` and Firestore rules.
- Never share Firebase service-account JSON, private keys, passwords, or OTPs.
