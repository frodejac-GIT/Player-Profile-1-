import {
  pgTable, pgEnum, uuid, text, integer, boolean, timestamp, numeric, jsonb, primaryKey, uniqueIndex, index,
} from "drizzle-orm/pg-core";

// Money is always stored in øre (integer), never as floats.

export const sessionStatus = pgEnum("session_status", ["open", "playing", "finished", "abandoned"]);
export const bookingStatus = pgEnum("booking_status", ["reserved", "confirmed", "cancelled", "released"]);
export const inviteMode = pgEnum("invite_mode", ["open", "closed"]);
export const invitePay = pgEnum("invite_pay", ["host", "split"]);
export const inviteConfirm = pgEnum("invite_confirm", ["now", "reserve"]);
export const rsvp = pgEnum("rsvp", ["going", "maybe", "no"]);
export const tabKind = pgEnum("tab_kind", ["table", "personal"]);
export const tabStatus = pgEnum("tab_status", ["open", "closed", "paid"]);
export const splitMode = pgEnum("split_mode", ["even", "item"]);
export const channel = pgEnum("channel", ["vipps", "sms", "email", "app"]);
export const chipInStatus = pgEnum("chip_in_status", ["pending", "sent", "paid", "declined", "failed", "expired"]);

const created = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const venues = pgTable("venues", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  city: text("city").notNull(),
  country: text("country").notNull(), // ISO 3166-1 alpha-2
  address: text("address"),
  timezone: text("timezone").notNull().default("Europe/Oslo"),
  createdAt: created(),
});

export const machines = pgTable("machines", {
  id: uuid("id").primaryKey().defaultRandom(),
  venueId: uuid("venue_id").notNull().references(() => venues.id),
  lane: integer("lane").notNull(),
  label: text("label"),
  signingKeyId: text("signing_key_id").notNull(), // which secret the machine signs events with
  active: boolean("active").notNull().default(true),
  createdAt: created(),
}, (t) => [uniqueIndex("machines_venue_lane").on(t.venueId, t.lane)]);

export const players = pgTable("players", {
  id: uuid("id").primaryKey().defaultRandom(),
  playerCode: text("player_code").notNull().unique(), // Global Player ID, e.g. FLY-7Q4K-2N9P
  displayName: text("display_name").notNull(),
  email: text("email").unique(),
  phone: text("phone").unique(), // E.164
  isGuest: boolean("is_guest").notNull().default(true),
  homeVenueId: uuid("home_venue_id").references(() => venues.id),
  xp: integer("xp").notNull().default(0),
  points: integer("points").notNull().default(0),
  marketingOptIn: boolean("marketing_opt_in").notNull().default(false),
  replayConsent: boolean("replay_consent").notNull().default(false),
  createdAt: created(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const otpCodes = pgTable("otp_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  destination: text("destination").notNull(), // email or E.164 phone
  codeHash: text("code_hash").notNull(),
  attempts: integer("attempts").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
  createdAt: created(),
}, (t) => [index("otp_destination").on(t.destination)]);

export const gameSessions = pgTable("game_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  machineId: uuid("machine_id").notNull().references(() => machines.id),
  bookingId: uuid("booking_id").references(() => bookings.id),
  game: text("game").notNull().default("501"),
  status: sessionStatus("status").notNull().default("open"),
  maxPlayers: integer("max_players").notNull().default(8),
  startedAt: timestamp("started_at", { withTimezone: true }),
  endedAt: timestamp("ended_at", { withTimezone: true }),
  createdAt: created(),
});

export const sessionPlayers = pgTable("session_players", {
  sessionId: uuid("session_id").notNull().references(() => gameSessions.id),
  seat: integer("seat").notNull(),
  playerId: uuid("player_id").notNull().references(() => players.id),
  joinedAt: created(),
}, (t) => [primaryKey({ columns: [t.sessionId, t.seat] }), uniqueIndex("session_player_once").on(t.sessionId, t.playerId)]);

export const results = pgTable("results", {
  sessionId: uuid("session_id").notNull().references(() => gameSessions.id),
  playerId: uuid("player_id").notNull().references(() => players.id),
  rank: integer("rank").notNull(),
  average: numeric("average", { precision: 5, scale: 2 }).notNull(),
  darts: integer("darts").notNull().default(0),
  count180: integer("count_180").notNull().default(0),
  highestCheckout: integer("highest_checkout").notNull().default(0),
  points: integer("points").notNull().default(0), // loyalty/leaderboard points earned in this game
  stats: jsonb("stats").$type<Record<string, number>>().notNull().default({}),
}, (t) => [primaryKey({ columns: [t.sessionId, t.playerId] })]);

export const replays = pgTable("replays", {
  id: uuid("id").primaryKey().defaultRandom(),
  sessionId: uuid("session_id").notNull().references(() => gameSessions.id),
  playerId: uuid("player_id").notNull().references(() => players.id),
  storageKey: text("storage_key").notNull(), // object storage key, served via signed URL
  durationSeconds: integer("duration_seconds").notNull(),
  highlight: text("highlight"),
  saved: boolean("saved").notNull().default(false),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: created(),
});

export const bookings = pgTable("bookings", {
  id: uuid("id").primaryKey().defaultRandom(),
  venueId: uuid("venue_id").notNull().references(() => venues.id),
  hostPlayerId: uuid("host_player_id").notNull().references(() => players.id),
  concept: text("concept").notNull(), // FLYBY Darts | SHUFL | SHUFL.Tech
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
  partySize: integer("party_size").notNull(),
  status: bookingStatus("status").notNull().default("reserved"),
  priceOre: integer("price_ore").notNull(),
  externalRef: text("external_ref"), // id in the venue's booking system
  createdAt: created(),
});

export const invites = pgTable("invites", {
  id: text("id").primaryKey(), // short, unguessable slug used in share links
  bookingId: uuid("booking_id").notNull().references(() => bookings.id),
  hostPlayerId: uuid("host_player_id").notNull().references(() => players.id),
  theme: text("theme").notNull(),
  mode: inviteMode("mode").notNull(),
  spots: integer("spots").notNull(),
  pay: invitePay("pay").notNull(),
  confirm: inviteConfirm("confirm").notNull(),
  minPlayers: integer("min_players").notNull(),
  deadlineAt: timestamp("deadline_at", { withTimezone: true }).notNull(),
  sharePriceOre: integer("share_price_ore").notNull(),
  message: text("message"),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  createdAt: created(),
});

export const inviteResponses = pgTable("invite_responses", {
  id: uuid("id").primaryKey().defaultRandom(),
  inviteId: text("invite_id").notNull().references(() => invites.id),
  playerId: uuid("player_id").references(() => players.id),
  guestName: text("guest_name"),
  response: rsvp("response").notNull(),
  createdAt: created(),
}, (t) => [index("invite_responses_invite").on(t.inviteId)]);

export const tabs = pgTable("tabs", {
  id: uuid("id").primaryKey().defaultRandom(),
  bookingId: uuid("booking_id").notNull().references(() => bookings.id),
  ownerPlayerId: uuid("owner_player_id").notNull().references(() => players.id),
  kind: tabKind("kind").notNull(),
  status: tabStatus("status").notNull().default("open"),
  posRef: text("pos_ref"), // id in the venue's till system
  createdAt: created(),
});

export const orderItems = pgTable("order_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  tabId: uuid("tab_id").notNull().references(() => tabs.id),
  sku: text("sku").notNull(),
  name: text("name").notNull(),
  unitPriceOre: integer("unit_price_ore").notNull(),
  quantity: integer("quantity").notNull(),
  orderedByPlayerId: uuid("ordered_by_player_id").notNull().references(() => players.id),
  createdAt: created(),
});

