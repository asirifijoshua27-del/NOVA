// ---------------------------------------------------------------------------
// SITE CONTENT & PRICING CONFIG
// Edit the values below to change prices, packages, nav links, etc.
// No coding knowledge needed — just change the text/numbers inside quotes.
// ---------------------------------------------------------------------------

export const siteConfig = {
  name: "Nova Digital Studio",
  tagline: "AI-Powered Digital Solutions & Creative Studio",
  whatsappNumber: "233594241076",
  contactEmail: "hello@novadigitalstudio.com", // TODO: replace with the real business email
  currency: "GH₵",
  city: "Accra, Ghana",
};

export const pricingLink = { href: "/pricing", label: "Pricing" };

export const navGroups = [
  {
    label: "Work",
    links: [
      { href: "/services", label: "Services" },
      { href: "/marketplace", label: "Marketplace" },
      { href: "/portfolio", label: "Portfolio" },
    ],
  },
  {
    label: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/faq", label: "FAQ" },
      { href: "/contact", label: "Contact" },
    ],
  },
];

export type Division = {
  slug: string;
  name: string;
  shortName: string;
  tagline: string;
  icon: string;
  description: string;
  offerings: string[];
  workflow: string[];
};

export const divisions: Division[] = [
  {
    slug: "video-production",
    name: "AI Video Production",
    shortName: "Video",
    tagline: "Scroll-stopping video for every occasion.",
    icon: "🎬",
    description:
      "From business ads to wedding highlight reels, we script, voice, edit and deliver video that gets watched and shared.",
    offerings: [
      "Business advertisements",
      "Product promo videos",
      "Church announcement videos",
      "Church event promo videos",
      "Birthday videos",
      "Wedding videos",
      "Educational videos",
      "Social media videos (TikTok/Reels/Shorts)",
      "YouTube content",
      "Real estate promo videos",
      "Event highlight videos",
    ],
    workflow: [
      "Submit your video brief (occasion, message, length, style)",
      "We draft a script and send it for your approval",
      "AI-assisted voiceover and editing",
      "You preview a watermarked draft and request revisions",
      "Final video delivered in your required format",
    ],
  },
  {
    slug: "chatbots",
    name: "AI Chatbot Development",
    shortName: "Chatbots",
    tagline: "A tireless front-desk for your business, 24/7.",
    icon: "🤖",
    description:
      "Custom chatbots for churches, schools, restaurants and shops — configured with your FAQs, your tone, and a human handover when needed.",
    offerings: [
      "Website chatbot with embed code",
      "Business information & FAQ configuration",
      "Custom personality & tone",
      "Lead collection forms",
      "Conversation history & analytics",
      "Human handover to WhatsApp/email",
      "Rule-based fallback (works even if AI is down)",
    ],
    workflow: [
      "Tell us about your business, FAQs and tone",
      "We configure your chatbot and test it with real questions",
      "You review and request changes",
      "We hand you an embed snippet for your website",
      "Ongoing support to update FAQs as your business grows",
    ],
  },
  {
    slug: "graphic-design",
    name: "Graphic Design",
    shortName: "Design",
    tagline: "Designs that make your brand look serious.",
    icon: "🎨",
    description:
      "Flyers, posters, logos, business cards and social posts — on brief, on brand, delivered print- and share-ready.",
    offerings: [
      "Business & church flyers",
      "Event posters",
      "Social media post packs",
      "Business cards",
      "Logo design",
      "Invitation cards",
      "Promotional banners",
      "YouTube thumbnails",
      "Certificates",
      "School advertisements",
    ],
    workflow: [
      "Fill in a short design brief (and upload any logo/photos)",
      "We send a first concept within the agreed turnaround",
      "You request up to the included revisions",
      "Final files delivered in PNG, JPG and PDF",
    ],
  },
  {
    slug: "digital-products",
    name: "Digital Products",
    shortName: "Marketplace",
    tagline: "Ready-made templates you can use today.",
    icon: "🛒",
    description:
      "A marketplace of business, church, school and personal templates — browse, buy and download instantly.",
    offerings: [
      "Business plan templates",
      "CV / resume templates",
      "School documents",
      "Church presentation templates",
      "Social media template packs",
      "Ebooks & educational materials",
      "Business forms & budget spreadsheets",
      "AI prompt collections",
    ],
    workflow: [
      "Browse the catalogue and preview a product",
      "Add to cart and check out",
      "Payment is verified (automatically or by an admin)",
      "Secure download link is unlocked on your account",
    ],
  },
  {
    slug: "ai-studio",
    name: "AI Image & Video Studio",
    shortName: "AI Studio",
    tagline: "Generate AI images and video yourself, instantly.",
    icon: "✨",
    description:
      "A self-serve studio: generate images from a text prompt, create variations, enhance photos, remove backgrounds for free, and turn prompts or images into AI video — pay only with credits you buy once, use anytime.",
    offerings: [
      "Text-to-image generation",
      "Image-to-image generation & variations",
      "AI image enhancement",
      "Free background removal (runs in your browser)",
      "Text-to-video generation",
      "Image-to-video generation",
      "Generation history & downloads",
      "Pay-as-you-go credits, no subscription",
    ],
    workflow: [
      "Buy a credit package (Mobile Money or card via Paystack)",
      "Open the AI Studio and describe or upload what you want",
      "Review the credit cost and your balance before confirming",
      "Download your result instantly, or find it later in your history",
    ],
  },
];

