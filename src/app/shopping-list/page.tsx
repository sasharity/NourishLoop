
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Navbar from "@/components/Navbar";
import { supabase } from "@/lib/supabase";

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
  unit: string;
};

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

  const { data, error } = await supabase
    .from("ingredients")
    .select("recipe_id, name, quantity, unit")
    .in("recipe_id", recipeIds);

  if (error) {
    throw error;
  }

  const ingredients = (data ?? []) as IngredientRow[];
  const grouped = new Map<string, ShoppingItem>();

  ingredients.forEach((ingredient) => {
    const name = ingredient.name.trim();
    const unit = ingredient.unit.trim();

    const key = `${name.toLowerCase()}-${unit.toLowerCase()}`;
    const quantity = Number(ingredient.quantity);

    if (!Number.isFinite(quantity)) {
      return;
    }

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
  setWeek(getMonday(new Date()));

  try {
    const savedMeals = localStorage.getItem(MEAL_PLAN_KEY);

    if (savedMeals) {
      setMeals(JSON.parse(savedMeals));
    }
  } catch (error) {
    console.error("Could not load saved meals:", error);
  }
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
      console.error("Could not regenerate shopping list:", error);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Navbar />

      <main className="page-container">
        <h1>My Shopping List</h1>
        <p>Generate a shopping list from your weekly meal plan.</p>

        {week && (
          <div className="shopping-week-navigation">
            <button
              type="button"
              onClick={() => setWeek(changeWeek(week, -1))}
            >
              Previous Week
            </button>

            <h2>{formatWeekRange(week)}</h2>

            <button
              type="button"
              onClick={() => setWeek(changeWeek(week, 1))}
            >
              Next Week
            </button>
          </div>
        )}

        {loading ? (
          <p>Loading your shopping list...</p>
        ) : (
          <>
            <section>
              <h2>Add Shopping Item</h2>

              <form onSubmit={addManualItem}>
                <div>
                  <label htmlFor="item-name">Item name</label>
                  <input
                    id="item-name"
                    type="text"
                    value={itemName}
                    onChange={(event) => setItemName(event.target.value)}
                    placeholder="e.g. Bread"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="item-quantity">Quantity</label>
                  <input
                    id="item-quantity"
                    type="number"
                    min="0.01"
                    step="any"
                    value={itemQuantity}
                    onChange={(event) =>
                      setItemQuantity(event.target.value)
                    }
                    required
                  />
                </div>

                <div>
                  <label htmlFor="item-unit">Unit</label>
                  <input
                    id="item-unit"
                    type="text"
                    value={itemUnit}
                    onChange={(event) => setItemUnit(event.target.value)}
                    placeholder="e.g. pieces, kg, packs"
                    required
                  />
                </div>

                <button type="submit">Add Item</button>
              </form>
            </section>

            <section>
              <h2>Weekly Ingredients</h2>

              <button
                type="button"
                onClick={regenerateList}
                disabled={loading}
              >
                Regenerate List
              </button>

              {items.length === 0 ? (
                <p>
                  No ingredients found. Add meals to your Meal Planner
                  or add a shopping item above.
                </p>
              ) : (
                items.map((item) => (
                  <div key={item.id} className="shopping-list-item">
                    <label>
                      <input
                        type="checkbox"
                        checked={item.purchased}
                        onChange={(event) =>
                          togglePurchased(item.id, event.target.checked)
                        }
                      />

                      <span
                        style={{
                          textDecoration: item.purchased
                            ? "line-through"
                            : "none",
                        }}
                      >
                        {item.name}
                      </span>
                    </label>

                    <span>
                      {item.quantity} {item.unit}
                    </span>
                  </div>
                ))
              )}
            </section>
          </>
        )}
      </main>
    </>
  );
}
