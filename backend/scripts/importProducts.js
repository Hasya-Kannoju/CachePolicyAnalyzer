"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const pool = require("../src/config/db");

const CSV_PATH = path.resolve(
  __dirname,
  "../datasets/amazon_product_data_cleaned.csv"
);
const BATCH_SIZE = 500;
const REQUIRED_COLUMNS = [
  "Uniq Id",
  "Product Name",
  "Category",
  "Selling Price",
  "About Product",
  "Product Specification",
  "Technical Details",
  "Image",
];

function getCsvParser() {
  try {
    return require("csv-parse/sync").parse;
  } catch (error) {
    const dependencyError = new Error(
      "The CSV parser 'csv-parse' is not installed in backend. Install it only after approving the dependency change."
    );
    dependencyError.cause = error;
    throw dependencyError;
  }
}

function valueOf(record, column) {
  const value = record[column];
  return value == null ? "" : String(value).trim();
}

function sourceFieldOrNull(record, column) {
  if (!Object.prototype.hasOwnProperty.call(record, column)) return null;
  const value = record[column];
  if (value == null || String(value).trim() === "") return null;
  return String(value);
}

function parsePrice(rawValue) {
  let value = String(rawValue ?? "").trim();
  if (!value) return null;

  // Strip recognized currency labels/symbols, then require the entire value
  // to contain exactly one ordinary decimal amount. Ranges and extra text fail.
  value = value
    .replace(/\b(?:USD|INR|EUR|GBP|CAD|AUD|JPY|CNY|RMB)\b/gi, " ")
    .replace(/\b(?:US|CA|AU)\s*(?=\$)/gi, "")
    .replace(/\p{Sc}/gu, "")
    .trim();

  const amountPattern =
    /^(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?|\.\d{1,2})$/;
  if (!amountPattern.test(value)) return null;

  const normalized = value.replace(/,/g, "");
  const [wholePart = "0", fractionalPart = ""] = normalized.split(".");
  const whole = wholePart || "0";

  // products.price is NUMERIC(10,2): allow at most eight whole-number digits.
  if (whole.length > 8 || BigInt(whole) > 99999999n) return null;

  return `${whole}.${fractionalPart.padEnd(2, "0")}`;
}

function firstValidImageUrl(rawValue) {
  const candidates = String(rawValue ?? "").split("|");
  for (const candidate of candidates) {
    const value = candidate.trim();
    if (!value) continue;
    try {
      const url = new URL(value);
      if (url.protocol === "http:" || url.protocol === "https:") return url.href;
    } catch {
      // Skip malformed image entries and try the next one.
    }
  }
  return null;
}

function stableKey(record, rowNumber) {
  return valueOf(record, "Uniq Id") || `row-${rowNumber}-${JSON.stringify(record)}`;
}

function syntheticValues(record, rowNumber) {
  // These values are deterministic simulations, not source inventory or dates.
  const key = stableKey(record, rowNumber);
  const stockHash = crypto.createHash("sha256").update(`stock:${key}`).digest();
  const timeHash = crypto.createHash("sha256").update(`time:${key}`).digest();
  const stock = stockHash.readUInt32BE(0) % 101;

  const startMs = Date.UTC(2020, 0, 1);
  const endMs = Date.UTC(2026, 0, 1);
  const createdMs =
    startMs + (timeHash.readUInt32BE(0) % (endMs - startMs));
  const maxUpdateOffsetSeconds = 365 * 24 * 60 * 60;
  const updatedMs =
    createdMs +
    (timeHash.readUInt32BE(4) % (maxUpdateOffsetSeconds + 1)) * 1000;
  const toSqlTimestamp = (milliseconds) =>
    new Date(milliseconds).toISOString().slice(0, 19).replace("T", " ");

  return {
    stock,
    createdAt: toSqlTimestamp(createdMs),
    updatedAt: toSqlTimestamp(updatedMs),
  };
}

