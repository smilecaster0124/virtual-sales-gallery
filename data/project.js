/*
 * PROJECT DATA — edit this file to rebrand the gallery for a new developer.
 * Everything on the site (names, prices, availability, plots, rooms, landmarks)
 * is read from here. Status values: "available" | "hold" | "sold".
 * All figures below are illustrative for the concept demo.
 */
window.PROJECT = {
  name: "Aurelia",
  fullName: "Aurelia Residences",
  developer: "Aurelia Developers (concept)",
  tagline: "Sell before the first shovel.",
  location: "Sector 00, Gurugram",
  rera: "RERA No. XXXX/XXXX (placeholder)",
  possession: "Dec 2029",
  landArea: "4.2 acres",
  whatsapp: "910000000000", // country code + number, no "+"
  priceNote: "Indicative all-inclusive price, excluding stamp duty and registration.",

  floors: 24,                 // residential floors
  penthouseFloors: [23, 24],  // floors that use the penthouse layout

  // Unit types. "rooms" lists the 360° rooms a buyer can step into for this type.
  types: {
    T2:  { name: "2 BHK", label: "Type T2", bhk: 2, baths: 2, balconies: 1, carpet: 1010, superArea: 1350, basePrice: 2.15, rooms: ["living", "kitchen", "bedroom"] },
    T3:  { name: "3 BHK", label: "Type T3", bhk: 3, baths: 3, balconies: 2, carpet: 1560, superArea: 2050, basePrice: 3.25, rooms: ["living", "kitchen", "bedroom"] },
    T3S: { name: "3 BHK + Study", label: "Type T3S", bhk: 3, baths: 3, balconies: 2, carpet: 1890, superArea: 2450, basePrice: 3.90, rooms: ["living", "kitchen", "bedroom"] },
    PH:  { name: "4 BHK Sky Penthouse", label: "Type PH", bhk: 4, baths: 5, balconies: 1, carpet: 3650, superArea: 4800, basePrice: 8.60, rooms: ["terrace", "living", "kitchen", "bedroom"] },
  },

  // Unit positions on a standard floor (key plan quadrants) and on penthouse floors.
  standardStack: [
    { no: "01", type: "T3",  facing: "North-East", view: "Central lawn" },
    { no: "02", type: "T2",  facing: "North-West", view: "Clubhouse & pool" },
    { no: "03", type: "T3S", facing: "South-West", view: "City skyline" },
    { no: "04", type: "T3",  facing: "South-East", view: "Golf course" },
  ],
  penthouseStack: [
    { no: "01", type: "PH", facing: "North-East", view: "Panoramic, 270°" },
    { no: "02", type: "PH", facing: "South-West", view: "Panoramic, 270°" },
  ],

  // Optional manual overrides: "floor-unit": status
  overrides: { "19-03": "available", "24-01": "hold", "23-02": "available" },

  // 360° rooms. Panoramas live in assets/pano/. yaw/pitch are in radians.
  rooms: {
    living:  { title: "Living & dining", file: "assets/pano/living.jpg",  thumb: "assets/pano/living-thumb.jpg",  yaw: -0.75,
      hotspots: [
        { go: "kitchen", label: "Kitchen", yaw: -1.3, pitch: -0.08 },
        { go: "bedroom", label: "Master bedroom", yaw: 2.55, pitch: -0.05 },
        { info: "Floor-to-ceiling glazing · 3.15 m ceiling height", yaw: 0.05, pitch: 0.22 },
        { info: "Engineered oak flooring throughout", yaw: 0.9, pitch: -0.55 },
        { info: "Fluted walnut media wall", yaw: 1.35, pitch: 0.05 },
      ] },
    kitchen: { title: "Kitchen & breakfast nook", file: "assets/pano/kitchen.jpg", thumb: "assets/pano/kitchen-thumb.jpg", yaw: -1.2,
      hotspots: [
        { go: "living", label: "Living room", yaw: -0.55, pitch: -0.05 },
        { info: "2.7 m quartz island with waterfall edges", yaw: -2.3, pitch: -0.35 },
        { info: "Built-in hob, chimney and full-height storage", yaw: 1.75, pitch: 0.05 },
      ] },
    bedroom: { title: "Master bedroom", file: "assets/pano/bedroom.jpg", thumb: "assets/pano/bedroom-thumb.jpg", yaw: -2.45,
      hotspots: [
        { go: "living", label: "Living room", yaw: -1.2, pitch: -0.05 },
        { info: "Full-height wardrobe wall", yaw: -1.75, pitch: 0.05 },
        { info: "Corner window with skyline view", yaw: 0.0, pitch: 0.15 },
      ] },
    terrace: { title: "Sky terrace (penthouse)", file: "assets/pano/terrace.jpg", thumb: "assets/pano/terrace-thumb.jpg", yaw: 0.0,
      hotspots: [
        { go: "living", label: "Living room", yaw: 0.6, pitch: -0.05 },
        { info: "Private infinity pool, 6.4 m", yaw: -0.55, pitch: -0.2 },
        { info: "Pergola lounge with fire bowl", yaw: 1.2, pitch: -0.15 },
      ] },
  },

  // Masterplan plots (Phase 3 villa plots). size in sq yd, price in ₹ Cr.
  plots: [
    ["P01", 300, "available"], ["P02", 300, "sold"], ["P03", 300, "sold"], ["P04", 350, "available"], ["P05", 350, "hold"], ["P06", 400, "sold"],
    ["P07", 300, "available"], ["P08", 300, "available"], ["P09", 300, "sold"], ["P10", 350, "sold"], ["P11", 350, "available"], ["P12", 400, "available"],
    ["P13", 250, "sold"], ["P14", 250, "available"], ["P15", 250, "hold"], ["P16", 300, "available"], ["P17", 300, "sold"], ["P18", 400, "available"],
  ].map(([id, size, status], i) => ({ id, size, status, price: +(size * 0.0125 + (i % 6 === 5 ? 0.6 : 0)).toFixed(2), facing: i < 6 ? "Park facing" : i < 12 ? "East facing" : "Corner / road facing" })),

  amenities: [
    "Clubhouse with co-working lounge", "Temperature-controlled pool", "Central lawn & amphitheatre", "Kids' play court",
    "Jogging & cycling loop", "Gym, spa & yoga deck", "EV charging at every bay", "Three-tier security",
  ],

  // Location: x/y are positions on the 1000x620 map (project pin sits at 500,310).
  landmarks: [
    { name: "Expressway access", time: "2 min", x: 420, y: 250 },
    { name: "Metro station (proposed)", time: "6 min", x: 610, y: 220 },
    { name: "International school", time: "5 min", x: 590, y: 400 },
    { name: "Multi-speciality hospital", time: "8 min", x: 340, y: 420 },
    { name: "Golf course", time: "10 min", x: 720, y: 470 },
    { name: "Business district", time: "22 min", x: 820, y: 130 },
    { name: "International airport", time: "18 min", x: 170, y: 120 },
    { name: "Shopping & dining", time: "7 min", x: 250, y: 300 },
  ],

  specs: [
    ["Structure", "RCC framed, seismic zone IV compliant"],
    ["Floors", "Engineered oak in living & bedrooms; Italian marble foyer"],
    ["Kitchen", "Modular kitchen, quartz counters, hob & chimney"],
    ["Windows", "Double-glazed, floor-to-ceiling, thermally broken frames"],
    ["Bathrooms", "Wall-hung fixtures, rain showers, premium CP fittings"],
    ["Smart home", "App-controlled lighting, AC and video door phone"],
  ],
};
