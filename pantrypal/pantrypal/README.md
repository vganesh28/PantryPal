# PantryPal website

The online store for PantryPal, a Virtual Enterprise firm at Saint Joseph High School in Metuchen, New Jersey.

It's one page of plain HTML, CSS and JavaScript. There is nothing to install or build.

## See it on your computer

Double-click `index.html` to open it in Chrome, Edge, Firefox or Safari. Previews inside code editors often block scripts, so the scrolling shelf, the app and the cart can look dead there even though they work.

## Put it on GitHub Pages

Three versions are online. Each has its own folder and address, and its own cart.

| Version | Folder | Address |
| --- | --- | --- |
| This store | `pantrypal/pantrypal/` | `https://vganesh28.github.io/PantryPal/pantrypal/pantrypal/` |
| The 3D pantry | `pantrypal/` | `https://vganesh28.github.io/PantryPal/pantrypal/` |
| The original | the top level | `https://vganesh28.github.io/PantryPal/` |

Commit your changes and push them to `main`, and the page updates in about a minute.

To make this the main site one day, copy everything in this folder to the top level of the repository. **That replaces the current `index.html`,** so keep a copy of it. Then change `PantryPal/pantrypal/pantrypal/` to `PantryPal/` near the top of the new `index.html`. Those two lines set the picture and link people see when the site is shared.

## Fill these in

Everything about products and policies is in [`js/store-data.js`](js/store-data.js).

| What | Where | What happens |
| --- | --- | --- |
| VE Buy Button links | `veBuyButton` on each product | The receipt gets a button per product that opens the VE portal to pay. **Until these are set, orders stay in the shopper's browser and don't reach the firm.** |
| Return window | `returnWindowDays` | Shows in the questions about returns |
| Warranty | `warrantyYears` | Adds a question about the warranty |
| Customer reviews | `reviews` | The reviews section appears. Add only reviews real customers wrote. |
| Shipping and tax | `shipping`, `taxRate` | The cart, checkout and receipt all update. Sentences that say shipping is free have to be reworded by hand. |

**To change a price,** edit it in `store-data.js`. The shop, the cart and the receipt pick it up. Then search `index.html` and the kit summaries for the old number and update those too. That copy is what shows before scripts load, in search results and in link previews.

## Where things are

| Folder | Contents |
| --- | --- |
| `index.html` | The whole page, top to bottom in the order you scroll |
| `css/` | `base.css` has the colors, type, buttons, header, footer and cart. `story.css` is the opening and the scrolling shelf. `app.css` is the phone and everything on its screen. `shop.css`, `sections.css` and `checkout.css` match their parts of the page. |
| `js/` | `store-data.js` is the settings. `cart.js`, `checkout.js` and `contact.js` do what they say. `shop.js` is the kit chooser, `story.js` the scrolling shelf, and `site.js` the menu and smaller things. `app-screens.js` draws the app, and `app.js` makes it work. |
| `assets/app` | Photos of the food and meals in the app. `food.webp` is one sheet with every jar at every level. |
| `assets/story`, `assets/shelf` | The pictures behind the scrolling shelf, and the same shelf at every fill level |
| `assets/spin` | Each kit from 21 angles, for "Drag to look around" |
| `assets/img`, `assets/video` | Still pictures and the film |
| `assets/brand`, `assets/fonts` | Logos, icons and fonts |

Every link in the menu and footer goes to a part of the page, like `#shop` or `#faq`. To link straight to one from somewhere else, add it to the address: `https://vganesh28.github.io/PantryPal/pantrypal/pantrypal/#shop`.

## How the scrolling shelf works

The shelf is a row of 110 pictures. Scrolling moves through them, the way a flip book works, and the app changes along with them. At the end the jars can be tapped, and each one switches to a picture with less in it. Phones get smaller pictures. If someone asks their device for less motion, the steps show as a plain list instead.

## How the app demo works

The phone on the site is a working model with a made-up pantry. It has a pantry, a grocery list, recipes and a weekly plan, and people can use all of them. The same code draws the phone beside the shelf, the row of three screens under it, the one next to PantryPal+ and the one in the film, so a change shows up everywhere on the page.

- **Food, recipes and dates** are at the top of `js/app-screens.js`. `LOW` and `SOON` there set when an item joins the grocery list and when the light turns amber.
- **Colors and sizes** are at the top of `css/app.css`. Screens are drawn for a phone 320 pixels wide and scaled to fit.
- On small windows, where a whole phone doesn't fit, the app becomes a card and its lists slide sideways.

It isn't the real app: nothing is saved, and it doesn't talk to a shelf. When you build that one, these screens can be the design to work from.

## How ordering works

The cart, checkout details and receipt are saved only in the visitor's own browser. The site never asks for a card number, and nothing is sent to a server. The contact form opens the visitor's email app.

## Credits

The products, pictures, film and music were made for this site. They show the concept, not a finished product. Fonts are Poppins and Inter (see `assets/fonts/LICENSE.txt`). The food waste figure is from the [EPA](https://www.epa.gov/land-research/estimating-cost-food-waste-american-consumers).
