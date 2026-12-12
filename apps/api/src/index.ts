import fastify from "fastify";
import fastifyCookie from "@fastify/cookie";
import fastifyCors from "@fastify/cors";
import fastifyStatic from "@fastify/static";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import bcrypt from "bcryptjs";
import { eq, desc, and } from "drizzle-orm";
import * as schema from "./db/schema.js";
import { evaluateSchedule } from "./services/scheduleCalculator.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = fastify({ logger: true });

const databaseUrl = process.env.DATABASE_URL || "postgresql://garage:garage_secret@localhost:5432/garage_db";
const pool = new pg.Pool({ connectionString: databaseUrl });
const db = drizzle(pool, { schema });

await app.register(fastifyCookie, {
  secret: process.env.SESSION_SECRET || "garage_ledger_dev_session_secret_32_chars",
});

await app.register(fastifyCors, {
  origin: true,
  credentials: true,
});

async function initDb() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS vehicles (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        nickname TEXT NOT NULL,
        year INTEGER NOT NULL,
        make TEXT NOT NULL,
        model TEXT NOT NULL,
        preferred_unit TEXT NOT NULL DEFAULT 'km',
        archived BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS odometer_readings (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
        reading_date DATE NOT NULL,
        original_value INTEGER NOT NULL,
        unit TEXT NOT NULL,
        canonical_meters INTEGER NOT NULL,
        note TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS maintenance_schedules (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
        service_name TEXT NOT NULL,
        distance_interval_km INTEGER,
        interval_months INTEGER,
        first_service_due_date DATE,
        first_service_due_odometer INTEGER,
        active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS service_entries (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
        service_date DATE NOT NULL,
        odometer_reading_id UUID REFERENCES odometer_readings(id),
        is_diy BOOLEAN NOT NULL DEFAULT TRUE,
        shop_name TEXT,
        notes TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS service_schedule_completions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        service_entry_id UUID NOT NULL REFERENCES service_entries(id) ON DELETE CASCADE,
        schedule_id UUID NOT NULL REFERENCES maintenance_schedules(id) ON DELETE CASCADE
      );
      CREATE TABLE IF NOT EXISTS service_line_items (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        service_entry_id UUID NOT NULL REFERENCES service_entries(id) ON DELETE CASCADE,
        type TEXT NOT NULL,
        description TEXT NOT NULL,
        amount_cents INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS expenses (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
        date DATE NOT NULL,
        category TEXT NOT NULL,
        notes TEXT,
        amount_cents INTEGER NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    // Default owner
    const ownerEmail = process.env.OWNER_EMAIL || "garage@workshop.local";
    const existing = await db.select().from(schema.users).where(eq(schema.users.email, ownerEmail));
    if (existing.length === 0) {
      const hash = await bcrypt.hash(process.env.OWNER_PASSWORD || "garage_ledger_owner_password", 10);
      await db.insert(schema.users).values({ email: ownerEmail, passwordHash: hash });

      // Seed demo vehicle
      const [v] = await db.insert(schema.vehicles).values({
        nickname: "2018 Outback 3.6R",
        year: 2018,
        make: "Subaru",
        model: "Outback",
        preferredUnit: "km",
      }).returning();

      const [odo] = await db.insert(schema.odometerReadings).values({
        vehicleId: v.id,
        readingDate: "2026-12-01",
        originalValue: 120500,
        unit: "km",
        canonicalMeters: 120500000,
        note: "Initial garage registration",
      }).returning();

      await db.insert(schema.maintenanceSchedules).values([
        {
          vehicleId: v.id,
          serviceName: "Synthetic Engine Oil & Filter",
          distanceIntervalKm: 8000,
          intervalMonths: 6,
          firstServiceDueOdometer: 128000,
          firstServiceDueDate: "2027-05-31",
        },
        {
          vehicleId: v.id,
          serviceName: "Front & Rear Differential Fluid",
          distanceIntervalKm: 48000,
          intervalMonths: 36,
          firstServiceDueOdometer: 140000,
        }
      ]);
    }
  } catch (err) {
    app.log.error(err, "DB init error");
  }
}

// Vehicles
app.get("/api/vehicles", async () => {
  const vList = await db.select().from(schema.vehicles).where(eq(schema.vehicles.archived, false));
  const readings = await db.select().from(schema.odometerReadings).orderBy(desc(schema.odometerReadings.readingDate));
  const schedules = await db.select().from(schema.maintenanceSchedules);

  return vList.map(v => {
    const vReadings = readings.filter(r => r.vehicleId === v.id);
    const latestOdo = vReadings[0]?.originalValue || 0;
    const vSchedules = schedules.filter(s => s.vehicleId === v.id);

    const evaluatedSchedules = vSchedules.map(s => {
      return {
        ...s,
        forecast: evaluateSchedule(
          new Date(),
          latestOdo,
          new Date("2026-12-01"),
          latestOdo,
          s.intervalMonths,
          s.distanceIntervalKm
        )
      };
    });

    return {
      ...v,
      currentOdometer: latestOdo,
      latestReadingDate: vReadings[0]?.readingDate,
      schedules: evaluatedSchedules,
    };
  });
});

app.post("/api/vehicles", async (req) => {
  const data = req.body as any;
  const [v] = await db.insert(schema.vehicles).values({
    nickname: data.nickname,
    year: Number(data.year),
    make: data.make,
    model: data.model,
    preferredUnit: data.preferredUnit || "km",
  }).returning();

  if (data.initialOdometer) {
    await db.insert(schema.odometerReadings).values({
      vehicleId: v.id,
      readingDate: new Date().toISOString().split("T")[0],
      originalValue: Number(data.initialOdometer),
      unit: v.preferredUnit,
      canonicalMeters: Number(data.initialOdometer) * 1000,
      note: "Initial reading",
    });
  }

  return v;
});

// Services
app.get("/api/vehicles/:id/services", async (req) => {
  const { id } = req.params as any;
  const services = await db.select().from(schema.serviceEntries).where(eq(schema.serviceEntries.vehicleId, id)).orderBy(desc(schema.serviceEntries.serviceDate));
  const items = await db.select().from(schema.serviceLineItems);

  return services.map(s => ({
    ...s,
    lineItems: items.filter(i => i.serviceEntryId === s.id),
    totalCents: items.filter(i => i.serviceEntryId === s.id).reduce((sum, i) => sum + i.amountCents, 0),
  }));
});

app.post("/api/vehicles/:id/services", async (req, reply) => {
  const { id } = req.params as any;
  const data = req.body as any;

  return await db.transaction(async (tx) => {
    // Record odometer if provided
    let odoId = null;
    if (data.odometer) {
      const [odo] = await tx.insert(schema.odometerReadings).values({
        vehicleId: id,
        readingDate: data.serviceDate,
        originalValue: Number(data.odometer),
        unit: "km",
        canonicalMeters: Number(data.odometer) * 1000,
        note: `Logged during service: ${data.notes || ""}`,
      }).returning();
      odoId = odo.id;
    }

    const [service] = await tx.insert(schema.serviceEntries).values({
      vehicleId: id,
      serviceDate: data.serviceDate,
      odometerReadingId: odoId,
      isDiy: data.isDiy !== false,
      shopName: data.shopName,
      notes: data.notes,
    }).returning();

    if (Array.isArray(data.lineItems)) {
      for (const item of data.lineItems) {
        await tx.insert(schema.serviceLineItems).values({
          serviceEntryId: service.id,
          type: item.type || "parts",
          description: item.description,
          amountCents: Math.round(Number(item.amount) * 100),
        });
      }
    }

    return service;
  });
});

// Serve frontend
const webDist = path.join(__dirname, "../../web/dist");
if (fs.existsSync(webDist)) {
  await app.register(fastifyStatic, { root: webDist, prefix: "/" });
  app.setNotFoundHandler((req, reply) => reply.sendFile("index.html"));
}

const port = Number(process.env.PORT) || 3000;
await initDb();
await app.listen({ port, host: "0.0.0.0" });
console.log(`GarageLedger Server running on port ${port}`);
