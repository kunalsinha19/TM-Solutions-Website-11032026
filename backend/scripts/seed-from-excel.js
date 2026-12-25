/**
 * Seed script — clears and repopulates categories + products from seed-data.json
 * Generated from TARA_MAA_SOLUTIONS_Products.xlsx (184 products, 10 categories)
 *
 * DELETES every existing product and category first, including admin edits.
 *
 * Reads MONGODB_URI from the environment or backend/.env. Never write it in this file.
 *   cd backend && node scripts/seed-from-excel.js
 *
 * It shows the target database and asks you to type its name before deleting.
 * Without a terminal, pass the name instead: --confirm=<database name>
 *
 * If a mongodb+srv:// address fails with a DNS error, use the standard
 * mongodb:// connection string from Atlas in MONGODB_URI.
 */

const mongoose = require("mongoose");
const path = require("path");
const readline = require("readline/promises");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const seedData = require(path.join(__dirname, "seed-data.json"));

const { MONGODB_URI } = process.env;

// ── Schemas (inline to avoid import issues) ──────────────────────────────────

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String, default: "" },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    sku: { type: String, required: true },
    shortDescription: { type: String, default: "" },
    description: { type: String, default: "" },
    price: { type: Number, default: 0 },
    category: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: true },
    images: { type: [String], default: [] },
    tags: [String],
    isFeatured: { type: Boolean, default: false },
    status: { type: String, enum: ["draft", "published"], default: "published" },
    seoTitle: { type: String, default: "" },
    seoDescription: { type: String, default: "" },
    publishedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const Category = mongoose.models.Category || mongoose.model("Category", categorySchema);
const Product = mongoose.models.Product || mongoose.model("Product", productSchema);

// ── Main ──────────────────────────────────────────────────────────────────────

async function confirmWipe() {
  const { name, host } = mongoose.connection;
  const [products, categories] = await Promise.all([Product.countDocuments(), Category.countDocuments()]);
  console.log(`\nThis deletes all ${products} products and ${categories} categories in "${name}" on ${host}.`);

  const flag = process.argv.find((arg) => arg.startsWith("--confirm="));
  let answer = flag ? flag.slice("--confirm=".length) : "";
  if (!flag && process.stdin.isTTY) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    answer = await rl.question("Type the database name to continue: ");
    rl.close();
  }
  if (answer.trim() !== name) {
    throw new Error("Not confirmed. Nothing was deleted.");
  }
}

async function seed() {
  if (!MONGODB_URI) {
    throw new Error("MONGODB_URI is not set. Add it to backend/.env or the environment.");
  }

  console.log("Connecting to MongoDB…");
  await mongoose.connect(MONGODB_URI);
  console.log("Connected.");

  await confirmWipe();

  // 1. Wipe existing data
  console.log("\nClearing existing products and categories…");
  const deletedProducts = await Product.deleteMany({});
  const deletedCats = await Category.deleteMany({});
  console.log(`  Removed ${deletedProducts.deletedCount} products, ${deletedCats.deletedCount} categories.`);

  // 2. Insert categories
  console.log("\nInserting 10 categories…");
  const categoryDocs = await Category.insertMany(seedData.categories);
  const catBySlug = {};
  for (const doc of categoryDocs) {
    catBySlug[doc.slug] = doc._id;
  }
  console.log(`  ✓ ${categoryDocs.length} categories created.`);

  // 3. Insert products
  console.log("\nInserting 184 products…");
  let inserted = 0;
  let skipped = 0;
  const errors = [];

  for (const p of seedData.products) {
    const categoryId = catBySlug[p.categorySlug];
    if (!categoryId) {
      errors.push(`No category found for slug "${p.categorySlug}" (product: ${p.name})`);
      skipped++;
      continue;
    }

    try {
      // images stored as plain URL strings in the old backend schema
      const imageUrls = p.images.map((img) => img.url);
      await Product.create({
        name: p.name,
        slug: p.slug,
        sku: p.sku,
        shortDescription: p.shortDescription,
        description: p.description,
        price: 0,
        category: categoryId,
        images: imageUrls,
        tags: p.tags,
        isFeatured: p.isFeatured,
        status: "published",
        seoTitle: p.metaTitle,
        seoDescription: p.metaDescription,
        publishedAt: new Date(),
      });
      inserted++;
    } catch (err) {
      errors.push(`${p.name}: ${err.message}`);
      skipped++;
    }
  }

  console.log(`  ✓ ${inserted} products created.`);
  if (skipped > 0) {
    console.log(`  ⚠ ${skipped} skipped.`);
    errors.forEach((e) => console.log("    -", e));
  }

  // 4. Summary
  const totalCats = await Category.countDocuments();
  const totalProds = await Product.countDocuments();
  console.log(`\nDone! DB now has ${totalCats} categories and ${totalProds} products.`);

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