function buildImportPlan(records) {
  let missingOrInvalidPrices = 0;
  let missingCategories = 0;
  let invalidRecords = 0;
  let truncatedCategories = 0;
  let missingSourceIds = 0;
  const sourceIdCounts = new Map();
  const valid = [];

  for (let index = 0; index < records.length; index += 1) {
    const source = records[index];
    const rowNumber = index + 1;
    const sourceId = valueOf(source, "Uniq Id");
    if (!sourceId) {
      missingSourceIds += 1;
    } else {
      const idKey = sourceId.toLowerCase();
      sourceIdCounts.set(idKey, (sourceIdCounts.get(idKey) || 0) + 1);
    }

    const rawPrice = valueOf(source, "Selling Price");
    const price = parsePrice(rawPrice);
    if (price === null) missingOrInvalidPrices += 1;

    const sourceCategory = valueOf(source, "Category");
    if (!sourceCategory) missingCategories += 1;

    const name = valueOf(source, "Product Name");
    if (!name || name.length > 150) {
      invalidRecords += 1;
      continue;
    }

    const category = sourceCategory || "Uncategorized";
    const boundedCategory = category.slice(0, 100);
    if (boundedCategory.length !== category.length) truncatedCategories += 1;

    const description = [
      valueOf(source, "About Product"),
      valueOf(source, "Product Specification"),
      valueOf(source, "Technical Details"),
    ]
      .filter(Boolean)
      .join("\n\n");
    const synthetic = syntheticValues(source, rowNumber);

    valid.push({
      sourceId,
      sourceProductUrl: sourceFieldOrNull(source, "Product Url"),
      sourceMetadata: { ...source },
      name,
      description: description || null,
      category: boundedCategory,
      price,
      stock: synthetic.stock,
      imageUrl: firstValidImageUrl(source.Image),
      createdAt: synthetic.createdAt,
      updatedAt: synthetic.updatedAt,
    });
  }

  const duplicateSourceIds = [...sourceIdCounts.values()].reduce(
    (total, count) => total + Math.max(0, count - 1),
    0
  );

  // Keep only the first valid row for each source ID. Rows without a source ID
  // remain in the preview plan and are blocked before execution begins.
  const seen = new Set();
  const rowsToInsert = valid.filter((record) => {
    if (!record.sourceId) return true;
    const key = record.sourceId.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const missingSourceIdEligibleCount = rowsToInsert.filter(
    (record) => !record.sourceId
  ).length;

  return {
    missingOrInvalidPrices,
    missingCategories,
    duplicateSourceIds,
    invalidRecords,
    truncatedCategories,
    missingSourceIds,
    missingSourceIdEligibleCount,
    validRecordCount: valid.length,
    rowsToInsert,
  };
}

function printPreview({ records, plan, currentProductCount, execute }) {
  console.log("\nProduct import preview");
  console.log("----------------------");
  console.log(`Total CSV records: ${records.length}`);
  console.log(`Valid records: ${plan.validRecordCount}`);
  console.log(`Invalid records (blank or >150-character name): ${plan.invalidRecords}`);
  console.log(`Missing or invalid prices: ${plan.missingOrInvalidPrices}`);
  console.log(`Missing categories: ${plan.missingCategories}`);
  console.log(`Duplicate source ID rows: ${plan.duplicateSourceIds}`);
  console.log(`Rows with missing source IDs: ${plan.missingSourceIds}`);
  console.log(
    `Eligible records missing source IDs: ${plan.missingSourceIdEligibleCount}`
  );
  console.log(`Categories shortened to fit VARCHAR(100): ${plan.truncatedCategories}`);
  console.log(`Rows eligible after validation and source-ID deduplication: ${plan.rowsToInsert.length}`);
  console.log(`Existing products table rows: ${currentProductCount}`);
  console.log(
    `Records that would be inserted: ${currentProductCount === 0 ? plan.rowsToInsert.length : 0}`
  );
  console.log(`Mode: ${execute ? "execute (--execute)" : "dry run"}`);
  console.log("Stock and timestamps are deterministic synthetic values.");
}

async function insertProductsAndMetadataInBatches(client, rows) {
  if (rows.some((record) => !record.sourceId)) {
    throw new Error("Cannot write metadata for a product without its source Uniq Id.");
  }

  const productColumns = [
    "id",
    "name",
    "description",
    "category",
    "price",
    "stock",
    "image_url",
    "created_at",
    "updated_at",
  ];
  let insertedCount = 0;
  let metadataInsertedCount = 0;

  const sequenceResult = await client.query(
    "SELECT pg_get_serial_sequence('products', 'id') AS sequence_name"
  );
  const sequenceName = sequenceResult.rows[0]?.sequence_name;
  if (!sequenceName) {
    throw new Error("Could not find the PostgreSQL sequence associated with products.id.");
  }

  for (let offset = 0; offset < rows.length; offset += BATCH_SIZE) {
    const batch = rows.slice(offset, offset + BATCH_SIZE);
    const allocatedIdsResult = await client.query(
      "SELECT ordinal, nextval($1::regclass)::integer AS id " +
        "FROM generate_series(1, $2::integer) AS source_rows(ordinal) " +
        "ORDER BY ordinal",
      [sequenceName, batch.length]
    );
    if (allocatedIdsResult.rows.length !== batch.length) {
      throw new Error(
        `PostgreSQL allocated ${allocatedIdsResult.rows.length} IDs for a batch of ${batch.length}.`
      );
    }

    // Associate each sequence value by its explicit ordinal, not by the order
    // of rows returned from INSERT ... RETURNING.
    const idByOrdinal = new Map(
      allocatedIdsResult.rows.map((row) => [Number(row.ordinal), row.id])
    );
    for (let index = 0; index < batch.length; index += 1) {
      const productId = idByOrdinal.get(index + 1);
      if (productId == null) {
        throw new Error(`PostgreSQL did not allocate an ID for batch row ${index + 1}.`);
      }
      batch[index].generatedProductId = productId;
    }

    const productParameters = [];
    const productValueGroups = batch.map((record, rowIndex) => {
      const values = [
        record.generatedProductId,
        record.name,
        record.description,
        record.category,
        record.price,
        record.stock,
        record.imageUrl,
        record.createdAt,
        record.updatedAt,
      ];
      const placeholders = values.map((value, columnIndex) => {
        productParameters.push(value);
        return `$${rowIndex * productColumns.length + columnIndex + 1}`;
      });
      return `(${placeholders.join(", ")})`;
    });

    const productSql = `INSERT INTO products (${productColumns.join(", ")}) VALUES ${productValueGroups.join(", ")} RETURNING id`;
    const productResult = await client.query(productSql, productParameters);
    if (productResult.rows.length !== batch.length || productResult.rowCount !== batch.length) {
      throw new Error(
        `Product insert returned ${productResult.rows.length} IDs for a batch of ${batch.length}.`
      );
    }

    const expectedIds = new Set(batch.map((record) => String(record.generatedProductId)));
    const returnedIds = new Set(productResult.rows.map((row) => String(row.id)));
    if (
      returnedIds.size !== expectedIds.size ||
      [...expectedIds].some((id) => !returnedIds.has(id))
    ) {
      throw new Error("PostgreSQL returned product IDs that do not match the allocated batch IDs.");
    }

    insertedCount += productResult.rowCount;

    // Metadata uses the ID associated with each input record by the ordinal map.
    const metadataParameters = [];
    const metadataValueGroups = batch.map((record, rowIndex) => {
      const values = [
        record.generatedProductId,
        record.sourceId,
        record.sourceProductUrl,
        JSON.stringify(record.sourceMetadata),
      ];
      const placeholders = values.map((value, columnIndex) => {
        metadataParameters.push(value);
        const parameterNumber = rowIndex * 4 + columnIndex + 1;
        return columnIndex === 3 ? `$${parameterNumber}::jsonb` : `$${parameterNumber}`;
      });
      return `(${placeholders.join(", ")})`;
    });
    const metadataSql =
      "INSERT INTO product_source_metadata " +
      "(product_id, source_uniq_id, source_product_url, source_metadata) " +
      `VALUES ${metadataValueGroups.join(", ")}`;
    const metadataResult = await client.query(metadataSql, metadataParameters);
    if (metadataResult.rowCount !== batch.length) {
      throw new Error(
        `Metadata insert affected ${metadataResult.rowCount} rows for a batch of ${batch.length}.`
      );
    }
    metadataInsertedCount += metadataResult.rowCount;
  }

  return { insertedCount, metadataInsertedCount };
}

async function main() {
  let client;
  let transactionOpen = false;

  try {
    const unexpectedArguments = process.argv.slice(2).filter((arg) => arg !== "--execute");
    if (unexpectedArguments.length > 0) {
      throw new Error("Usage: node scripts/importProducts.js [--execute]");
    }
    const execute = process.argv.includes("--execute");

    const parse = getCsvParser();
    if (!fs.existsSync(CSV_PATH)) {
      throw new Error(`CSV file not found: ${CSV_PATH}`);
    }

    const csvText = fs.readFileSync(CSV_PATH, "utf8");
    const records = parse(csvText, {
      bom: true,
      columns: true,
      skip_empty_lines: true,
      trim: false,
    });

    if (records.length === 0) throw new Error("The CSV contains no data records.");
    const headers = Object.keys(records[0]);
    const missingColumns = REQUIRED_COLUMNS.filter((column) => !headers.includes(column));
    if (missingColumns.length > 0) {
      throw new Error(`CSV is missing required columns: ${missingColumns.join(", ")}`);
    }

    const plan = buildImportPlan(records);
    const countResult = await pool.query("SELECT COUNT(*)::bigint AS count FROM products");
    const currentProductCount = Number(countResult.rows[0].count);
    printPreview({ records, plan, currentProductCount, execute });

    if (execute && plan.missingSourceIdEligibleCount > 0) {
      throw new Error(
        `Import refused: ${plan.missingSourceIdEligibleCount} eligible record(s) have no Uniq Id, but product_source_metadata.source_uniq_id is required. No source IDs were invented.`
      );
    }

    if (currentProductCount > 0) {
      throw new Error(
        "Import refused: products is not empty. This script has no override and will not delete or replace existing rows."
      );
    }

    if (!execute) {
      console.log("Dry run complete. No rows were inserted.");
      return;
    }

    client = await pool.connect();
    await client.query("BEGIN");
    transactionOpen = true;

    // Prevent a concurrent writer/import from making the empty-table check stale.
    await client.query("LOCK TABLE products IN SHARE ROW EXCLUSIVE MODE");
    const lockedCountResult = await client.query(
      "SELECT COUNT(*)::bigint AS count FROM products"
    );
    const lockedProductCount = Number(lockedCountResult.rows[0].count);
    if (lockedProductCount > 0) {
      throw new Error(
        "Import refused: products became non-empty before the transaction acquired its lock."
      );
    }

    const { insertedCount, metadataInsertedCount } =
      await insertProductsAndMetadataInBatches(client, plan.rowsToInsert);
    const finalCountResult = await client.query(
      "SELECT COUNT(*)::bigint AS count FROM products"
    );
    const finalCount = Number(finalCountResult.rows[0].count);
    if (
      insertedCount !== plan.rowsToInsert.length ||
      metadataInsertedCount !== insertedCount ||
      finalCount !== insertedCount
    ) {
      throw new Error(
        `Verification failed: products inserted ${insertedCount}, metadata inserted ${metadataInsertedCount}, expected ${plan.rowsToInsert.length}, final products count ${finalCount}.`
      );
    }

    await client.query("COMMIT");
    transactionOpen = false;
    console.log(`Inserted rows: ${insertedCount}`);
    console.log(`Inserted metadata rows: ${metadataInsertedCount}`);
    console.log(`Verified final products row count: ${finalCount}`);
  } catch (error) {
    if (client && transactionOpen) {
      try {
        await client.query("ROLLBACK");
        console.error("Transaction rolled back.");
      } catch (rollbackError) {
        console.error("Rollback failed:", rollbackError.message);
      }
    }
    console.error(`Import stopped: ${error.message}`);
    process.exitCode = 1;
  } finally {
    if (client) client.release();
    try {
      await pool.end();
    } catch (closeError) {
      console.error("Could not close PostgreSQL pool cleanly:", closeError.message);
      process.exitCode = 1;
    }
  }
}

main();
