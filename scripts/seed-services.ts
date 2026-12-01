/**
 * Seed 18 sample services (3 per category) so the site has real content to show.
 *
 *   1. Sign up at least one VENDOR account on the website (six vendors spreads them 3 each,
 *      which respects the Free plan limit of 3 active services per vendor).
 *   2. Run:   npm run seed            add the services (skips any that already exist)
 *             npm run seed -- --clear remove only the services this script added
 *             npm run seed -- --file scripts/services.bn.json   add the services from a JSON file instead
 *
 * Services are inserted as approved + active, owned by your existing vendors in round-robin order.
 * Each image link is checked first; if one is unreachable it is replaced with a working placeholder
 * photo so nothing on the site is broken. Replace any image later from the vendor's "Edit service" page.
 * Talks to MongoDB directly with MONGODB_URI, so only someone with database access can run it.
 */
import "dotenv/config";
import { MongoClient } from "mongodb";

type Category =
  | "Photography & Videography"
  | "Wedding Venues"
  | "Decoration & Florist"
  | "Catering Services"
  | "Makeup & Styling"
  | "Wedding Fashion";

/** Unsplash photo ids per category (3 each). Checked at run time; broken ones fall back automatically. */
const PHOTOS: Record<Category, string[]> = {
  "Photography & Videography": [
    "1519741497674-611481863552",
    "1511285560929-80b456fea0bc",
    "1537633552985-df8429e8048b",
  ],
  "Wedding Venues": [
    "1519167758481-83f550bb49b3",
    "1519225421980-715cb0215aed",
    "1464366400600-7168b8af9bc3",
  ],
  "Decoration & Florist": [
    "1478146896981-b80fe463b330",
    "1522673607200-164d1b6ce486",
    "1469371670807-013ccf25f16a",
  ],
  "Catering Services": [
    "1555244162-803834f70033",
    "1414235077428-338989a2e8c0",
    "1555939594-58d7cb561ad1",
  ],
  "Makeup & Styling": [
    "1487412947147-5cebf100ffc2",
    "1522335789203-aabd1fc54bc9",
    "1516975080664-ed2fc6a32937",
  ],
  "Wedding Fashion": [
    "1594552072238-b8a33785b261",
    "1583939003579-730e3918a45a",
    "1509631179647-0177331693ae",
  ],
};

interface Seed {
  name: string;
  category: Category;
  price: number;
  priceType: "per event" | "per day" | "per person" | "per package";
  location: string;
  description: string;
  rating: number;
  reviewCount: number;
}