export type PricingItem = {
  service: string;
  price: string;
  note?: string;
};

export const servicePricing: PricingItem[] = [
  { service: "Promotional video", price: "From GH₵100" },
  { service: "Church announcement video", price: "From GH₵50" },
  { service: "Event highlight video", price: "From GH₵80" },
  { service: "Business flyer", price: "From GH₵30" },
  { service: "Logo design", price: "From GH₵100" },
  { service: "Social media design package", price: "From GH₵100", note: "per month, 8 posts" },
  { service: "Basic chatbot setup", price: "From GH₵200" },
  { service: "Business chatbot setup", price: "From GH₵500" },
  { service: "Digital templates", price: "GH₵10 – GH₵100" },
];

export type Package = {
  name: string;
  price: string;
  period: string;
  description: string;
  features: string[];
  highlight?: boolean;
};

export const packages: Package[] = [
  {
    name: "Basic",
    price: "GH₵150",
    period: "/month",
    description: "For individuals and small accounts getting started.",
    features: [
      "2 graphic design requests / month",
      "1 short social video / month",
      "Standard turnaround (3–5 days)",
      "Email & WhatsApp support",
    ],
  },
  {
    name: "Standard",
    price: "GH₵400",
    period: "/month",
    description: "For growing businesses, churches and schools.",
    features: [
      "5 graphic design requests / month",
      "2 videos / month",
      "Priority turnaround (2–3 days)",
      "1 revision round included per item",
      "Email & WhatsApp support",
    ],
    highlight: true,
  },
  {
    name: "Premium",
    price: "GH₵800",
    period: "/month",
    description: "For businesses that need a steady content & support engine.",
    features: [
      "10 graphic design requests / month",
      "4 videos / month",
      "Business chatbot included",
      "Priority delivery (24–48h)",
      "Dedicated WhatsApp support line",
    ],
  },
];

export const testimonials = [
  {
    quote:
      "They turned our church anniversary brief into a flyer and announcement video in two days. Our members loved it.",
    name: "Pastor E. Owusu",
    role: "Grace Chapel, Kumasi",
  },
  {
    quote:
      "The chatbot now answers most of our customers' questions before they even reach us on WhatsApp. Huge time saver.",
    name: "Akosua B.",
    role: "Owner, Akosua's Kitchen",
  },
  {
    quote:
      "Affordable, fast, and the designs actually look premium. Exactly what a small business needs.",
    name: "Kwame D.",
    role: "Founder, Kwame Electronics",
  },
];

export const faqs = [
  {
    q: "Do I need any technical knowledge to order a service?",
    a: "No. You fill in a simple brief form, we handle the production, and you receive the finished files. No software installation required.",
  },
  {
    q: "How do I pay?",
    a: "We accept Mobile Money (MTN, Telecel Cash, AirtelTigo Money) and bank cards through our payment partner, with manual confirmation available as a fallback for new customers.",
  },
  {
    q: "How long does an order take?",
    a: "Most graphic design orders are delivered within 24–72 hours. Video orders typically take 2–5 days depending on complexity. Exact timelines are shown before you confirm an order.",
  },
  {
    q: "Can I request revisions?",
    a: "Yes. Every order includes a defined number of revision rounds, shown on the order form before you pay, so there are no surprises.",
  },
  {
    q: "Do you only serve customers in Ghana?",
    a: "We start locally in Ghana but serve customers anywhere — digital products and chatbot services are delivered fully online.",
  },
  {
    q: "Is my data and payment information safe?",
    a: "We never store your card details. Payments are verified through our payment partner or confirmed manually by an administrator before any order is marked as paid.",
  },
];

export const portfolioItems = [
  { title: "Church Anniversary Flyer", division: "Graphic Design", emoji: "⛪" },
  { title: "Product Launch Promo Video", division: "Video Production", emoji: "🎬" },
  { title: "Restaurant WhatsApp Chatbot", division: "Chatbots", emoji: "🍽️" },
  { title: "Wedding Highlight Reel", division: "Video Production", emoji: "💍" },
  { title: "School Open-Day Poster", division: "Graphic Design", emoji: "🏫" },
  { title: "Small Business CV & Portfolio Pack", division: "Digital Products", emoji: "📄" },
];
