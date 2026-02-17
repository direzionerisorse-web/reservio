"use client";

import Navigation from "@/components/Navigation";
import { useRestaurantStore } from "@/lib/store";
import { t } from "@/lib/locales";
import { useState } from "react";

interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  image?: string;
  allergens?: string[];
  vegetarian: boolean;
}

export default function MenuPage() {
  const { language } = useRestaurantStore();
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  // Menu items di esempio - in produzione verrebbero da Supabase
  const menuItems: MenuItem[] = [
    {
      id: "1",
      name: language === "it" ? "Pasta alla Carbonara" : "Carbonara Pasta",
      description:
        language === "it"
          ? "Pasta fresca con guanciale, uova e pecorino"
          : "Fresh pasta with guanciale, eggs and pecorino",
      price: 14.5,
      category: "pasta",
      vegetarian: false,
      allergens: ["gluten", "eggs", "dairy"],
    },
    {
      id: "2",
      name: language === "it" ? "Risotto ai Funghi" : "Mushroom Risotto",
      description:
        language === "it"
          ? "Risotto cremoso con funghi porcini freschi"
          : "Creamy risotto with fresh porcini mushrooms",
      price: 16.0,
      category: "risotto",
      vegetarian: true,
      allergens: ["dairy"],
    },
    {
      id: "3",
      name: language === "it" ? "Branzino al Forno" : "Baked Sea Bass",
      description:
        language === "it"
          ? "Branzino fresco al forno con limone e erbe"
          : "Fresh sea bass baked with lemon and herbs",
      price: 18.5,
      category: "fish",
      vegetarian: false,
      allergens: ["fish"],
    },
    {
      id: "4",
      name: language === "it" ? "Bistecca di Manzo" : "Beef Steak",
      description:
        language === "it"
          ? "Bistecca fiorentina tagliata al coltello"
          : "Florentine steak sliced to perfection",
      price: 22.0,
      category: "meat",
      vegetarian: false,
      allergens: [],
    },
    {
      id: "5",
      name: language === "it" ? "Insalata Mista" : "Mixed Salad",
      description:
        language === "it"
          ? "Insalata fresca con verdure di stagione"
          : "Fresh salad with seasonal vegetables",
      price: 8.5,
      category: "salads",
      vegetarian: true,
      allergens: [],
    },
    {
      id: "6",
      name: language === "it" ? "Panna Cotta" : "Panna Cotta",
      description:
        language === "it"
          ? "Panna cotta leggera con frutti di bosco"
          : "Light panna cotta with berries",
      price: 7.0,
      category: "desserts",
      vegetarian: true,
      allergens: ["dairy"],
    },
  ];

  const categories = [
    { id: "all", label: language === "it" ? "Tutto" : "All" },
    { id: "pasta", label: language === "it" ? "Pasta" : "Pasta" },
    { id: "risotto", label: language === "it" ? "Risotto" : "Risotto" },
    { id: "fish", label: language === "it" ? "Pesce" : "Fish" },
    { id: "meat", label: language === "it" ? "Carne" : "Meat" },
    { id: "salads", label: language === "it" ? "Insalate" : "Salads" },
    { id: "desserts", label: language === "it" ? "Dolci" : "Desserts" },
  ];

  const filteredItems =
    selectedCategory === "all"
      ? menuItems
      : menuItems.filter((item) => item.category === selectedCategory);

  return (
    <>
      <Navigation />

      <main className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-4xl font-bold text-slate-900 mb-2">
            {t(language, "nav.menu")}
          </h1>
          <p className="text-slate-600 mb-8">
            {language === "it"
              ? "Scopri i nostri piatti preparati con ingredienti freschi e di qualità"
              : "Discover our dishes prepared with fresh, quality ingredients"}
          </p>

          {/* Category Filter */}
          <div className="mb-8 flex flex-wrap gap-3">
            {categories.map((category) => (
              <button
                key={category.id}
                onClick={() => setSelectedCategory(category.id)}
                className={`px-4 py-2 rounded-full font-semibold transition-colors ${
                  selectedCategory === category.id
                    ? "bg-teal-600 text-white"
                    : "bg-white text-slate-900 border border-slate-200 hover:border-teal-600"
                }`}
              >
                {category.label}
              </button>
            ))}
          </div>

          {/* Menu Items Grid */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-lg shadow-lg overflow-hidden hover:shadow-xl transition-shadow"
              >
                {/* Image Placeholder */}
                <div className="w-full h-48 bg-gradient-to-br from-slate-200 to-slate-300 flex items-center justify-center">
                  <span className="text-slate-500 text-sm">
                    {language === "it" ? "Immagine piatto" : "Dish image"}
                  </span>
                </div>

                {/* Content */}
                <div className="p-6">
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="text-lg font-bold text-slate-900">
                      {item.name}
                    </h3>
                    <span className="text-xl font-bold text-teal-600">
                      €{item.price.toFixed(2)}
                    </span>
                  </div>

                  <p className="text-slate-600 text-sm mb-4">
                    {item.description}
                  </p>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-2 mb-4">
                    {item.vegetarian && (
                      <span className="inline-block bg-green-100 text-green-800 text-xs font-semibold px-3 py-1 rounded-full">
                        {language === "it" ? "Vegetariano" : "Vegetarian"}
                      </span>
                    )}
                    {item.allergens && item.allergens.length > 0 && (
                      <span className="inline-block bg-orange-100 text-orange-800 text-xs font-semibold px-3 py-1 rounded-full">
                        {language === "it" ? "Allergeni" : "Allergens"}
                      </span>
                    )}
                  </div>

                  {/* Allergens List */}
                  {item.allergens && item.allergens.length > 0 && (
                    <div className="mb-4 p-3 bg-slate-50 rounded text-xs text-slate-600">
                      <p className="font-semibold mb-1">
                        {language === "it" ? "Contiene:" : "Contains:"}
                      </p>
                      <p>{item.allergens.join(", ")}</p>
                    </div>
                  )}

                  <button className="w-full bg-teal-600 hover:bg-teal-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors">
                    {language === "it" ? "Aggiungi al carrello" : "Add to cart"}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {filteredItems.length === 0 && (
            <div className="text-center py-12">
              <p className="text-slate-600 text-lg">
                {language === "it"
                  ? "Nessun piatto in questa categoria"
                  : "No dishes in this category"}
              </p>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
