# PantryPal website

The online store for PantryPal, a Virtual Enterprise firm at Saint Joseph High School in Metuchen, New Jersey. It's live at https://pantrypalvei.netlify.app/

It's one page of plain HTML, CSS and JavaScript. There is nothing to install or build.

## See it on your computer

Double-click `index.html` to open it in Chrome, Edge, Firefox or Safari. Previews inside code editors often block scripts, so the pantry, the app and the cart can look dead there even though they work.

## Put it online

1. Sign in to Netlify and open the PantryPal project.
2. Go to **Deploys** and scroll to the bottom of the page.
3. Drag this whole folder onto the drop area there. Drag the folder itself, not a zip file.

The address stays the same.

### Get messages and poll answers through Netlify

Until this is switched on, the contact form opens the visitor's own email app and the poll only shows a reply.

1. In Netlify, open **Forms** and choose **Enable form detection**.
2. Put the site online again, as above. The contact form's button now says "Send message".
3. Set up an email notification for new submissions, so messages don't sit unread.

## Check these against the VE Store Manager

- **Prices.** Buyers pay in the VE portal, so each price in `js/store-data.js` has to match the Store Manager to the cent.
- **Shipping.** The site says shipping is free on every kit. The portal works out shipping by itself, so set it to $0 there.
- **Buy Button links.** Checkout uses the link of each kit. If you delete a product in the Store Manager and make it again, copy its new link to `veBuyButton`.
- **The link after a successful checkout.** Use `https://pantrypalvei.netlify.app/thank-you`. The older one, `https://pantrypalvei.netlify.app/#order`, works too.

## Change things

Everything about products and policies is in [`js/store-data.js`](js/store-data.js).

| What | Where | What happens |
| --- | --- | --- |
| Prices | `price` on each product | The shop, cart, checkout and receipt pick it up. Then search `index.html` and the kit summaries for the old number and change those too. That copy is what shows before scripts load, in search results and in link previews. |
| Buy Button links | `veBuyButton` on each product | Checkout moves the cart to the VE portal through them |
| Free months of PantryPal+ | `freeMonths` on `plus` | The shop, cart and receipt update. A few sentences in `index.html` say 6 months and have to be changed by hand. |
| Return window | `returnWindowDays` | Shows in the questions about returns. "30-day returns" near the top and the "Shipping and returns" note are changed by hand. |
| Warranty | `warrantyYears` | Adds a question about the warranty |
| Who a kit is for | `bestFor` | Shows in "Compare the kits" |
| Awards | `index.html`, search for "Circles of Excellence" | Three places: under the opening, in About, and in the search data at the top of the file. The ranking changes during the year, so check it at the end of each period. |
| Instagram pictures | `assets/img/follow-1.webp` to `follow-4.webp` | The four squares in Contact. Any square pictures work. |
| Customer reviews | `reviews` | The reviews section appears. Add only reviews real customers wrote. |

Pictures and fonts stay in a visitor's browser for up to a week. If you replace a picture, give the new file a new name so everybody sees it right away.

## Where things are

| Folder or file | Contents |
| --- | --- |
| `index.html` | The whole page, top to bottom in the order you scroll |
| `css/` | `base.css` has the colors, type, buttons, header, footer and cart. `opening.css` is the pantry at the top, `story.css` the scrolling shelf, and `app.css` the phone and everything on its screen. `shop.css`, `sections.css` and `checkout.css` match their parts of the page. |
| `js/` | `store-data.js` is the settings. `opening.js` lights the pantry, `story.js` plays the scrolling shelf, `keeps.js` is "How long does it keep once it's open?", and `ar.js` is "See it on your shelf". `shop.js` is the kit chooser and the bar that follows along with the chosen kit, and `cart.js` the cart. `pay.js` moves the cart to the VE portal and `checkout.js` does the rest of checkout and the receipt. `contact.js` and `poll.js` do what they say. `site.js` has the menu and smaller things. `app-screens.js` draws the app, and `app.js` makes it work. |
| `assets/img`, `assets/video` | Still pictures and the film |
| `assets/story`, `assets/shelf` | The pictures behind the scrolling shelf, and the same shelf at every fill level |
| `assets/spin` | Each kit from 21 angles, for "Drag to look around" |
| `assets/ar` | A liner at its real size for phone cameras, and the code that leads there |
| `assets/app` | Photos of the food and meals in the app |
| `assets/brand`, `assets/fonts` | Logos, icons and fonts |
| `thank-you.html` | Leads to the receipt after paying |
| `404.html` | Shows for addresses that don't exist |
| `_headers`, `robots.txt`, `sitemap.xml` | Read by Netlify and by search engines |

Every link in the menu and footer goes to a part of the page, like `#shop` or `#faq`. To link straight to one from somewhere else, add it to the address: `https://pantrypalvei.netlify.app/#shop`.

## How paying works

The cart is saved only in the visitor's own browser. At checkout, one press opens the VE portal in a second tab and puts the same kits in the cart there, one Buy Button link at a time. The buyer pays on the portal. When the portal sends them back, the page shows their receipt and empties the cart. If the browser blocks the second tab, checkout lists each kit's link instead.

People without a VE account can place a demo order. It shows a receipt marked as a demo and sends nothing anywhere.

The site never asks for a card number.

## How the app demo works

The phone on the site is a working model with a made-up pantry. It has a pantry, a grocery list, recipes and a weekly plan, and people can use all of them. Food, recipes and dates are at the top of `js/app-screens.js`. Nothing in it is saved, and it doesn't talk to a real shelf.

## Credits and sources

The products, pictures, film and music were made for this site. They show the concept, not a finished product. Claude, an AI assistant made by Anthropic, helped write the code and the words, and made the pictures and the film.

- Fonts: Poppins and Inter (see `assets/fonts/LICENSE.txt`)
- Cost of food waste: [EPA, Estimating the Cost of Food Waste to American Consumers](https://www.epa.gov/land-research/estimating-cost-food-waste-american-consumers)
- How long food keeps: [North Dakota State University Extension, Food Storage Guide Answers the Question](https://www.ndsu.edu/agriculture/extension/publications/food-storage-guide-answers-question)
- Competition result: [Virtual Enterprises International, competition results](https://veinternational.org/competition-results/)
- Gold ranking, period 2 (November 2026): [Virtual Enterprises International, Circles of Excellence](https://veinternational.org/circles-of-excellence/)
