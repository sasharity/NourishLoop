
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import RecipeCard from "@/components/RecipeCard";
import { useFavorites } from "@/components/FavoritesProvider";
import { createClient } from "@/lib/supabase/client";
import type { Recipe } from "@/data/recipes";

export default function FavoritesPage() {
  const { favorites } = useFavorites();

  const [savedRecipes, setSavedRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadFavorites() {
      setLoading(true);
      setLoadError("");

      if (favorites.length === 0) {
        setSavedRecipes([]);
        setLoading(false);
        return;
      }

      const supabase = createClient();

      const { data, error } = await supabase
        .from("recipes")
        .select("*")
        .in("id", favorites)
        .order("title");

      if (cancelled) return;

      if (error) {
        console.error("Could not load favorite recipes:", error.message);
        setLoadError("Unable to load your saved recipes. Please try again.");
        setLoading(false);
        return;
      }

      const formatted = (data ?? []).map((row) => ({
        ...row,
        prepTime: Number(row.prepTime ?? row.prep_time ?? 0),
        cookTime: Number(row.cookTime ?? row.cook_time ?? 0),
        ingredients: [],
        instructions: [],
      })) as Recipe[];

      setSavedRecipes(formatted);
      setLoading(false);
    }

    loadFavorites();

    return () => {
      cancelled = true;
    };
  }, [favorites]);

  return (
    <>
      <Navbar />

      <main className="page-container">
        <section className="library-heading">
          <span className="eyebrow">YOUR PERSONAL COLLECTION</span>
          <h1>My Favorites</h1>
          <p>Your saved recipes, all in one place.</p>
        </section>

        <section className="library-results">
          <div className="section-heading">
            <h2>
              {savedRecipes.length}{" "}
              {savedRecipes.length === 1 ? "saved recipe" : "saved recipes"}
            </h2>

            <Link href="/recipes" className="text-link">
              Explore recipes →
            </Link>
          </div>

          {loading ? (
            <div className="state-card">
              <h3>Loading favorites...</h3>
            </div>
          ) : loadError ? (
            <div className="state-card">
              <h3>{loadError}</h3>
            </div>
          ) : savedRecipes.length === 0 ? (
            <div className="state-card">
              <div className="empty-favorite-icon">♡</div>
              <h3>No saved recipes yet</h3>
              <p>
                Browse the recipe library and tap the heart icon to save
                your favourites.
              </p>
              <Link href="/recipes" className="primary-button">
                Explore recipes
              </Link>
            </div>
          ) : (
            <div className="recipe-grid">
              {savedRecipes.map((recipe) => (
                <RecipeCard key={recipe.id} recipe={recipe} />
              ))}
            </div>
          )}
        </section>
      </main>
    </>
  );
}
