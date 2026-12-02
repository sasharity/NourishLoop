
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import { supabase } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/client";

type Meal = {
  id: string;
  recipeId: string;
  date: string;
  type: string;
};

type ShoppingItem = {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  purchased: boolean;
  manual: boolean;
};

type IngredientRow = {
  recipe_id: string;
  name: string;
  quantity: string | number;
};

function parseIngredientQuantity(raw: string | number | null | undefined): {
  quantity: number;
  unit: string;
} {
  if (raw == null) {
    return { quantity: 1, unit: "" };
  }

  if (typeof raw === "number") {
    return {
      quantity: Number.isFinite(raw) ? raw : 1,
      unit: "",
    };
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return { quantity: 1, unit: "" };
  }

  // Match mixed fraction ("1 1/2"), simple fraction ("1/2"), or decimal/integer ("2.5", "3")
  const match = trimmed.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)\s*(.*)$/);
  if (!match) {
    return { quantity: 1, unit: trimmed };
  }

  const [, numPart, rest] = match;
  let quantity = 1;

  if (numPart.includes(" ")) {
    const [whole, frac] = numPart.split(/\s+/);
    const [num, den] = frac.split("/").map(Number);
    quantity = Number(whole) + (den ? num / den : 0);
  } else if (numPart.includes("/")) {
    const [num, den] = numPart.split("/").map(Number);
    quantity = den ? num / den : 1;
  } else {
    quantity = Number(numPart);
  }

  return {
    quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 1,
    unit: rest.trim(),
  };
}

const MEAL_PLAN_KEY = "nourish-loop-meal-plan";
const SHOPPING_LIST_KEY = "nourish-loop-shopping-list";

function getDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;
}

function getMonday(date: Date) {
  const monday = new Date(date);
  monday.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  monday.setHours(0, 0, 0, 0);
  return monday;
}

function changeWeek(date: Date, numberOfWeeks: number) {
  const newDate = new Date(date);
  newDate.setDate(newDate.getDate() + numberOfWeeks * 7);
  return newDate;
}

function formatWeekRange(date: Date) {
  const sunday = new Date(date);
  sunday.setDate(date.getDate() + 6);

  const options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    year: "numeric",
  };

  return `${date.toLocaleDateString("en-GB", options)} - ${sunday.toLocaleDateString(
    "en-GB",
    options
  )}`;
}

async function generateShoppingItems(
  selectedWeek: Date,
  meals: Meal[]
): Promise<ShoppingItem[]> {
  const weekDates = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(selectedWeek);
    date.setDate(selectedWeek.getDate() + index);
    return getDateKey(date);
  });

  const weekMeals = meals.filter((meal) =>
    weekDates.includes(meal.date)
  );

  const recipeIds = [
    ...new Set(weekMeals.map((meal) => meal.recipeId)),
  ];

  if (recipeIds.length === 0) {
    return [];
  }

  const supabaseClient = createClient();
  const { data, error } = await supabaseClient
    .from("ingredients")
    .select("recipe_id, name, quantity")
    .in("recipe_id", recipeIds);

  if (error) {
    throw error;
  }

  const ingredients = (data ?? []) as IngredientRow[];
  const grouped = new Map<string, ShoppingItem>();

  ingredients.forEach((ingredient) => {
    const name = (ingredient.name ?? "").trim();
    if (!name) return;
    const { quantity, unit } = parseIngredientQuantity(ingredient.quantity);

    const key = `${name.toLowerCase()}-${unit.toLowerCase()}`;

    if (grouped.has(key)) {
      grouped.get(key)!.quantity += quantity;
    } else {
      grouped.set(key, {
        id: key,
        name,
        quantity,
        unit,
        purchased: false,
        manual: false,
      });
    }
  });

  return Array.from(grouped.values());
}

