import { pgTable, uuid, text, integer, timestamp, boolean, date } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const vehicles = pgTable("vehicles", {
  id: uuid("id").primaryKey().defaultRandom(),
  nickname: text("nickname").notNull(),
  year: integer("year").notNull(),
  make: text("make").notNull(),
  model: text("model").notNull(),
  preferredUnit: text("preferred_unit").notNull().default("km"), // km or mi
  archived: boolean("archived").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const odometerReadings = pgTable("odometer_readings", {
  id: uuid("id").primaryKey().defaultRandom(),
  vehicleId: uuid("vehicle_id").references(() => vehicles.id, { onDelete: "cascade" }).notNull(),
  readingDate: date("reading_date").notNull(),
  originalValue: integer("original_value").notNull(),
  unit: text("unit").notNull(), // km or mi
  canonicalMeters: integer("canonical_meters").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const maintenanceSchedules = pgTable("maintenance_schedules", {
  id: uuid("id").primaryKey().defaultRandom(),
  vehicleId: uuid("vehicle_id").references(() => vehicles.id, { onDelete: "cascade" }).notNull(),
  serviceName: text("service_name").notNull(),
  distanceIntervalKm: integer("distance_interval_km"),
  intervalMonths: integer("interval_months"),
  firstServiceDueDate: date("first_service_due_date"),
  firstServiceDueOdometer: integer("first_service_due_odometer"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const serviceEntries = pgTable("service_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  vehicleId: uuid("vehicle_id").references(() => vehicles.id, { onDelete: "cascade" }).notNull(),
  serviceDate: date("service_date").notNull(),
  odometerReadingId: uuid("odometer_reading_id").references(() => odometerReadings.id),
  isDiy: boolean("is_diy").notNull().default(true),
  shopName: text("shop_name"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const serviceScheduleCompletions = pgTable("service_schedule_completions", {
  id: uuid("id").primaryKey().defaultRandom(),
  serviceEntryId: uuid("service_entry_id").references(() => serviceEntries.id, { onDelete: "cascade" }).notNull(),
  scheduleId: uuid("schedule_id").references(() => maintenanceSchedules.id, { onDelete: "cascade" }).notNull(),
});

export const serviceLineItems = pgTable("service_line_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  serviceEntryId: uuid("service_entry_id").references(() => serviceEntries.id, { onDelete: "cascade" }).notNull(),
  type: text("type").notNull(), // parts, labour, fee, discount, tax
  description: text("description").notNull(),
  amountCents: integer("amount_cents").notNull(),
});

export const expenses = pgTable("expenses", {
  id: uuid("id").primaryKey().defaultRandom(),
  vehicleId: uuid("vehicle_id").references(() => vehicles.id, { onDelete: "cascade" }).notNull(),
  date: date("date").notNull(),
  category: text("category").notNull(), // insurance, registration, fuel, wash
  notes: text("notes"),
  amountCents: integer("amount_cents").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const attachments = pgTable("attachments", {
  id: uuid("id").primaryKey().defaultRandom(),
  serviceEntryId: uuid("service_entry_id").references(() => serviceEntries.id, { onDelete: "cascade" }).notNull(),
  storageKey: text("storage_key").notNull(),
  originalFilename: text("original_filename").notNull(),
  mimeType: text("mime_type").notNull(),
  byteSize: integer("byte_size").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
