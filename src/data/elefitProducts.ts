export type ProductCategory = 'strength' | 'scales' | 'essentials';

export interface EleFitProduct {
  id: string;
  shortTitle: string;
  officialTitle: string;
  category: ProductCategory;
  categoryLabel: string;
  priceDisplay: string;
  currency: 'INR';
  tagline: string;
  description: string;
  imageUrl: string;
  productUrl: string;
  featuredOnOverview: boolean;
}

export const ELEFIT_STORE_INFO = {
  storeLabel: 'in.theelefit.com',
  homepageUrl: 'https://in.theelefit.com/',
  allProductsUrl: 'https://in.theelefit.com/collections/all',
  aboutUrl: 'https://in.theelefit.com/pages/about-us',
  aiCoachUrl: 'https://in.theelefit.com/pages/ai-coach',
  contactUrl: 'https://in.theelefit.com/pages/contact-us',
  refundPolicyUrl: 'https://in.theelefit.com/policies/refund-policy',
  privacyPolicyUrl: 'https://in.theelefit.com/policies/privacy-policy',
  termsUrl: 'https://in.theelefit.com/policies/terms-of-service',
  supportEmail: 'contact@theelefit.com',
  supportPhone: '+91 78429 36003',
  returnPolicySummary: '15-day return policy on eligible unworn/unused items in original packaging.',
  brandMission:
    'The pandemic inspired us to create EleFit, a one-stop shop for fitness gear. We aim to simplify your shopping experience by offering high-quality gym equipment, outdoor gear, and solutions for all ages. Our goal is to be your trusted destination for innovative products to enhance your well-being and fitness journey — crafted through innovation, transparency, and trust while striving to minimize environmental impact through sustainable practices.',
  socials: {
    instagram: 'https://www.instagram.com/elefitstore/',
    facebook: 'https://www.facebook.com/profile.php?id=61556458930221',
    linkedin: 'https://www.linkedin.com/company/the-elefit-store/',
  },
} as const;

/**
 * 100% authentic live catalog records fetched directly from https://in.theelefit.com/.
 * Prices, descriptions, CDN images, and URLs are preserved verbatim without fabrication.
 */
