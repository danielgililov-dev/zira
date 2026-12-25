import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { promises as fs } from "node:fs";
import path from "node:path";
import { DATA_DIR } from "./datadir";
import type { PlanKey, ToolKey } from "./plans";
import { SUPABASE_URL } from "./supabase/env";

export interface Profile {
  id: string;
  email: string | null;
  plan: PlanKey | null;
  subscription_status: string | null;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  current_period_end: string | null;
  /** When a cancelled subscription ends (it stays active until then); null while it renews. */
  cancel_at: string | null;
  /** A plan change Stripe will make at next_plan_at (downgrades wait for the renewal). */
  next_plan: PlanKey | null;
  next_plan_at: string | null;
  monthly_credits: number;
  bonus_credits: number;
  /** Extra credits from packs run out on this date (12 months after the latest pack). Null: they never expire. */
  bonus_expires_at: string | null;
  granted_plan: PlanKey | null;
  onboarded: boolean;
  created_at: string;
}

export type GenStatus = "queued" | "running" | "succeeded" | "failed";

export interface GenOutput {
  url: string;
  kind: "image" | "video" | "text";
  text?: string;
  /** Videos made with captions on: whether they were drawn ("no-speech": nobody talks in it). */
  captioned?: "yes" | "no-speech" | "failed";
}

export interface Generation {
  id: string;
  user_id: string;
  tool: ToolKey;
  status: GenStatus;
  name: string | null;
  prompt: string;
  params: Record<string, unknown>;
  credits: number;
  refunded: boolean;
  provider: string;
  provider_state: Record<string, unknown>;
  output: GenOutput | null;
  error: string | null;
  created_at: string;
  updated_at: string;
}

export type NewGeneration = Pick<Generation, "user_id" | "tool" | "prompt" | "params" | "credits" | "provider"> &
  Partial<Pick<Generation, "name" | "status" | "provider_state" | "output">>;

export interface Spent {
  balance: number;
  fromMonthly: number;
}

export interface Store {
  /** Returns the profile, creating an empty one (no credits) the first time. */
  profile(id: string, email: string | null): Promise<Profile>;
  profileByCustomer(customerId: string): Promise<Profile | null>;
  updateProfile(id: string, patch: Partial<Omit<Profile, "id" | "monthly_credits" | "bonus_credits">>): Promise<void>;
  /** New balance (-1 when there aren't enough credits; nothing changes then) and how much came from monthly credits. */
  spend(id: string, amount: number, reason: string, ref: string): Promise<Spent>;
  /** Adds credits once per ref. reset=true replaces the monthly bucket (a new paid month). */
  grant(id: string, amount: number, bucket: "monthly" | "bonus", reset: boolean, reason: string, ref: string): Promise<number>;
  createGeneration(g: NewGeneration): Promise<Generation>;
  updateGeneration(id: string, patch: Partial<Generation>): Promise<Generation>;
  /** Updates only if the row is unchanged since it was read (its updated_at still matches); null if someone else won. */
  updateGenerationIf(id: string, updatedAt: string, patch: Partial<Generation>): Promise<Generation | null>;
  getGeneration(userId: string, id: string): Promise<Generation | null>;
  listGenerations(userId: string, opts?: { tool?: ToolKey; status?: GenStatus; limit?: number }): Promise<Generation[]>;
  deleteGeneration(userId: string, id: string): Promise<void>;
  /** USD sent to paid AI providers since this time (generations that weren't refunded). */
  providerSpendSince(sinceIso: string): Promise<number>;
}

function sumCost(rows: { params: unknown }[]) {
  return rows.reduce((t, r) => t + (Number((r.params as { cost_usd?: number } | null)?.cost_usd) || 0), 0);
}

// ------------------------------------------------------------------ Supabase (production)

class SupabaseStore implements Store {
  constructor(private db: SupabaseClient) {}

