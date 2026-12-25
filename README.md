# North Bay Leak Locators website

One page (`index.html`) plus the chat and photo box (`lead.js`). No build step.

Before it goes live:
- Fill in the phone, email and hours (marked in yellow on the page), and point the Call and Text buttons at the number.
- Confirm which lines he can locate, and the cities.
- Set `LIVE_URL` in `lead.js` to the service that emails the messages. Until then the chat and photo box send nothing.
- Save the photos into the site instead of loading them from Wikimedia Commons. Keep the photo credits.
- Remove the `noindex` line near the top of `index.html`.