export const ELEFIT_PRODUCTS: EleFitProduct[] = [
  {
    id: 'ankle-attachments-black',
    shortTitle: 'Ankle Attachments',
    officialTitle: 'Ankle Attachments BLACK– Comfort. Control. Performance.',
    category: 'strength',
    categoryLabel: 'Strength & Lifting',
    priceDisplay: 'Rs. 2,800.00',
    currency: 'INR',
    tagline: 'Vegan leather & cushioned lower-body training',
    description:
      'Upgrade your lower-body training with EleFit Ankle Attachments — crafted from high-quality vegan leather with ultra-soft internal cushioning and secure adjustable Velcro fastening.',
    imageUrl:
      'https://in.theelefit.com/cdn/shop/files/0O2A5848_a97f3e51-4ef9-4aaf-a694-17d1a8b88a52.jpg?v=1777069901',
    productUrl:
      'https://in.theelefit.com/products/ankle-attachments-black-comfort-control-performance',
    featuredOnOverview: true,
  },
  {
    id: 'lifting-straps-black',
    shortTitle: 'Lifting Straps',
    officialTitle:
      'Lifting Straps BLACK for Weightlifting, Bodybuilding, Powerlifting & Deadlifts – Extra-Long 18” Cotton Straps with Padded Neoprene Wrist Support',
    category: 'strength',
    categoryLabel: 'Strength & Lifting',
    priceDisplay: 'Rs. 2,000.00',
    currency: 'INR',
    tagline: '18" cotton straps with neoprene wrist padding',
    description:
      'Built for Heavy Lifts — Push past grip fatigue and lift heavier with EleFit Lifting Wrist Straps. Extra-long 18" cotton strap with comfortable neoprene wrist padding.',
    imageUrl:
      'https://in.theelefit.com/cdn/shop/files/Lifting_Straps_BLACK_1.png?v=1783622030',
    productUrl: 'https://in.theelefit.com/products/lifting-straps-black-for-weightlifting',
    featuredOnOverview: true,
  },
  {
    id: 'cooling-towel-1-pack',
    shortTitle: 'Cooling Towel',
    officialTitle:
      'Cooling Towel (1 Pack) – Portable, Super-Absorbent Towel for Running, Gym & Outdoor Adventures',
    category: 'essentials',
    categoryLabel: 'Recovery & Essentials',
    priceDisplay: 'Rs. 500.00',
    currency: 'INR',
    tagline: 'Water-activated, quick-drying with pouch',
    description:
      'Stay Cool Anywhere with EleFit Cooling Towels — designed for instant relief and long-lasting freshness; activates with water, ultra-absorbent, quick-drying, and compact with a handy pouch.',
    imageUrl:
      'https://in.theelefit.com/cdn/shop/files/Quickdry_cooling_towel.jpg?v=1777069946',
    productUrl: 'https://in.theelefit.com/products/gym-towels',
    featuredOnOverview: true,
  },
  {
    id: 'smart-body-fat-scale',
    shortTitle: 'Smart Body Fat Scale',
    officialTitle: 'Smart Body Fat Scale with Bright LED Display & 14 Core Metrics',
    category: 'scales',
    categoryLabel: 'Smart Scales',
    priceDisplay: 'Rs. 1,499.00',
    currency: 'INR',
    tagline: '14 core body metrics & Bluetooth app sync',
    description:
      'Simple. Smart. Accurate. Your Essential Companion for a Healthier, More Connected Lifestyle — 14 core body composition metrics, Bluetooth Fitdays App sync, and bright white LED display.',
    imageUrl:
      'https://in.theelefit.com/cdn/shop/files/2_e23aa46f-c480-473d-8d4e-deebbd122af6.png?v=1777069941',
    productUrl:
      'https://in.theelefit.com/products/the-elefitt-smart-bluetooth-body-fat-scale-with-bright-led-display-14-core-metrics',
    featuredOnOverview: true,
  },
  {
    id: 'lifting-grips-black',
    shortTitle: 'Lifting Grips',
    officialTitle: 'Lifting Grips BLACK – Built to Lift Heavy. Built to Last.',
    category: 'strength',
    categoryLabel: 'Strength & Lifting',
    priceDisplay: 'Rs. 2,600.00',
    currency: 'INR',
    tagline: 'Contoured palm grip & padded wrist support',
    description:
      'Train harder without tearing up your hands. Engineered for athletes who want maximum grip, better performance, and uncompromising comfort with contoured palm grip and padded wrist support.',
    imageUrl:
      'https://in.theelefit.com/cdn/shop/files/Lifting_Straps_BLACK.png?v=1783618196',
    productUrl: 'https://in.theelefit.com/products/lifting-grips-black',
    featuredOnOverview: false,
  },
  {
    id: 'performance-lifting-belt-black',
    shortTitle: 'Performance Lifting Belt',
    officialTitle: 'Performance Lifting Belt BLACK',
    category: 'strength',
    categoryLabel: 'Strength & Lifting',
    priceDisplay: 'Rs. 4,400.00',
    currency: 'INR',
    tagline: 'Core stability with padded interior & metal buckle',
    description:
      'Train heavier. Brace stronger. Lift smarter. Engineered to stabilize your core, reduce spinal stress, and maintain proper lifting form with soft padded interior and secure metal buckle.',
    imageUrl:
      'https://in.theelefit.com/cdn/shop/files/Performance_Lifting_Belt_BLACK.png?v=1783618398',
    productUrl: 'https://in.theelefit.com/products/performance-lifting-belt-black',
    featuredOnOverview: false,
  },
  {
    id: 'titan-duffle-bag',
    shortTitle: 'Titan Duffle Bag',
    officialTitle:
      'Titan Duffle Bag – Waterproof Gym Bag with Shoe Compartment for Fitness & Travel',
    category: 'essentials',
    categoryLabel: 'Recovery & Essentials',
    priceDisplay: 'Rs. 3,490.00',
    currency: 'INR',
    tagline: 'Waterproof gym bag with dedicated shoe compartment',
    description:
      'Elevate Your Workout with the EleFit Titan Duffle Bag. Crafted for Durability, Elegance, and Functionality — waterproof gym bag with shoe compartment.',
    imageUrl:
      'https://in.theelefit.com/cdn/shop/files/B64E9ECA-35C1-4175-A440-0E75D4268DFD.png?v=1777069947',
    productUrl: 'https://in.theelefit.com/products/gym-bag',
    featuredOnOverview: false,
  },
  {
    id: 'digital-kitchen-scale',
    shortTitle: 'Digital Kitchen Scale',
    officialTitle:
      'Digital Kitchen Scale – 5 kg / 11 lb Precision Food & Liquid Scale, Stainless Steel Platform',
    category: 'scales',
    categoryLabel: 'Smart Scales',
    priceDisplay: 'Rs. 1,499.00',
    currency: 'INR',
    tagline: '5 kg / 11 lb quad-sensor meal prep & macro tracking',
    description:
      'Your Essential Tool for Precision Baking, Meal Prep, and Macro Tracking — stainless steel platform, quad-sensor accuracy, and smart Bluetooth Fitdays App nutrition tracking.',
    imageUrl:
      'https://in.theelefit.com/cdn/shop/files/6_be010591-c33b-4cc6-9c75-58bcba31adc3.png?v=1777069942',
    productUrl:
      'https://in.theelefit.com/products/digital-kitchen-scale-5-kg-11-lb-precision-food-liquid-scale-stainless-steel-platform',
    featuredOnOverview: false,
  },
];
