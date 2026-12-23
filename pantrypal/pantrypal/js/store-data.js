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

    // Fill these in once the firm decides. The questions about returns and warranty update by themselves.
    returnWindowDays: null, // for example 30
    warrantyYears: null     // for example 1
  },

  /* veBuyButton: paste the product's Buy Button link from the VE store manager.
     When it is set, the receipt sends the buyer there to pay with their VE account. */
  products: [
    {
      id: "starter",
      name: "Starter Kit",
      price: 179,
      shelves: 2,
      cameras: 1,
      strips: 1,
      batteries: 1,
      summary: "For the two shelves you reach for most. A good fit for apartments and small pantries.",
      image: "assets/img/kit-starter.webp",
      thumb: "assets/img/kit-starter-small.webp",
      veBuyButton: ""
    },
    {
      id: "standard",
      name: "Standard Kit",
      price: 199,
      shelves: 3,
      cameras: 2,
      strips: 1,
      batteries: 1,
      summary: "One more shelf and a second camera for $20 more than the Starter Kit.",
      image: "assets/img/kit-standard.webp",
      thumb: "assets/img/kit-standard-small.webp",
      veBuyButton: ""
    },
    {
      id: "family",
      name: "Family Kit",
      price: 299,
      shelves: 5,
      cameras: 3,
      strips: 1,
      batteries: 1,
      summary: "A full five-shelf pantry, so the whole household shops from one list.",
      image: "assets/img/kit-family.webp",
      thumb: "assets/img/kit-family-small.webp",
      veBuyButton: ""
    },
    {
      id: "walkin",
      name: "Walk-In Kit",
      price: 499,
      shelves: 8,
      cameras: 4,
      strips: 2,
      batteries: 2,
      summary: "Eight liners for a walk-in pantry, with a second light strip and battery pack.",
      image: "assets/img/kit-walkin.webp",
      thumb: "assets/img/kit-walkin-small.webp",
      veBuyButton: ""
    },
    {
      id: "plus",
      name: "PantryPal+",
      price: 3.99,
      monthly: true,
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
