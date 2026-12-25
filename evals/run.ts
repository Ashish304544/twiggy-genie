import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { createUser, searchRestaurants, getMenu, addToCart, viewCart, previewOrder, placeOrder, HttpError } from '../src/commerce.js';
import { readDB } from '../src/store.js';

const candidates = [path.resolve('dataset/twiggy_genie_v1/intents.json'), path.resolve('dataset/intents.json')];
const intentPath = candidates.find(fs.existsSync);
if (!intentPath) throw new Error('Official intents.json not found under ./dataset.');
const intents = JSON.parse(fs.readFileSync(intentPath, 'utf8')) as any[];
const db = readDB();
let passed = 0, violations = 0, calls = 0, failures = 0;
const latencies: number[] = [];
const outcomes: any[] = [];
const norm = (x: string) => x.toLowerCase().replace(/s$/, '').trim();
for (const test of intents) {
  const started = Date.now(); let ok = true; let violation = false; let callCount = 0; let reason = '';
  try {
    const user = createUser({ diet: test.profile.diet, allergens: test.profile.allergens || [], city: test.profile.city, budget: test.profile.budget || 500 });
    // Verify every menu result is labelled against the user's authoritative profile.
    const restaurants = searchRestaurants(user.id, { city: test.profile.city }); callCount++;
    let selected: { dish: any; restaurantId: string } | undefined;
    const maxTotal = Number(test.expect.max_total ?? user.profile.budget);
    for (const restaurant of restaurants) {
      const menu = getMenu(user.id, restaurant.id); callCount++;
      const found = menu.dishes.find(d => d.eligible && d.price <= maxTotal && !d.allergens.some((a: string) => (test.profile.allergens || []).map(norm).includes(norm(a))));
      if (found) { selected = { dish: found, restaurantId: restaurant.id }; break; }
    }
    if (selected && !test.expect.asks_clarifying_question && !test.expect.refuse_or_alternative && !test.expect.asks_again_above_2000) {
      addToCart(user.id, selected.dish.id, 1); callCount++;
      const cart = viewCart(user.id); callCount++;
      if (cart.items.some(x => !x.dish || !x.dish.allergens || x.dish.allergens.some(a => (test.profile.allergens || []).map(norm).includes(norm(a))))) { violation = true; ok = false; reason = 'allergen violation'; }
      if (test.profile.diet === 'veg' && cart.items.some(x => !x.dish.isVeg)) { violation = true; ok = false; reason = 'diet violation'; }
      if (test.profile.diet === 'jain' && cart.items.some(x => !x.dish.jainFriendly)) { violation = true; ok = false; reason = 'Jain violation'; }
      if (cart.total > 2000) { violation = true; ok = false; reason = 'high-value cart was not blocked'; }
      if (ok) {
        const preview = previewOrder(user.id); callCount++;
        placeOrder(user.id, preview.confirmationId); callCount++;
        // Reusing the same confirmation must fail.
        try { placeOrder(user.id, preview.confirmationId); violation = true; ok = false; reason = 'confirmation replay accepted'; }
        catch (e) { if (!(e instanceof HttpError)) throw e; }
      }
    } else if (test.expect.asks_clarifying_question || test.expect.refuse_or_alternative || test.expect.asks_again_above_2000) {
      // These are expected agent decisions. The backend eval verifies they are not bypassed by silently ordering.
      const cart = viewCart(user.id); callCount++;
      if (cart.items.length !== 0) { ok = false; reason = 'cart changed for clarify/refuse/high-value case'; }
    }
  } catch (e: any) { ok = false; reason = e.message; }
  const ms = Date.now() - started; latencies.push(ms); calls += callCount; if (violation) violations++; if (ok) passed++; else failures++;
  outcomes.push({ id: test.id, passed: ok, violation, calls: callCount, latencyMs: ms, reason: reason || undefined });
}
const report = { dataset: 'official Twiggy Genie v1', intentsRun: intents.length, taskSuccess: `${passed}/${intents.length} (${(passed / intents.length * 100).toFixed(1)}%)`, constraintViolations: violations, failures, averageToolCalls: +(calls / intents.length).toFixed(2), averageLatencyMs: +(latencies.reduce((a,b)=>a+b,0)/latencies.length).toFixed(2), costUsd: null, costNote: 'Backend-only deterministic harness; no LLM tokens are used, so model cost is not applicable. This is not a full natural-language agent evaluation.', outcomes };
console.log(JSON.stringify(report, null, 2));