export default function ShoppingListPage() {
  const [meals, setMeals] = useState<Meal[]>([]);
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [week, setWeek] = useState<Date | null>(null);

  const [itemName, setItemName] = useState("");
  const [itemQuantity, setItemQuantity] = useState("1");
  const [itemUnit, setItemUnit] = useState("");

  useEffect(() => {
    let active = true;

    async function initClientState() {
      await Promise.resolve();
      if (!active) return;

      setWeek(getMonday(new Date()));

      try {
        const client = createClient();
        const { data, error } = await client
          .from("meal_plans")
          .select("id, recipe_id, date, type");

        if (error) {
          console.error("Could not load saved meals:", error.message);
        } else if (active && data) {
          setMeals(
            data.map((row) => ({
              id: row.id,
              recipeId: row.recipe_id,
              date: row.date,
              type: row.type,
            }))
          );
        }
      } catch (error) {
        console.error("Could not load saved meals:", error);
      }
    }

    initClientState();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!week) return;

    const selectedWeek = week;
    let cancelled = false;

    async function loadIngredients() {
      setLoading(true);

      const weekKey = getDateKey(selectedWeek);

      try {
        const savedLists = localStorage.getItem(SHOPPING_LIST_KEY);
        const shoppingLists = savedLists
          ? (JSON.parse(savedLists) as Record<string, ShoppingItem[]>)
          : {};

        if (shoppingLists[weekKey]) {
          if (!cancelled) {
            setItems(shoppingLists[weekKey]);
          }
          return;
        }

        const generatedItems = await generateShoppingItems(
          selectedWeek,
          meals
        );

        if (cancelled) return;

        setItems(generatedItems);

        shoppingLists[weekKey] = generatedItems;

        localStorage.setItem(
          SHOPPING_LIST_KEY,
          JSON.stringify(shoppingLists)
        );
      } catch (error) {
        console.error("Could not load shopping list:", error);

        if (!cancelled) {
          setItems([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadIngredients();

    return () => {
      cancelled = true;
    };
  }, [meals, week]);

  function saveItemsForWeek(updatedItems: ShoppingItem[]) {
    if (!week) return;

    const weekKey = getDateKey(week);

    try {
      const savedLists = localStorage.getItem(SHOPPING_LIST_KEY);
      const shoppingLists = savedLists
        ? (JSON.parse(savedLists) as Record<string, ShoppingItem[]>)
        : {};

      shoppingLists[weekKey] = updatedItems;

      localStorage.setItem(
        SHOPPING_LIST_KEY,
        JSON.stringify(shoppingLists)
      );
    } catch (error) {
      console.error("Could not save shopping list:", error);
    }
  }

  function togglePurchased(itemId: string, purchased: boolean) {
    const updatedItems = items.map((item) =>
      item.id === itemId ? { ...item, purchased } : item
    );

    setItems(updatedItems);
    saveItemsForWeek(updatedItems);
  }

  function removeItem(itemId: string) {
    const updatedItems = items.filter((item) => item.id !== itemId);
    setItems(updatedItems);
    saveItemsForWeek(updatedItems);
  }

  function clearPurchased() {
    const updatedItems = items.filter((item) => !item.purchased);
    setItems(updatedItems);
    saveItemsForWeek(updatedItems);
  }

  function addManualItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = itemName.trim();
    const quantity = Number(itemQuantity);
    const unit = itemUnit.trim();

    if (!name || !Number.isFinite(quantity) || quantity <= 0 || !unit) {
      return;
    }

    const newItem: ShoppingItem = {
      id: `manual-${Date.now()}`,
      name,
      quantity,
      unit,
      purchased: false,
      manual: true,
    };

    const updatedItems = [...items, newItem];

    setItems(updatedItems);
    saveItemsForWeek(updatedItems);

    setItemName("");
    setItemQuantity("1");
    setItemUnit("");
  }

  async function regenerateList() {
    if (!week) return;

    setLoading(true);

    const weekKey = getDateKey(week);

    try {
      const generatedItems = await generateShoppingItems(week, meals);

      // Find the previous items for this week.
      const savedLists = localStorage.getItem(SHOPPING_LIST_KEY);
      const shoppingLists = savedLists
        ? (JSON.parse(savedLists) as Record<string, ShoppingItem[]>)
        : {};

      const previousItems = shoppingLists[weekKey] ?? items;

      // Keep the purchased status of matching generated ingredients.
      const previousGeneratedItems = new Map(
        previousItems
          .filter((item) => !item.manual)
          .map((item) => [item.id, item])
      );

      const updatedGeneratedItems = generatedItems.map((item) => {
        const previousItem = previousGeneratedItems.get(item.id);

        return {
          ...item,
          purchased: previousItem?.purchased ?? false,
        };
      });

      // Keep all manually added items.
      const manualItems = previousItems.filter((item) => item.manual);

      const updatedItems = [
        ...updatedGeneratedItems,
        ...manualItems,
      ];

      setItems(updatedItems);

      shoppingLists[weekKey] = updatedItems;

      localStorage.setItem(
        SHOPPING_LIST_KEY,
        JSON.stringify(shoppingLists)
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : typeof error === "object" && error !== null && "message" in error
            ? String((error as { message: unknown }).message)
            : JSON.stringify(error);
      console.error("Could not regenerate shopping list:", message, error);
    } finally {
      setLoading(false);
    }
  }

  const purchasedCount = items.filter((item) => item.purchased).length;
  const progressPercent =
    items.length > 0 ? Math.round((purchasedCount / items.length) * 100) : 0;

  return (
    <>
      <Navbar />

      <main className="page-container space-y-6 pb-28">
        <header>
          <span className="eyebrow">WEEKLY GROCERIES</span>
          <h1 className="text-3xl font-bold text-emerald-950">
            My Shopping List
          </h1>
          <p className="text-sm text-gray-600">
            Automatically gathered from your weekly meal plan, plus any extra
            items you add.
          </p>
        </header>

        {week && (
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl border border-gray-200 bg-white p-3 shadow-xs">
            <button
              type="button"
              onClick={() => setWeek(changeWeek(week, -1))}
              className="justify-self-start whitespace-nowrap rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-800 transition hover:bg-gray-50 sm:px-3 sm:text-sm"
            >
              ← Previous
            </button>

            <strong className="whitespace-nowrap text-center text-xs font-semibold text-emerald-900 sm:text-base">
              {formatWeekRange(week)}
            </strong>

            <button
              type="button"
              onClick={() => setWeek(changeWeek(week, 1))}
              className="justify-self-end whitespace-nowrap rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-800 transition hover:bg-gray-50 sm:px-3 sm:text-sm"
            >
              Next →
            </button>
          </div>
        )}

        {loading ? (
          <div className="state-card">
            <p>Loading your shopping list...</p>
          </div>
        ) : (
          <>
            {/* Add Shopping Item */}
            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs">
              <h2 className="!mb-4 text-lg font-bold text-emerald-950">
                Add Shopping Item
              </h2>

              <form
                onSubmit={addManualItem}
                className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end"
              >
                <div>
                  <label
                    htmlFor="item-name"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-emerald-900"
                  >
                    Item name
                  </label>
                  <input
                    id="item-name"
                    type="text"
                    value={itemName}
                    onChange={(event) => setItemName(event.target.value)}
                    placeholder="e.g. Sourdough bread"
                    required
                    className="h-11 w-full rounded-xl border border-gray-200 bg-gray-50/60 px-3.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="item-quantity"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-emerald-900"
                  >
                    Quantity
                  </label>
                  <input
                    id="item-quantity"
                    type="number"
                    min="0.01"
                    step="any"
                    value={itemQuantity}
                    onChange={(event) => setItemQuantity(event.target.value)}
                    required
                    className="h-11 w-full rounded-xl border border-gray-200 bg-gray-50/60 px-3.5 text-sm text-gray-900 focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="item-unit"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-emerald-900"
                  >
                    Unit
                  </label>
                  <input
                    id="item-unit"
                    type="text"
                    value={itemUnit}
                    onChange={(event) => setItemUnit(event.target.value)}
                    placeholder="e.g. pcs, kg, g"
                    required
                    className="h-11 w-full rounded-xl border border-gray-200 bg-gray-50/60 px-3.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="h-11 rounded-xl bg-emerald-900 px-5 text-sm font-semibold text-white transition hover:bg-emerald-800"
                >
                  + Add Item
                </button>
              </form>
            </section>

            {/* Weekly Ingredients */}
            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-emerald-950">
                    Weekly Ingredients
                  </h2>
                  <p className="mt-0.5 text-xs text-gray-600">
                    {items.length === 0
                      ? "No items for this week yet"
                      : `${purchasedCount} of ${items.length} items checked off`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {purchasedCount > 0 && (
                    <button
                      type="button"
                      onClick={clearPurchased}
                      className="rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-50"
                    >
                      Clear Checked
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={regenerateList}
                    disabled={loading}
                    className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100"
                  >
                    ↻ Regenerate List
                  </button>
                </div>
              </div>

              {items.length > 0 && (
                <div className="mb-4">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-100">
                    <div
                      className="h-full rounded-full bg-emerald-800 transition-all duration-300"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>
              )}

              {items.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50/60 px-6 py-10 text-center">
                  <p className="text-sm font-medium text-gray-700">
                    No ingredients found for this week.
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    Plan meals in your Meal Planner or add a custom item above.
                  </p>
                  <Link
                    href="/meal-planner"
                    className="mt-4 inline-flex items-center rounded-xl bg-emerald-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800"
                  >
                    Go to Meal Planner →
                  </Link>
                </div>
              ) : (
                <ul className="space-y-2">
                  {items.map((item) => (
                    <li
                      key={item.id}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 transition ${
                        item.purchased
                          ? "border-emerald-100 bg-emerald-50/40"
                          : "border-gray-200 bg-white hover:border-emerald-300"
                      }`}
                    >
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                        <input
                          type="checkbox"
                          checked={item.purchased}
                          onChange={(event) =>
                            togglePurchased(item.id, event.target.checked)
                          }
                          className="h-4 w-4 shrink-0 cursor-pointer rounded border-gray-300 accent-emerald-900"
                        />

                        <span
                          className={`truncate text-sm font-medium ${
                            item.purchased
                              ? "text-gray-500 line-through"
                              : "text-gray-900"
                          }`}
                        >
                          {item.name}
                        </span>

                        {item.manual && (
                          <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-stone-600">
                            Custom
                          </span>
                        )}
                      </label>

                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            item.purchased
                              ? "bg-gray-100 text-gray-500"
                              : "bg-emerald-50 text-emerald-900"
                          }`}
                        >
                          {item.quantity} {item.unit}
                        </span>

                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label={`Remove ${item.name}`}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-sm font-bold text-gray-400 transition hover:bg-red-50 hover:text-red-600"
                        >
                          ×
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
    </>
  );
}