  async profile(id: string, email: string | null): Promise<Profile> {
    const { data, error } = await this.db.from("profiles").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    if (data) return data as Profile;
    // The sign-up trigger normally creates it; this covers accounts made before the schema was installed.
    await this.db.from("profiles").upsert({ id, email, bonus_credits: 0 }, { onConflict: "id", ignoreDuplicates: true });
    const again = await this.db.from("profiles").select("*").eq("id", id).single();
    if (again.error) throw again.error;
    return again.data as Profile;
  }
  async profileByCustomer(customerId: string) {
    const { data, error } = await this.db.from("profiles").select("*").eq("stripe_customer_id", customerId).maybeSingle();
    if (error) throw error;
    return (data as Profile) ?? null;
  }
  async updateProfile(id: string, patch: Partial<Profile>) {
    const { error } = await this.db.from("profiles").update(patch).eq("id", id);
    if (error) throw error;
  }
  async spend(id: string, amount: number, reason: string, ref: string) {
    const { data, error } = await this.db.rpc("zira_spend", { p_user: id, p_amount: amount, p_reason: reason, p_ref: ref });
    if (error) throw error;
    const row = (Array.isArray(data) ? data[0] : data) as { balance: number; from_monthly: number };
    return { balance: row.balance, fromMonthly: row.from_monthly };
  }
  async grant(id: string, amount: number, bucket: "monthly" | "bonus", reset: boolean, reason: string, ref: string) {
    const { data, error } = await this.db.rpc("zira_grant", {
      p_user: id, p_amount: amount, p_bucket: bucket, p_reset: reset, p_reason: reason, p_ref: ref,
    });
    if (error) throw error;
    return data as number;
  }
  async providerSpendSince(sinceIso: string) {
    const { data, error } = await this.db
      .from("generations")
      .select("params")
      .gte("created_at", sinceIso)
      .neq("provider", "mock")
      .eq("refunded", false);
    if (error) throw error;
    return sumCost(data ?? []);
  }
  async createGeneration(g: NewGeneration) {
    const { data, error } = await this.db.from("generations").insert(g).select("*").single();
    if (error) throw error;
    return data as Generation;
  }
  async updateGeneration(id: string, patch: Partial<Generation>) {
    const { data, error } = await this.db
      .from("generations")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw error;
    return data as Generation;
  }
  async updateGenerationIf(id: string, updatedAt: string, patch: Partial<Generation>) {
    const { data, error } = await this.db
      .from("generations")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("updated_at", updatedAt)
      .select("*")
      .maybeSingle();
    if (error) throw error;
    return (data as Generation) ?? null;
  }
  async getGeneration(userId: string, id: string) {
    const { data, error } = await this.db.from("generations").select("*").eq("id", id).eq("user_id", userId).maybeSingle();
    if (error) throw error;
    return (data as Generation) ?? null;
  }
  async listGenerations(userId: string, opts: { tool?: ToolKey; status?: GenStatus; limit?: number } = {}) {
    let q = this.db.from("generations").select("*").eq("user_id", userId).neq("tool", "agent");
    if (opts.tool) q = q.eq("tool", opts.tool);
    if (opts.status) q = q.eq("status", opts.status);
    const { data, error } = await q.order("created_at", { ascending: false }).limit(opts.limit ?? 60);
    if (error) throw error;
    return data as Generation[];
  }
  async deleteGeneration(userId: string, id: string) {
    const { error } = await this.db.from("generations").delete().eq("id", id).eq("user_id", userId);
    if (error) throw error;
  }
}

// ------------------------------------------------------------------ local JSON file (development only)

interface FileData {
  profiles: Record<string, Profile>;
  ledger: { user_id: string; delta: number; reason: string; ref: string; balance_after: number; created_at: string }[];
  generations: Generation[];
}

class FileStore implements Store {
  private file = path.join(DATA_DIR, "zira.json");
  private chain: Promise<unknown> = Promise.resolve();

  private async read(): Promise<FileData> {
    try {
      return JSON.parse(await fs.readFile(this.file, "utf8")) as FileData;
    } catch {
      return { profiles: {}, ledger: [], generations: [] };
    }
  }
  /** Serialises every change so two requests can't spend the same credits. */
  private tx<T>(fn: (d: FileData) => T | Promise<T>): Promise<T> {
    const run = this.chain.then(async () => {
      const d = await this.read();
      const out = await fn(d);
      await fs.mkdir(path.dirname(this.file), { recursive: true });
      await fs.writeFile(this.file, JSON.stringify(d, null, 1));
      return out;
    });
    this.chain = run.catch(() => undefined);
    return run;
  }
  private ensure(d: FileData, id: string, email: string | null): Profile {
    if (!d.profiles[id]) {
      const now = new Date().toISOString();
      d.profiles[id] = {
        id, email, plan: null, subscription_status: null, stripe_customer_id: null, stripe_subscription_id: null,
        current_period_end: null, cancel_at: null, next_plan: null, next_plan_at: null, monthly_credits: 0, bonus_credits: 0, bonus_expires_at: null, granted_plan: null, onboarded: false, created_at: now,
      };
    }
    return d.profiles[id];
  }

