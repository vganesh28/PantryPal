# PantryPal website

The online store for PantryPal, a Virtual Enterprise firm at Saint Joseph High School in Metuchen, New Jersey.

It's plain HTML, CSS and JavaScript. There is nothing to install or build.

## See it on your computer

Double-click `index.html` to open it in Chrome, Edge, Firefox or Safari. Previews inside code editors often block scripts, so the 3D pantry, the app and the cart can look dead there even though they work.

## Put it on GitHub Pages

This folder sits beside the current site and doesn't touch it. Commit and push the `pantrypal` folder, and this version appears at `https://vganesh28.github.io/PantryPal/pantrypal/`. The current site keeps its own address.

To make this the main site one day, copy everything in this folder to the top level of the repository. **That replaces the current `index.html`,** so keep a copy of it. Then search the HTML files for `PantryPal/pantrypal/` and change it to `PantryPal/`. Those lines set the picture and link people see when the site is shared.

## Fill these in

Everything about products and policies is in [`js/store-data.js`](js/store-data.js).

| What | Where | What happens |
| --- | --- | --- |
| VE Buy Button links | `veBuyButton` on each product | The order page gets a button per product that opens the VE portal to pay. **Until these are set, orders stay in the shopper's browser and don't reach the firm.** |
| Return window | `returnWindowDays` | Shows on the Returns page and in the FAQ |
| Warranty | `warrantyYears` | Shows on the Returns page and in the FAQ |
| Customer reviews | `reviews` | The reviews section appears on the home page. Add only reviews real customers wrote. |
| Shipping and tax | `shipping`, `taxRate` | The cart, checkout and receipt all update. Sentences that say shipping is free have to be reworded by hand. |

**To change a price,** edit it in `store-data.js`. Every page, the cart and the receipt pick it up. Then search the HTML files and the kit summaries for the old number and update those too. That copy is what shows before scripts load, in search results and in link previews.

## Where things are

| Folder | Contents |
| --- | --- |
| `*.html` | One file per page |
| `css/` | `base.css` is on every page (colors, type, buttons, header, footer, cart). `shared.css` has the app screen, film player and 3D rooms. The rest match their pages. |
| `js/` | `store-data.js`, `cart.js` and `site.js` are on every page. The rest match their pages. |
| `js/3d/` | The 3D pantry (see below) |
| `assets/img`, `assets/video` | Still pictures and the 30-second film, made with the same 3D pantry |
| `assets/brand`, `assets/fonts` | Logos, icons and fonts |

The header and footer are repeated in every HTML file, so make a change to them in all of them. That includes the school year in the disclaimer.

## How the 3D pantry works

The groceries, shelves and liners are real 3D objects made in code, so there are no model files to download. One picture is drawn behind the whole page, and sections that show it have no background of their own.

- `start.js` turns it on and `stage.js` draws it: the light, the shadows and the camera.
- `groceries.js` makes every jar, can and box and their labels. `parts.js` makes the hub, battery, door sensor, light strip, cable and box.
- `cabinet.js` builds a cabinet for any element with `data-bay`. The notes at the top of the file explain what can go on its shelves.
- The rest are one scene each: `opening`, `shelf`, `pile`, `doors`, `kits`, `cubbies` and `night` on the home page, `viewer` and `fit` on the shop page, `inside` and `steps` on How it works, and `team` on About us.

If a visitor's device can't run 3D, the page shows still pictures and everything else works the same. If they ask their device for less motion, things stay in place instead of falling and flying.

## How the order flow works

The cart, checkout details and receipt are saved only in the visitor's own browser. The site never asks for a card number, and nothing is sent to a server. The contact form opens the visitor's email app.

## Credits

The 3D models, pictures, film and sound were made for this site. They show the concept, not a finished product. Fonts are Poppins and Inter (see `assets/fonts/LICENSE.txt`). The 3D runs on three.js, and the falling groceries use matter-js (see `js/3d/LICENSES.txt`). The food waste figure is from the [EPA](https://www.epa.gov/land-research/estimating-cost-food-waste-american-consumers).