export const billSplits = pgTable("bill_splits", {
  id: uuid("id").primaryKey().defaultRandom(),
  tabId: uuid("tab_id").notNull().references(() => tabs.id),
  mode: splitMode("mode").notNull(),
  tone: text("tone").notNull(),
  createdByPlayerId: uuid("created_by_player_id").notNull().references(() => players.id),
  createdAt: created(),
});

export const chipIns = pgTable("chip_ins", {
  id: uuid("id").primaryKey().defaultRandom(),
  splitId: uuid("split_id").notNull().references(() => billSplits.id),
  playerId: uuid("player_id").notNull().references(() => players.id),
  amountOre: integer("amount_ore").notNull(),
  channel: channel("channel").notNull(),
  status: chipInStatus("status").notNull().default("pending"),
  message: text("message").notNull(),
  providerRef: text("provider_ref"), // e.g. Vipps payment reference
  sentAt: timestamp("sent_at", { withTimezone: true }),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  createdAt: created(),
});

export const friendships = pgTable("friendships", {
  requesterId: uuid("requester_id").notNull().references(() => players.id),
  addresseeId: uuid("addressee_id").notNull().references(() => players.id),
  status: text("status").notNull().default("pending"), // pending | accepted | blocked
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.requesterId, t.addresseeId] })]);

export const teams = pgTable("teams", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  createdAt: created(),
});

export const teamMembers = pgTable("team_members", {
  teamId: uuid("team_id").notNull().references(() => teams.id),
  playerId: uuid("player_id").notNull().references(() => players.id),
  role: text("role").notNull().default("member"),
}, (t) => [primaryKey({ columns: [t.teamId, t.playerId] })]);

// Product analytics for the pilot: what players do (scan, join, open replay, save profile, return).
// Keep props free of personal data; link to a player by id only.
export const events = pgTable("events", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(), // qr_join | game_finished | result_viewed | replay_opened | result_shared | profile_saved | leaderboard_viewed
  playerId: uuid("player_id").references(() => players.id),
  venueId: uuid("venue_id").references(() => venues.id),
  sessionId: uuid("session_id"),
  props: jsonb("props").$type<Record<string, string | number | boolean>>().notNull().default({}),
  createdAt: created(),
}, (t) => [index("events_name_time").on(t.name, t.createdAt), index("events_venue_time").on(t.venueId, t.createdAt)]);
