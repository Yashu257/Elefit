export type StoreRegion = 'india' | 'international';
export type ProductCategory = 'strength' | 'scales' | 'bundles' | 'essentials';

export interface EleFitProduct {
  id: string;
  shortTitle: string;
  officialTitle: string;
  category: ProductCategory;
  categoryLabel: string;
  priceDisplay: string;
  compareAtPriceDisplay: string | null;
  onSale: boolean;
  inStock: boolean;
  currency: 'INR' | 'USD';
  tagline: string;
  description: string;
  imageUrl: string;
  productUrl: string;
  featuredOnOverview: boolean;
}

export interface RegionalStoreConfig {
  region: StoreRegion;
  shortCode: 'IN' | 'INTL';
  label: string;
  flag: string;
  currencyLabel: string;
  storeLabel: string;
  homepageUrl: string;
  allProductsUrl: string;
  aboutUrl: string;
  aiCoachUrl: string;
  contactUrl: string;
  refundPolicyUrl: string;
  privacyPolicyUrl: string;
  termsUrl: string;
  supportEmail: string;
  supportPhone: string;
  returnPolicySummary: string;
  products: EleFitProduct[];
}

export const ELEFIT_BRAND_INFO = {
  brandMission:
    'The pandemic inspired us to create EleFit, a one-stop shop for fitness gear. We aim to simplify your shopping experience by offering high-quality gym equipment, outdoor gear, and solutions for all ages. Our goal is to be your trusted destination for innovative products to enhance your well-being and fitness journey — crafted through innovation, transparency, and trust while striving to minimize environmental impact through sustainable practices.',
  socials: {
    instagram: 'https://www.instagram.com/elefitstore/',
    facebook: 'https://www.facebook.com/profile.php?id=61556458930221',
    linkedin: 'https://www.linkedin.com/company/the-elefit-store/',
  },
} as const;

/**
 * 100% authentic live catalog from https://in.theelefit.com (India · INR).
 */
