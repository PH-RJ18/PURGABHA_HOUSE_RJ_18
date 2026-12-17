# PURGABHA HOUSE RJ 18 — website package

## Files
- `index.html` — website structure
- `styles.css` — complete responsive styling
- `app.js` — Firebase, owner dashboard, Cloudinary upload, visitor logging and EmailJS
- `SETUP.md` — setup checklist and Firestore rules

## Before publishing
1. Upload all three website files to the root of your GitHub Pages repository.
2. Confirm Firebase Authentication > Email/Password is enabled and the owner account exists.
3. Apply the Firestore rules in `SETUP.md`.
4. Confirm Cloudinary unsigned upload preset `purgabha_products` exists in cloud `kcrlny4c`.
5. Set up the EmailJS template variables exactly as described in `SETUP.md`.
6. Test the site in a private/incognito browser and test owner login.

The seven temporary homepage photo URLs are grouped near the top of `app.js` in `STORE_PHOTOS` as `photo1` through `photo7`. All seven are displayed on the home page. Replace those URLs with your own photo URLs when ready. Product images uploaded through the owner dashboard continue to use Cloudinary and do not use these seven placeholders.

Visitor name is requested once per browser/device. The name is stored in that browser's local storage and each later visit is logged automatically with an automatically generated timestamp. Clearing browser site data will cause the name form to appear again.
