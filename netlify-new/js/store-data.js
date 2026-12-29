/* PantryPal store data
   The one place to change prices, kit contents, reviews and store settings.
   The whole page reads from here, so the shop, cart and receipt always match. */

window.PantryPal = {
  settings: {
    schoolYear: "2026-2027",
    email: "pantrypalvei@gmail.com",
    instagram: "https://www.instagram.com/pantrypal.vei/",
    shipping: 0,
    taxRate: 0,

    // The cart that every veBuyButton below adds to
    veCart: "https://portal.veinternational.org/buybuttons/us0111070/cart/",

    // The questions about returns and warranty update by themselves. The "Shipping and returns" note in index.html is changed by hand.
    returnWindowDays: 30,
    warrantyYears: 1
  },

  /* Prices here have to match the ones in the VE Store Manager, because buyers pay there.
     veBuyButton: the product's Buy Button link from the Store Manager. Checkout moves the cart there through these links. */
  products: [
    {
      id: "starter",
      name: "Starter Kit",
      price: 299,
      shelves: 2,
      cameras: 1,
      clipOns: 1,
      strips: 1,
      batteries: 1,
      bestFor: "Small pantries",
      summary: "For the two shelves you reach for most. A good fit for apartments and small pantries.",
      image: "assets/img/kit-starter.webp",
      thumb: "assets/img/kit-starter-small.webp",
      veBuyButton: "https://portal.veinternational.org/buybuttons/us0111070/btn/pantrypal-starter-kit-1341215281/"
    },
    {
      id: "standard",
      name: "Standard Kit",
      price: 379,
      shelves: 3,
      cameras: 1,
      clipOns: 1,
      strips: 1,
      batteries: 1,
      bestFor: "Kitchen cabinets",
      summary: "Three liners, so you can cover one more shelf for $80 more than the Starter Kit.",
      image: "assets/img/kit-standard.webp",
      thumb: "assets/img/kit-standard-small.webp",
      veBuyButton: "https://portal.veinternational.org/buybuttons/us0111070/btn/pantrypal-standard-kit-1341215282/"
    },
    {
      id: "family",
      name: "Family Kit",
      price: 529,
      shelves: 5,
      cameras: 1,
      clipOns: 2,
      strips: 1,
      batteries: 1,
      bestFor: "Family pantries",
      summary: "A full five-shelf pantry, so the whole household shops from one list.",
      image: "assets/img/kit-family.webp",
      thumb: "assets/img/kit-family-small.webp",
      veBuyButton: "https://portal.veinternational.org/buybuttons/us0111070/btn/pantrypal-family-kit-1341215283/"
    },
    {
      id: "walkin",
      name: "Walk-In Kit",
      price: 799,
      shelves: 8,
      cameras: 1,
      clipOns: 3,
      strips: 2,
      batteries: 2,
      bestFor: "Walk-in pantries",
      summary: "Eight liners and three clip-on cameras for a walk-in pantry, with a second light strip and battery pack.",
      image: "assets/img/kit-walkin.webp",
      thumb: "assets/img/kit-walkin-small.webp",
      veBuyButton: "https://portal.veinternational.org/buybuttons/us0111070/btn/pantrypal-walk-in-kit-1341215284/"
    },
    {
      id: "plus",
      name: "PantryPal+",
      price: 4.99,
      monthly: true,
      freeMonths: 6, // free at first, then the price above each month. 0 means no free months
      summary: "Meal plans for the week and one shared pantry for everyone at home. Optional, and you can cancel anytime.",
      image: "assets/brand/mark.svg",
      thumb: "assets/brand/mark.svg",
      veBuyButton: ""
    }
  ],

  /* Customer reviews. The reviews section stays hidden until there is at least one.
     Only add reviews that real customers wrote, for example:
     { name: "First name, firm", kit: "Starter Kit", stars: 5, text: "What they said." } */
  reviews: []
};