  profile(id: string, email: string | null) {
    return this.tx((d) => ({ ...this.ensure(d, id, email) }));
  }
  async profileByCustomer(customerId: string) {
    const d = await this.read();
    return Object.values(d.profiles).find((p) => p.stripe_customer_id === customerId) ?? null;
  }
  async updateProfile(id: string, patch: Partial<Profile>) {
    await this.tx((d) => {
      Object.assign(this.ensure(d, id, null), patch);
    });
  }
  spend(id: string, amount: number, reason: string, ref: string) {
    return this.tx((d) => {
      const p = this.ensure(d, id, null);
      if (p.monthly_credits + p.bonus_credits < amount) return { balance: -1, fromMonthly: 0 };
      const fromMonthly = Math.min(p.monthly_credits, amount);
      p.monthly_credits -= fromMonthly;
      p.bonus_credits -= amount - fromMonthly;
      const bal = p.monthly_credits + p.bonus_credits;
      d.ledger.push({ user_id: id, delta: -amount, reason, ref, balance_after: bal, created_at: new Date().toISOString() });
      return { balance: bal, fromMonthly };
    });
  }
  grant(id: string, amount: number, bucket: "monthly" | "bonus", reset: boolean, reason: string, ref: string) {
    return this.tx((d) => {
      const p = this.ensure(d, id, null);
      if (!d.ledger.some((l) => l.ref === ref)) {
        const before = p.monthly_credits + p.bonus_credits;
        if (bucket === "monthly") p.monthly_credits = reset ? amount : p.monthly_credits + amount;
        else p.bonus_credits += amount;
        const bal = p.monthly_credits + p.bonus_credits;
        d.ledger.push({ user_id: id, delta: bal - before, reason, ref, balance_after: bal, created_at: new Date().toISOString() });
      }
      return p.monthly_credits + p.bonus_credits;
    });
  }
  createGeneration(g: NewGeneration) {
    return this.tx((d) => {
      const now = new Date().toISOString();
      const row: Generation = {
        id: crypto.randomUUID(), status: "queued", name: null, provider_state: {}, output: null, error: null,
        refunded: false, created_at: now, updated_at: now, ...g,
      };
      d.generations.unshift(row);
      return row;
    });
  }
  updateGeneration(id: string, patch: Partial<Generation>) {
    return this.tx((d) => {
      const g = d.generations.find((x) => x.id === id);
      if (!g) throw new Error(`generation ${id} not found`);
      Object.assign(g, patch, { updated_at: new Date().toISOString() });
      return { ...g };
    });
  }
  async providerSpendSince(sinceIso: string) {
    const d = await this.read();
    return sumCost(d.generations.filter((g) => g.created_at >= sinceIso && g.provider !== "mock" && !g.refunded));
  }
  updateGenerationIf(id: string, updatedAt: string, patch: Partial<Generation>) {
    return this.tx((d) => {
      const g = d.generations.find((x) => x.id === id);
      if (!g || g.updated_at !== updatedAt) return null;
      Object.assign(g, patch, { updated_at: new Date().toISOString() });
      return { ...g };
    });
  }
  async getGeneration(userId: string, id: string) {
    const d = await this.read();
    return d.generations.find((g) => g.id === id && g.user_id === userId) ?? null;
  }
  async listGenerations(userId: string, opts: { tool?: ToolKey; status?: GenStatus; limit?: number } = {}) {
    const d = await this.read();
    return d.generations
      .filter((g) => g.user_id === userId && g.tool !== "agent" && (!opts.tool || g.tool === opts.tool) && (!opts.status || g.status === opts.status))
      .slice(0, opts.limit ?? 60);
  }
  async deleteGeneration(userId: string, id: string) {
    await this.tx((d) => {
      d.generations = d.generations.filter((g) => !(g.id === id && g.user_id === userId));
    });
  }
}

let _store: Store | null = null;

/**
 * Supabase when SUPABASE_SECRET_KEY is set (the service-role / secret key, server only), otherwise a local JSON file
 * in web/.data (development only: a production build refuses to start without the database).
 */
export function getStore(): Store {
  if (_store) return _store;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (SUPABASE_URL && secret) {
    _store = new SupabaseStore(createClient(SUPABASE_URL, secret, { auth: { persistSession: false, autoRefreshToken: false } }));
  } else {
    if (process.env.NODE_ENV === "production" && process.env.ZIRA_ALLOW_NO_AUTH !== "1") {
      throw new Error("SUPABASE_SECRET_KEY is missing: the database isn't configured.");
    }
    _store = new FileStore();
  }
  return _store;
}

export function balance(p: Profile) {
  return p.monthly_credits + p.bonus_credits;
}
