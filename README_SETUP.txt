# PURGABHA HOUSE RJ 18 — December update

## Included files
- `index.html` — visitor form note, owner discount preview, updated availability FAQ.
- `styles.css` — subtle product/photo/card animations and sold-out size styling.
- `app.js` — removes EmailJS and Firestore visitor logging; sends visitor form details to Google Apps Script; hides stock quantities from customers while preserving owner inventory and size-wise stock checks.
- `Code.gs` — Google Apps Script email endpoint. It sends an email to the store owner and does not save visitor data to a Sheet or database.

## One-time email setup (required before publishing)
1. Sign in to the Google account that should send the visitor emails.
2. Open https://script.google.com and create a **New project**.
3. Replace the starter code with the contents of `Code.gs` from this ZIP.
4. Save the project.
5. Choose **Deploy → New deployment**.
6. Select **Web app** as the deployment type.
7. Set **Execute as: Me** and **Who has access: Anyone**. This is needed so the public website form can submit. Do not add passwords or private keys to `app.js`.
8. Click **Deploy**, complete Google's authorization prompts, and copy the Web App URL ending in `/exec`.
9. In `app.js`, find `VISITOR_EMAIL_ENDPOINT` and replace `PASTE_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE` with that URL. Keep the URL inside quotation marks.
10. Commit the updated `app.js` to GitHub Pages.
11. Test the visitor form once and check the inbox/spam folder of `support.purgabha.rj18@gmail.com`.

The Apps Script uses Google's MailApp service and its sending quotas. Email delivery is subject to Google's quotas and spam controls. The website uses a no-CORS request, so the page cannot confirm inbox delivery; verify the test email in Gmail.

## Visitor data handling
- The website no longer writes visitor names to Firestore.
- It no longer uses EmailJS.
- The visitor's name is not saved in localStorage. A temporary session flag only prevents repeated prompts in the same browser tab session.
- Apps Script sends the name, website URL and server-generated India date/time by email; it does not write the data to Sheets or a database.
- Google may process service requests and execution metadata under its own policies.

## Stock display
- Size-wise quantities remain visible in the owner dashboard only.
- Customers see size labels only. A size with zero stock is disabled and crossed out.
- Cart and checkout still validate against the selected size's actual stock.

## Motion
Product cards lift slightly on hover, product/collection photos zoom subtly, and cards/images use short entrance transitions. Reduced-motion preferences are respected.

## Important
Keep the existing Firebase rules that restrict product/settings writes to the owner. Do not make Firestore public-write to enable visitor emails.