const SERVICES: Seed[] = [
  {
    name: "Golden Hour Wedding Photography",
    category: "Photography & Videography",
    price: 45000,
    priceType: "per event",
    location: "Dhaka",
    description:
      "Full-day coverage by two photographers: portraits, rituals and candid moments, with 400 edited photos and a printed album.",
    rating: 4.8,
    reviewCount: 96,
  },
  {
    name: "Cinematic Wedding Films",
    category: "Photography & Videography",
    price: 70000,
    priceType: "per package",
    location: "Cox's Bazar",
    description:
      "A 10-minute highlight film and a full ceremony edit, shot in 4K with drone footage over the beach and sunset shoots.",
    rating: 4.9,
    reviewCount: 61,
  },
  {
    name: "Candid Moments Studio",
    category: "Photography & Videography",
    price: 38000,
    priceType: "per event",
    location: "Sylhet",
    description:
      "Natural, unposed storytelling photography for pre-wedding, holud and reception, delivered in an online gallery within 14 days.",
    rating: 4.6,
    reviewCount: 43,
  },

  {
    name: "Royal Garden Banquet Hall",
    category: "Wedding Venues",
    price: 250000,
    priceType: "per event",
    location: "Chattogram",
    description:
      "Air-conditioned hall for up to 600 guests with a stage, bridal suite, generator backup and on-site parking.",
    rating: 4.7,
    reviewCount: 128,
  },
  {
    name: "Lakeview Wedding Lawn",
    category: "Wedding Venues",
    price: 180000,
    priceType: "per day",
    location: "Dhaka",
    description:
      "Open-air lawn beside a lake for evening ceremonies up to 400 guests, with lighting, seating and a covered backup area.",
    rating: 4.5,
    reviewCount: 74,
  },
  {
    name: "Riverside Heritage Hall",
    category: "Wedding Venues",
    price: 140000,
    priceType: "per event",
    location: "Khulna",
    description:
      "A classic riverside hall with traditional decor, a capacity of 350 and in-house coordination from setup to cleanup.",
    rating: 4.4,
    reviewCount: 39,
  },

  {
    name: "Blossom & Bloom Stage Decor",
    category: "Decoration & Florist",
    price: 60000,
    priceType: "per event",
    location: "Rajshahi",
    description:
      "Fresh-flower stage and entrance design in your colours, with floral aisle, centrepieces and a photo-corner backdrop.",
    rating: 4.8,
    reviewCount: 82,
  },
  {
    name: "Evergreen Floral Studio",
    category: "Decoration & Florist",
    price: 35000,
    priceType: "per package",
    location: "Sylhet",
    description:
      "Bridal bouquet, groom's boutonniere, car decoration and table flowers using seasonal local blooms.",
    rating: 4.6,
    reviewCount: 58,
  },
  {
    name: "Starlight Event Decor",
    category: "Decoration & Florist",
    price: 90000,
    priceType: "per event",
    location: "Dhaka",
    description:
      "Complete venue styling with fairy lights, drapes, a mehndi stage and holud setup, installed the day before.",
    rating: 4.7,
    reviewCount: 105,
  },

  {
    name: "Royal Feast Catering",
    category: "Catering Services",
    price: 850,
    priceType: "per person",
    location: "Khulna",
    description:
      "Traditional Bengali wedding menu with biryani, roast, kebab and desserts, served by a uniformed team. Minimum 100 guests.",
    rating: 4.7,
    reviewCount: 133,
  },
  {
    name: "Spice Route Banquet Kitchen",
    category: "Catering Services",
    price: 1100,
    priceType: "per person",
    location: "Chattogram",
    description:
      "Mezban-style beef and mutton specials with live counters, plus a continental and dessert station for mixed guests.",
    rating: 4.5,
    reviewCount: 67,
  },
  {
    name: "Seaside Seafood Catering",
    category: "Catering Services",
    price: 1400,
    priceType: "per person",
    location: "Cox's Bazar",
    description:
      "Fresh grilled fish, prawn and crab menus for beach and resort weddings, with chef-attended live grills.",
    rating: 4.8,
    reviewCount: 49,
  },

  {
    name: "Glow Bridal Makeup Studio",
    category: "Makeup & Styling",
    price: 25000,
    priceType: "per package",
    location: "Cox's Bazar",
    description:
      "HD bridal makeup, hair styling and draping with a trial session, using skin-safe, long-wear products.",
    rating: 4.9,
    reviewCount: 88,
  },
  {
    name: "Rani's Mehndi & Styling",
    category: "Makeup & Styling",
    price: 15000,
    priceType: "per package",
    location: "Rajshahi",
    description:
      "Bridal mehndi with custom designs, plus party makeup for the bride's family on the same day.",
    rating: 4.6,
    reviewCount: 52,
  },
  {
    name: "Elegance Salon & Makeover",
    category: "Makeup & Styling",
    price: 32000,
    priceType: "per package",
    location: "Chattogram",
    description:
      "Complete bride and groom styling: makeup, hair, skin prep and on-site touch-ups through the ceremony.",
    rating: 4.7,
    reviewCount: 71,
  },

  {
    name: "Shahi Bridal Boutique",
    category: "Wedding Fashion",
    price: 55000,
    priceType: "per package",
    location: "Sylhet",
    description:
      "Hand-embroidered bridal lehenga and saree collection, with custom fitting and alteration included.",
    rating: 4.8,
    reviewCount: 64,
  },
  {
    name: "Groom's Classic Tailors",
    category: "Wedding Fashion",
    price: 28000,
    priceType: "per package",
    location: "Khulna",
    description:
      "Made-to-measure sherwani, panjabi and suit sets with a fitting session and delivery one week before the wedding.",
    rating: 4.5,
    reviewCount: 36,
  },
  {
    name: "Heritage Weave Couture",
    category: "Wedding Fashion",
    price: 48000,
    priceType: "per package",
    location: "Rajshahi",
    description:
      "Rajshahi silk and Jamdani wedding sarees and matching groom outfits woven to order.",
    rating: 4.7,
    reviewCount: 57,
  },
];

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
const unsplash = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=80`;

async function reachable(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      method: "HEAD",
      signal: AbortSignal.timeout(8000),
    });
    return (
      res.ok && (res.headers.get("content-type") ?? "").startsWith("image/")
    );
  } catch {
    return false;
  }
}

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGODB_URI is not set.");
    process.exit(1);
  }
  const client = new MongoClient(uri);
  try {
    await client.connect();
    const db = client.db(process.env.DB_NAME || "wedding-planning-platform");
    const users = db.collection(process.env.USERS_COLLECTION || "user");
    const services = db.collection("services");

    if (process.argv.includes("--clear")) {
      const res = await services.deleteMany({ seed: true });
      console.log(`Removed ${res.deletedCount} seeded services.`);
      return;
    }

    const vendors = await users
      .find(
        { role: "vendor", isBlocked: { $ne: true } },
        { projection: { _id: 1, email: 1 } },
      )
      .toArray();
    if (!vendors.length) {
      console.error(
        "No vendor accounts found. Sign up at least one vendor on the website first, then run this again.",
      );
      process.exit(1);
    }
    if (vendors.length < 6) {
      console.warn(
        `Only ${vendors.length} vendor(s) found. With fewer than 6, some vendors own more than the Free plan's 3 active services (it only limits NEW services, so these still work).`,
      );
    }

    // Build the list: from a JSON file (--file <path>) or from the built-in SERVICES above
    interface Item {
      name: string;
      category: string;
      description: string;
      price: number;
      priceType: string;
      location: string;
      rating: number;
      reviewCount: number;
      images: string[];
    }
    const fileIdx = process.argv.indexOf("--file");
    let items: Item[];
    if (fileIdx !== -1 && process.argv[fileIdx + 1]) {
      const { readFileSync } = await import("node:fs");
      const raw = JSON.parse(
        readFileSync(process.argv[fileIdx + 1]!, "utf8"),
      ) as (Omit<Item, "name"> & { serviceName: string })[];
      items = raw.map((r) => ({ ...r, name: r.serviceName }));
    } else {
      items = SERVICES.map((s, i) => {
        const pool = PHOTOS[s.category];
        const j = SERVICES.filter(
          (x, k) => k < i && x.category === s.category,
        ).length;
        return {
          ...s,
          images: [pool[j % 3]!, pool[(j + 1) % 3]!].map(unsplash),
        };
      });
    }

    // check each distinct image link once
    const ok = new Map<string, boolean>();
    for (const url of new Set(items.flatMap((x) => x.images)))
      ok.set(url, await reachable(url));
    const bad = [...ok].filter(([, good]) => !good).map(([url]) => url);
    if (bad.length)
      console.warn(
        `${bad.length} image link(s) unreachable, using placeholder photos for them:\n  ${bad.join("\n  ")}`,
      );

    let added = 0;
    for (const [i, s] of items.entries()) {
      if (await services.findOne({ serviceName: s.name })) {
        console.log(`skip (exists): ${s.name}`);
        continue;
      }
      const images = s.images.map((url, n) =>
        ok.get(url)
          ? url
          : `https://picsum.photos/seed/${encodeURIComponent(slug(s.name) || `service-${i}`)}-${n}/1200/800`,
      );

      const now = new Date();
      await services.insertOne({
        vendorId: String(vendors[i % vendors.length]!._id),
        serviceName: s.name,
        category: s.category,
        description: s.description,
        price: s.price,
        priceType: s.priceType,
        location: s.location,
        images,
        status: "approved",
        isActive: true,
        rating: s.rating,
        reviewCount: s.reviewCount,
        createdAt: now,
        updatedAt: now,
        seed: true,
      });
      added += 1;
      console.log(`added: ${s.name} (${s.category}, ${s.location})`);
    }
    console.log(`\nDone: ${added} added, ${SERVICES.length - added} skipped.`);
  } finally {
    await client.close();
  }
}

main();


// Run npm run seed.
// To remove only the services this script added, run npm run seed -- --clear.

// To add json them: run npm run seed -- --file scripts/services.bn.json
// If you want only these 12 and not the earlier 18, run npm run seed -- --clear first. That removes only the services the script added.

