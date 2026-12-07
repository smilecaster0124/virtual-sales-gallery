/*
 * PROJECT DATA: edit this file to rebrand the gallery for a new developer.
 * Names, prices, availability, rooms, photos and landmarks are all read from here.
 * Status values: "available" | "hold" | "sold". All figures are illustrative (concept demo).
 */
window.PROJECT = {
  name: "Aurelia",
  fullName: "Aurelia Residences",
  location: "Seafront, Mumbai",
  rera: "RERA No. P0000000000 (placeholder)",
  possession: "2030",
  landArea: "3.1",
  whatsapp: "910000000000",
  priceNote: "Indicative all-inclusive price, excluding stamp duty and registration.",

  floors: 38,
  penthouseFloors: [37, 38],

  types: {
    T2:  { name: "2 BHK", label: "Type T2", bhk: 2, baths: 2, carpet: 1080, basePrice: 3.95, rooms: ["living", "bedroom", "bath", "balcony"] },
    T3:  { name: "3 BHK", label: "Type T3", bhk: 3, baths: 3, carpet: 1640, basePrice: 6.40, rooms: ["living", "bedroom", "bath", "balcony"] },
    T3S: { name: "3 BHK + Study", label: "Type T3S", bhk: 3, baths: 3, carpet: 1960, basePrice: 7.90, rooms: ["living", "bedroom", "bath", "balcony"] },
    PH:  { name: "4 BHK Sky Penthouse", label: "Type PH", bhk: 4, baths: 5, carpet: 4100, basePrice: 18.50, rooms: ["terrace", "living", "bedroom", "bath", "balcony"] },
  },
  standardStack: [
    { no: "01", type: "T3",  facing: "Sea-facing (West)", view: "Arabian Sea" },
    { no: "02", type: "T2",  facing: "North", view: "City skyline" },
    { no: "03", type: "T3S", facing: "Sea-facing (South-West)", view: "Sea & sunset" },
    { no: "04", type: "T3",  facing: "East", view: "Garden & city" },
  ],
  penthouseStack: [
    { no: "01", type: "PH", facing: "Sea-facing, 270°", view: "Panoramic sea & city" },
    { no: "02", type: "PH", facing: "City-facing, 270°", view: "Panoramic city" },
  ],
  overrides: { "27-03": "available", "38-01": "hold", "37-02": "available" },

  // Sky presets for the 3D scene (u/v = where the sun sits in the sky photo).
  skies: {
    sunset:   { label: "Sunset",    jpg: "assets/sky/sunset.jpg",   hdr: "assets/sky/sunset.hdr",   sunU: 0.565, sunV: 0.412 },
    day:      { label: "Day",       jpg: "assets/sky/day.jpg",      hdr: "assets/sky/day.hdr",      sunU: 0.702, sunV: 0.418 },
    bluehour: { label: "Blue hour", jpg: "assets/sky/bluehour.jpg", hdr: "assets/sky/bluehour.hdr", sunU: 0.643, sunV: 0.455 },
  },

  // 360° rooms: real photographed panoramas (Poly Haven, CC0). yaw/pitch in radians.
  rooms: {
    living:  { group: "Residence", title: "Living & dining", file: "assets/pano/living.jpg", thumb: "assets/photos/living-thumb.jpg", yaw: 4.1,
      hotspots: [ { go: "balcony", label: "Balcony", yaw: 0.0, pitch: -0.1 }, { go: "bedroom", label: "Master bedroom", yaw: 2.55, pitch: -0.08 },
                  { info: "Double-height windows with a garden view", yaw: 4.75, pitch: 0.1 } ] },
    bedroom: { group: "Residence", title: "Master bedroom", file: "assets/pano/bedroom.jpg", thumb: "assets/photos/bedroom-thumb.jpg", yaw: 1.66,
      hotspots: [ { go: "bath", label: "En-suite bath", yaw: 3.14, pitch: -0.08 }, { go: "living", label: "Living room", yaw: 4.55, pitch: -0.08 },
                  { info: "Cove lighting and full-height drapes", yaw: 0.2, pitch: 0.25 } ] },
    bath:    { group: "Residence", title: "En-suite bathroom", file: "assets/pano/bath.jpg", thumb: "assets/photos/bath-thumb.jpg", yaw: 3.14,
      hotspots: [ { go: "bedroom", label: "Bedroom", yaw: 1.57, pitch: -0.08 }, { info: "Walk-in rain shower, large-format tiles", yaw: 4.2, pitch: 0.05 } ] },
    balcony: { group: "Residence", title: "Sea-view balcony", file: "assets/pano/balcony.jpg", thumb: "assets/photos/balcony-thumb.jpg", yaw: 1.95,
      hotspots: [ { go: "living", label: "Living room", yaw: 4.7, pitch: -0.08 }, { info: "Uninterrupted sea view", yaw: 1.7, pitch: -0.05 } ] },
    terrace: { group: "Residence", title: "Penthouse sky terrace", file: "assets/pano/terrace.jpg", thumb: "assets/photos/terrace-thumb.jpg", yaw: 2.3,
      hotspots: [ { go: "living", label: "Living room", yaw: 4.7, pitch: -0.08 }, { info: "Frameless glass balustrade, 270° view", yaw: 2.0, pitch: -0.12 } ] },
    plaza:   { group: "Amenities", title: "Arrival plaza", file: "assets/pano/plaza.jpg", thumb: "assets/photos/plaza-thumb.jpg", yaw: 0.15,
      hotspots: [ { go: "lobby", label: "Enter the lobby", yaw: 1.6, pitch: -0.05 }, { info: "Reflecting pool along the drop-off", yaw: 0.2, pitch: -0.25 } ] },
    lobby:   { group: "Amenities", title: "Lobby at night", file: "assets/pano/lobby.jpg", thumb: "assets/photos/lobby-thumb.jpg", yaw: 0.0,
      hotspots: [ { go: "plaza", label: "Back to the plaza", yaw: 3.1, pitch: -0.05 } ] },
    pool:    { group: "Amenities", title: "Garden pool", file: "assets/pano/pool.jpg", thumb: "assets/photos/pool-thumb.jpg", yaw: 1.57,
      hotspots: [ { info: "Tropical landscaped pool deck", yaw: 1.57, pitch: 0.05 } ] },
  },

  gallery: [
    { photo: "assets/photos/plaza.jpg",   title: "Arrival plaza",  text: "A reflecting pool and a glass pavilion lead you home." },
    { photo: "assets/photos/lobby.jpg",   title: "The lobby",      text: "A triple-height glass atrium, lit like a gallery." },
    { photo: "assets/photos/terrace.jpg", title: "Sky terrace",    text: "Frameless glass, the city below and the sea beyond." },
    { photo: "assets/photos/living.jpg",  title: "Living spaces",  text: "Open-plan living and dining with garden light." },
    { photo: "assets/photos/bedroom.jpg", title: "Master suite",   text: "Soft cove lighting, full-height drapes, hotel calm." },
    { photo: "assets/photos/bath.jpg",    title: "Bathrooms",      text: "Large-format stone and a walk-in rain shower." },
    { photo: "assets/photos/pool.jpg",    title: "Garden pool",    text: "A tropical pool deck in the middle of the city." },
    { photo: "assets/photos/balcony.jpg", title: "Sea-view decks", text: "Every sea-facing home gets the horizon." },
  ],

  landmarks: [
    ["Coastal road access", "3 min"], ["Metro station", "6 min"], ["International school", "8 min"], ["Business district", "15 min"],
    ["Multi-speciality hospital", "9 min"], ["Sea-link", "7 min"], ["Shopping & dining", "5 min"], ["International airport", "35 min"],
  ],
  amenities: [
    "Arrival plaza with reflecting pool", "Triple-height lobby & concierge", "Garden pool & cabanas", "Sky lounge on level 36",
    "Gym, spa & yoga deck", "Kids' club & play lawn", "EV charging at every bay", "Three-tier security",
  ],
  specs: [
    ["Structure", "RCC core with post-tensioned slabs, seismic zone III"],
    ["Façade", "Double-glazed, floor-to-ceiling curtain wall"],
    ["Floors", "Italian marble in living; engineered oak in bedrooms"],
    ["Kitchen", "Modular kitchen, quartz counters, built-in appliances"],
    ["Bathrooms", "Wall-hung fixtures, rain showers, premium fittings"],
    ["Smart home", "App-controlled lighting, AC, curtains and access"],
  ],
};