const INDIA_PRODUCTS: EleFitProduct[] = [
  {
    id: 'in-ankle-attachments-black',
    shortTitle: 'Ankle Attachments',
    officialTitle: 'Ankle Attachments BLACK– Comfort. Control. Performance.',
    category: 'strength',
    categoryLabel: 'Strength & Lifting',
    priceDisplay: 'Rs. 2,800.00',
    compareAtPriceDisplay: null,
    onSale: false,
    inStock: true,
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
    id: 'in-lifting-straps-black',
    shortTitle: 'Lifting Straps',
    officialTitle:
      'Lifting Straps BLACK for Weightlifting, Bodybuilding, Powerlifting & Deadlifts – Extra-Long 18” Cotton Straps with Padded Neoprene Wrist Support',
    category: 'strength',
    categoryLabel: 'Strength & Lifting',
    priceDisplay: 'Rs. 2,000.00',
    compareAtPriceDisplay: null,
    onSale: false,
    inStock: true,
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
    id: 'in-cooling-towel-1-pack',
    shortTitle: 'Cooling Towel',
    officialTitle:
      'Cooling Towel (1 Pack) – Portable, Super-Absorbent Towel for Running, Gym & Outdoor Adventures',
    category: 'essentials',
    categoryLabel: 'Recovery & Essentials',
    priceDisplay: 'Rs. 500.00',
    compareAtPriceDisplay: null,
    onSale: false,
    inStock: true,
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
    id: 'in-smart-body-fat-scale',
    shortTitle: 'Smart Body Fat Scale',
    officialTitle: 'Smart Body Fat Scale with Bright LED Display & 14 Core Metrics',
    category: 'scales',
    categoryLabel: 'Smart Scales',
    priceDisplay: 'Rs. 1,499.00',
    compareAtPriceDisplay: null,
    onSale: false,
    inStock: true,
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
    id: 'in-lifting-grips-black',
    shortTitle: 'Lifting Grips',
    officialTitle: 'Lifting Grips BLACK – Built to Lift Heavy. Built to Last.',
    category: 'strength',
    categoryLabel: 'Strength & Lifting',
    priceDisplay: 'Rs. 2,600.00',
    compareAtPriceDisplay: null,
    onSale: false,
    inStock: true,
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
    id: 'in-performance-lifting-belt-black',
    shortTitle: 'Performance Lifting Belt',
    officialTitle: 'Performance Lifting Belt BLACK',
    category: 'strength',
    categoryLabel: 'Strength & Lifting',
    priceDisplay: 'Rs. 4,400.00',
    compareAtPriceDisplay: null,
    onSale: false,
    inStock: true,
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
    id: 'in-titan-duffle-bag',
    shortTitle: 'Titan Duffle Bag',
    officialTitle:
      'Titan Duffle Bag – Waterproof Gym Bag with Shoe Compartment for Fitness & Travel',
    category: 'essentials',
    categoryLabel: 'Recovery & Essentials',
    priceDisplay: 'Rs. 3,490.00',
    compareAtPriceDisplay: null,
    onSale: false,
    inStock: true,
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
    id: 'in-digital-kitchen-scale',
    shortTitle: 'Digital Kitchen Scale',
    officialTitle:
      'Digital Kitchen Scale – 5 kg / 11 lb Precision Food & Liquid Scale, Stainless Steel Platform',
    category: 'scales',
    categoryLabel: 'Smart Scales',
    priceDisplay: 'Rs. 1,499.00',
    compareAtPriceDisplay: null,
    onSale: false,
    inStock: true,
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

/**
 * 100% authentic live catalog from https://theelefit.com (International · USD).
 * Handled independently from the India catalog — exact USD prices, verified sale
 * prices, CDN images, and product URLs preserved verbatim without currency conversion.
 */
const INTERNATIONAL_PRODUCTS: EleFitProduct[] = [
  {
    id: 'intl-ankle-attachments-black',
    shortTitle: 'Ankle Attachments',
    officialTitle: 'Ankle Attachments BLACK – Comfort. Control. Performance.',
    category: 'strength',
    categoryLabel: 'Strength & Lifting',
    priceDisplay: '$27.99',
    compareAtPriceDisplay: null,
    onSale: false,
    inStock: true,
    currency: 'USD',
    tagline: 'Comfort, durability & lower-body performance',
    description:
      'Upgrade your lower-body training and leave behind worn-out gym ankle straps. EleFit Ankle Attachments are designed for athletes who demand comfort, durability, and consistent performance in every rep.',
    imageUrl:
      'https://theelefit.com/cdn/shop/files/0O2A5848_dedabbb1-8742-4bab-8acb-e56877f869fe.jpg?v=1787555361&width=600',
    productUrl:
      'https://theelefit.com/products/ankle-attachments-black-comfort-control-performance',
    featuredOnOverview: true,
  },
  {
    id: 'intl-lifting-straps-green',
    shortTitle: 'Lifting Straps GREEN',
    officialTitle:
      'Lifting Straps GREEN for Weightlifting, Bodybuilding, Powerlifting & Deadlifts – Extra-Long 18” Cotton Straps with Padded Neoprene Wrist Support',
    category: 'strength',
    categoryLabel: 'Strength & Lifting',
    priceDisplay: '$19.99',
    compareAtPriceDisplay: null,
    onSale: false,
    inStock: true,
    currency: 'USD',
    tagline: '18" cotton straps with padded neoprene support',
    description:
      'Built for Heavy Lifts. Push past grip fatigue and lift heavier with EleFit Lifting Wrist Straps. Designed for serious strength training, these straps provide unmatched grip support so you can focus on performance.',
    imageUrl:
      'https://theelefit.com/cdn/shop/files/Lifting_Straps_GREEN.png?v=1783438840&width=1500',
    productUrl: 'https://theelefit.com/products/lifting-straps',
    featuredOnOverview: true,
  },
  {
    id: 'intl-barbell-pad-black',
    shortTitle: 'Barbell Pad BLACK',
    officialTitle: 'Barbell Pad BLACK – Lift Heavy and Comfortably',
    category: 'strength',
    categoryLabel: 'Strength & Lifting',
    priceDisplay: '$39.99',
    compareAtPriceDisplay: null,
    onSale: false,
    inStock: true,
    currency: 'USD',
    tagline: 'Cushioning & support for hip thrusts and squats',
    description:
      'Improve your weightlifting comfort with the EleFit Barbell Pad, designed to provide additional cushioning and support during strength training. Helps minimise pressure from the barbell during hip thrusts, lunges, and glute exercises.',
    imageUrl:
      'https://theelefit.com/cdn/shop/files/Barbell_Pad_black.png?v=1783437657&width=1500',
    productUrl: 'https://theelefit.com/products/elefit-barbell-pad-black-lift-heavy-and-comfortably',
    featuredOnOverview: true,
  },
  {
    id: 'intl-cooling-towel-1-pack',
    shortTitle: 'Cooling Towel (1 Pack)',
    officialTitle:
      'Cooling Towel (1 Pack) – Portable, Super-Absorbent Towel for Running, Gym & Outdoor Adventures',
    category: 'essentials',
    categoryLabel: 'Recovery & Essentials',
    priceDisplay: '$4.99',
    compareAtPriceDisplay: '$6.99',
    onSale: true,
    inStock: true,
    currency: 'USD',
    tagline: 'Instant cooling, quick-dry & super-absorbent',
    description:
      'Stay Cool Anywhere with EleFit Cooling Towels. Take your workouts and outdoor adventures to the next level with EleFit Cooling Towel – designed for instant relief and long-lasting freshness.',
    imageUrl:
      'https://theelefit.com/cdn/shop/files/Quickdry_cooling_towel.jpg?v=1744803876&width=2000',
    productUrl: 'https://theelefit.com/products/gym-towels',
    featuredOnOverview: true,
  },
  {
    id: 'intl-pro-lifting-bundle',
    shortTitle: 'Pro Lifting Essentials Bundle',
    officialTitle: 'EleFit Pro Lifting Essentials Bundle',
    category: 'bundles',
    categoryLabel: 'Training Bundles',
    priceDisplay: '$99.99',
    compareAtPriceDisplay: '$132.96',
    onSale: true,
    inStock: true,
    currency: 'USD',
    tagline: '4-piece strength training essentials bundle',
    description:
      'Get everything you need for a more effective strength training routine with the EleFit Ultimate Strength Training Bundle. Combining four essential gym accessories to support lower-body workouts, grip strength, lifting comfort, and stability.',
    imageUrl:
      'https://theelefit.com/cdn/shop/files/Bundle__Image_5.jpg?v=1795090364&width=1080',
    productUrl: 'https://theelefit.com/products/elefit-pro-lifting-essentials-bundle',
    featuredOnOverview: false,
  },
  {
    id: 'intl-full-body-combo',
    shortTitle: 'Full Body Training Combo',
    officialTitle: 'Full Body Training Combo',
    category: 'bundles',
    categoryLabel: 'Training Bundles',
    priceDisplay: '$53.53',
    compareAtPriceDisplay: '$62.98',
    onSale: true,
    inStock: true,
    currency: 'USD',
    tagline: 'Lifting Grips & Barbell Pad strength combo',
    description:
      'Lifting Grips & Barbell Pad Combo. Make every workout more comfortable with the EleFit Lifting Grips & Barbell Pad Combo — bringing together grip support and added cushioning.',
    imageUrl:
      'https://theelefit.com/cdn/shop/files/Bundle__Image_12.jpg?v=1795419166&width=1080',
    productUrl: 'https://theelefit.com/products/full-body-training-combo',
    featuredOnOverview: false,
  },
  {
    id: 'intl-cooling-towels-4-pack',
    shortTitle: 'Cooling Towels (4 Pack)',
    officialTitle:
      'Cooling Towels (4 Pack) - Instant Cooling Technology, Quick Dry, Breathable',
    category: 'essentials',
    categoryLabel: 'Recovery & Essentials',
    priceDisplay: '$13.99',
    compareAtPriceDisplay: '$20.00',
    onSale: true,
    inStock: true,
    currency: 'USD',
    tagline: '4-pack breathable instant cooling towels',
    description:
      'Stay Cool Anywhere with EleFit Cooling Towels. Instant cooling technology, quick-dry breathable fabric designed for running, gym sessions, yoga, and outdoor sports.',
    imageUrl:
      'https://theelefit.com/cdn/shop/files/61MflT64PPL_c53609df-0efb-4780-ba58-1e178b53cc07.jpg?v=1746628162&width=500',
    productUrl: 'https://theelefit.com/products/4-pack-cooling-towels',
    featuredOnOverview: false,
  },
  {
    id: 'intl-titan-duffle-bag',
    shortTitle: 'Titan Duffle Bag',
    officialTitle:
      'Titan Duffle Bag – Waterproof Gym Bag with Shoe Compartment for Fitness & Travel',
    category: 'essentials',
    categoryLabel: 'Recovery & Essentials',
    priceDisplay: '$47.00',
    compareAtPriceDisplay: null,
    onSale: false,
    inStock: true,
    currency: 'USD',
    tagline: 'Waterproof gym bag with shoe compartment',
    description:
      'Elevate Your Workout with the EleFit Titan Duffle Bag. Crafted for Durability, Elegance, and Functionality — your ultimate gym companion, where style meets strength.',
    imageUrl:
      'https://theelefit.com/cdn/shop/files/B64E9ECA-35C1-4175-A440-0E75D4268DFD.png?v=1770966156&width=1080',
    productUrl: 'https://theelefit.com/products/gym-bag',
    featuredOnOverview: false,
  },
];

export const STORE_REGIONS: Record<StoreRegion, RegionalStoreConfig> = {
  india: {
    region: 'india',
    shortCode: 'IN',
    label: 'India',
    flag: '🇮🇳',
    currencyLabel: 'INR',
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
    products: INDIA_PRODUCTS,
  },
  international: {
    region: 'international',
    shortCode: 'INTL',
    label: 'International',
    flag: '🌍',
    currencyLabel: 'USD',
    storeLabel: 'theelefit.com',
    homepageUrl: 'https://theelefit.com/',
    allProductsUrl: 'https://theelefit.com/collections/all',
    aboutUrl: 'https://theelefit.com/pages/about-us',
    aiCoachUrl: 'https://in.theelefit.com/pages/ai-coach',
    contactUrl: 'https://theelefit.com/pages/contact-us',
    refundPolicyUrl: 'https://theelefit.com/policies/refund-policy',
    privacyPolicyUrl: 'https://theelefit.com/policies/privacy-policy',
    termsUrl: 'https://theelefit.com/policies/terms-of-service',
    supportEmail: 'contact@theelefit.com',
    supportPhone: '+91 78429 36003',
    returnPolicySummary: 'Official return & refund policy published on theelefit.com.',
    products: INTERNATIONAL_PRODUCTS,
  },
};

export function getRegionalStore(region: StoreRegion): RegionalStoreConfig {
  return STORE_REGIONS[region];
}

export function getFeaturedProducts(region: StoreRegion): EleFitProduct[] {
  return STORE_REGIONS[region].products.filter((p) => p.featuredOnOverview);
}
